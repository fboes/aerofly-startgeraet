import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { sendToMain } from "../../renderer/sendToMain.js";
import type { AeroflyAirportCoordinatesObject } from "@fboes/aerofly-data/data/airport-coordinates-object.json";
import { dispatchNotificationEvent, type NotificationEventPayload } from "../../renderer/notificationEventHandler.js";
import type { AppState } from "../../renderer/AppState.js";
import { numberFormat } from "../util/numberFormat.js";
import { htmlOptions } from "../../../core/formatter/html.js";
import type { IconWebComponent } from "../util/IconWebComponent.js";

export type FlightplanWebComponentState = {
    origin: string;
    destination: string;
};

type FlightplanWebComponentAirport = AeroflyAirportCoordinatesObject & { nameUppercase: string };

type FlightPlanWarnIconClass = "inactive" | "out-of-range" | "critical-range" | "in-range";

export class FlightplanWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        flightplanOrigin: HTMLInputElement;
        flightplanOriginList: HTMLDataListElement;
        flightplanOriginName: HTMLOutputElement;
        flightplanDestination: HTMLInputElement;
        flightplanDestinationList: HTMLDataListElement;
        flightplanDestinationName: HTMLOutputElement;
        flightplanDistance: HTMLOutputElement;
        flightplanTime: HTMLOutputElement;
        flightplanFuel: HTMLOutputElement;
        warnIcon: IconWebComponent;
    };

    private airportList: FlightplanWebComponentAirport[] = [];

    get state(): FlightplanWebComponentState {
        return {
            origin: this.elements.flightplanOrigin.value.trim().toUpperCase(),
            destination: this.elements.flightplanDestination.value.trim().toUpperCase(),
        };
    }

    private initialize() {
        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="clipboard-check"></startgeraet-icon>Flight plan</h3>

<table class="w-100">
  <!--thead>
    <tr>
      <th>#</th>
      <th>ICAO</th>
      <th>Airport name</th>
    </tr>
  </thead-->
  <tbody>
    <tr class="form-group">
      <th scope="row">From</th>
      <td>
        <input id="flightplan-origin" class="icao" list="flightplan-origin-list" pattern="[A-Za-z0-9]+" autocapitalize="characters" title="Origin airport ICAO code" />
        <datalist id="flightplan-origin-list"></datalist>
      </td>
      <td>
        <output id="flightplan-origin-name">Unknown</output>
      </td>
    </tr>
    <tr class="form-group">
      <th scope="row">To</th>
      <td>
        <input id="flightplan-destination" class="icao" list="flightplan-destination-list" pattern="[A-Za-z0-9]+" autocapitalize="characters" title="Destination airport ICAO code" />
        <datalist id="flightplan-destination-list"></datalist>
     </td>
     <td>
        <output id="flightplan-destination-name">Unknown</output>
      </td>
    </tr>
  </tbody>
</table>

<div class="route-info">
    <strong>▸</strong> &nbsp;
    Distance: <output id="flightplan-distance">0NM</output> <span class="vr">|</span>
    ETE: <output id="flightplan-time">Unknown</output> <span class="vr">|</span>
    Min fuel: <output id="flightplan-fuel">N/A</output>
</div>

<span class="section-pill">
    <startgeraet-icon icon="fuel-pump"></startgeraet-icon>
</span>
`;
        this.elements = {
            flightplanOrigin: this.querySelector("#flightplan-origin") as HTMLInputElement,
            flightplanOriginList: this.querySelector("#flightplan-origin-list") as HTMLDataListElement,
            flightplanOriginName: this.querySelector("#flightplan-origin-name") as HTMLOutputElement,
            flightplanDestination: this.querySelector("#flightplan-destination") as HTMLInputElement,
            flightplanDestinationList: this.querySelector("#flightplan-destination-list") as HTMLDataListElement,
            flightplanDestinationName: this.querySelector("#flightplan-destination-name") as HTMLOutputElement,
            flightplanDistance: this.querySelector("#flightplan-distance") as HTMLOutputElement,
            flightplanTime: this.querySelector("#flightplan-time") as HTMLOutputElement,
            flightplanFuel: this.querySelector("#flightplan-fuel") as HTMLOutputElement,
            warnIcon: this.querySelector("startgeraet-icon[icon='fuel-pump']") as IconWebComponent,
        };
    }

    async connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.flightplanOrigin.value = state.route.departureAirportCode;
            this.elements.flightplanOrigin.classList.remove("input-warning");
            this.elements.flightplanOriginName.textContent = state.route.departureAirport;
            this.elements.flightplanDestination.value = state.route.destinationAirportCode;
            this.elements.flightplanDestination.classList.remove("input-warning");
            this.elements.flightplanDestinationName.textContent = state.route.destinationAirport;

            this.elements.flightplanDistance.textContent = `${numberFormat(state.route.distance_nm)} NM`;

            this.elements.flightplanTime.textContent =
                state.route.flightTime.hours > 0
                    ? `${state.route.flightTime.hours} h ${state.route.flightTime.minutes.toString().padStart(2, "0")} min`
                    : `${state.route.flightTime.minutes.toString()} min`;

            const minFuelKg = this.getMinFuelKg(state);
            this.elements.flightplanFuel.textContent = minFuelKg !== null ? this.fuelFormat(minFuelKg) : "N/A";

            this.checkRangeWarning(state);
        });

        const airportList = await sendToMain<AeroflyAirportCoordinatesObject[]>("airports:get-list");
        this.airportList = airportList.map((a) => ({
            ...a,
            nameUppercase: a.name.toUpperCase(), // Add uppercase name for case-insensitive search
        }));

        this.elements.flightplanOrigin.addEventListener("input", this.handleChange);
        this.elements.flightplanDestination.addEventListener("input", this.handleChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.elements.flightplanOrigin.removeEventListener("input", this.handleChange);
        this.elements.flightplanDestination.removeEventListener("input", this.handleChange);
    }

    /**
     * Check ICAO input, send changes to flightplan if airports are found in DB
     */
    private handleChange = async (e: Event) => {
        const isOrigin = e.target === this.elements.flightplanOrigin;
        const { input, dataList } = this.getElements(isOrigin);
        const filtered = this.handleDataList(input, dataList);

        const hasExactMatch =
            filtered.length === 1 && input.value.length >= 4 && filtered[0]?.code === input.value.trim().toUpperCase();
        input.classList.toggle("input-warning", !hasExactMatch);

        if (hasExactMatch) {
            const response = await sendToMain<NotificationEventPayload<undefined>>("flightplan:set", this.state);
            dispatchNotificationEvent(document.body, response.message, response.type);
        }
    };

    /**
     * Update datalist by checking the current input.
     *
     * @returns the list of matching airports
     */
    private handleDataList(input: HTMLInputElement, dataList: HTMLDataListElement): FlightplanWebComponentAirport[] {
        const inputValue = input.value.trim().toUpperCase();

        // Autocomplete: Populate datalist if input has 2+ chars
        if (inputValue.length >= 2) {
            // Filter airportList for codes starting with inputValue
            const filtered = this.airportList
                .filter((entry) => entry.code.startsWith(inputValue) || entry.nameUppercase.startsWith(inputValue))
                .slice(0, 20);

            const options = filtered.map((entry) => ({
                value: entry.code, // ICAO code
                label: `${entry.code} - ${entry.name}`,
            }));

            dataList.innerHTML = htmlOptions(options);
            return filtered;
        }

        // Restore default options if input < 2 chars
        dataList.innerHTML = htmlOptions([
            { value: "KATL", label: "KATL - Atlanta Airport" },
            { value: "KLAX", label: "KLAX - Los Angeles International Airport" },
            { value: "EGLL", label: "EGLL - London Heathrow Airport" },
            { value: "OMDB", label: "OMDB - Dubai International Airport" },
            { value: "RJTT", label: "RJTT - Tokyo Haneda Airport" },
        ]);
        return [];
    }

    private getMinFuelKg(state: AppState): number | null {
        const aircraft = state.aircraftData;
        if (!aircraft?.maximumFuelMassKg) {
            return null;
        }

        const minFuelKg = (state.route.distance_nm / aircraft.maximumRangeNm) * aircraft.maximumFuelMassKg;
        if (minFuelKg <= 0) {
            return null;
        }
        return minFuelKg;
    }
    private checkRangeWarning(state: AppState) {
        const maxRangeNm = state.aircraftData?.maximumRangeNm ?? 0;
        const warnIconClass = this.getWarnIconClass(state.route.distance_nm, maxRangeNm);

        this.elements.warnIcon.classList = warnIconClass;
        this.elements.warnIcon.title = this.getWarnIconTitle(warnIconClass, maxRangeNm);
    }

    private getWarnIconClass(requiredRangeNm: number | null, maxRangeNm: number): FlightPlanWarnIconClass {
        if (!requiredRangeNm) {
            return "inactive";
        }

        if (requiredRangeNm >= maxRangeNm) {
            return "out-of-range";
        }

        if (requiredRangeNm >= maxRangeNm * 0.85) {
            return "critical-range";
        }

        return "in-range";
    }

    private getWarnIconTitle(warnClass: FlightPlanWarnIconClass, maxRangeNm: number): string {
        const maxRangeTitle = `max ${numberFormat(maxRangeNm)} NM`;
        switch (warnClass) {
            case "inactive":
                return `Range data not available for this aircraft`;
            case "out-of-range":
                return `Not enough range for non-stop flight (${maxRangeTitle})`;
            case "critical-range":
                return `Critical range for non-stop flight (${maxRangeTitle})`;
            default:
                return `Enough range for non-stop flight (${maxRangeTitle})`;
        }
    }

    private getElements(isOrigin = false) {
        return {
            input: isOrigin ? this.elements.flightplanOrigin : this.elements.flightplanDestination,
            dataList: isOrigin ? this.elements.flightplanOriginList : this.elements.flightplanDestinationList,
        };
    }

    private fuelFormat(fuelKg: number): string {
        return fuelKg > 9000 ? `${numberFormat(fuelKg / 1000, 1)} t` : `${numberFormat(fuelKg)} kg`;
    }

    static registerElement() {
        registerElement("startgeraet-flightplan", FlightplanWebComponent);
    }
}
