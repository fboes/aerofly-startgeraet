import type { AeroflyAircraft } from "@fboes/aerofly-data/data/aircraft-liveries.json";
import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { html, htmlOptions } from "../../../core/formatter/html.js";

export type AircraftWebComponentState = {
    aircraftName: string;
    aircraftPaintscheme: string;
};

export class AircraftWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;
    private showIcaoCode = true;

    private elements!: {
        aircraftName: HTMLSelectElement;
        aircraftPaintscheme: HTMLSelectElement;
    };

    get state(): AircraftWebComponentState {
        return {
            aircraftName: this.elements.aircraftName.value,
            aircraftPaintscheme: this.elements.aircraftPaintscheme.value,
        };
    }

    private initialize() {
        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="airplane"></startgeraet-icon> Aircraft</h3>
<div class="d-flex">
    <div class="form-group">
        <label for="aircraft-name">Aircraft type</label>
        <select id="aircraft-name">
            <option>Cessna 172</option>
        </select>
    </div>
    <div class="form-group">
        <label for="aircraft-paintscheme">Livery</label>
        <select id="aircraft-paintscheme">
            <option>default</option>
        </select>
    </div>
</div>
        `;
        this.elements = {
            aircraftName: this.querySelector("#aircraft-name") as HTMLSelectElement,
            aircraftPaintscheme: this.querySelector("#aircraft-paintscheme") as HTMLSelectElement,
        };

        if (this.showIcaoCode) {
            this.elements.aircraftName.title = "ICAO codes in brackets";
            this.elements.aircraftPaintscheme.title = "ICAO codes in brackets";
        }
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        sendToMain<AeroflyAircraft[]>("aircraft:update").then((aircraft) => {
            let currentOptGroup = "";
            const aircraftLenght = aircraft.length;
            return (this.elements.aircraftName.innerHTML = aircraft
                .sort((a, b) => a.nameFull.localeCompare(b.nameFull))
                .map((aircraft, index) => {
                    const isLast = index === aircraftLenght - 1;
                    const manufacturerName = aircraft.nameFull.split(" ")[0];
                    const needsOptGroup =
                        manufacturerName === "Boeing" ||
                        manufacturerName === "Airbus" ||
                        manufacturerName === "Bombardier" ||
                        manufacturerName === "Embraer";
                    let optionLabel = aircraft.nameFull;

                    if (this.showIcaoCode && aircraft.icaoCode) {
                        optionLabel += ` [${aircraft.icaoCode}]`;
                    }

                    let optionHtml = ``;

                    if ((currentOptGroup && currentOptGroup !== manufacturerName) || isLast) {
                        currentOptGroup = "";
                        optionHtml += `</optgroup>`;
                    }

                    if (needsOptGroup && currentOptGroup !== manufacturerName) {
                        currentOptGroup = manufacturerName;
                        optionHtml += `<optgroup label="${html(manufacturerName)}">`;
                    }

                    optionHtml += `<option value="${html(aircraft.aeroflyCode)}">${html(optionLabel)}</option>`;

                    return optionHtml;
                })
                .join(""));
        });

        this.subscribeToStateUpdates((state) => {
            this.elements.aircraftName.value = state.aeroflyFlight.aircraft.name;

            const optionsPaintschmes = state.aircraftData?.liveries
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((livery) => {
                    let optionLabel = livery.name;
                    if (this.showIcaoCode && livery.icaoCode) {
                        optionLabel += ` [${livery.icaoCode}]`;
                    }
                    return {
                        value: livery.aeroflyCode === "default" ? "" : livery.aeroflyCode,
                        label: optionLabel,
                    };
                }) ?? [{ value: "", label: "default" }];
            this.elements.aircraftPaintscheme.innerHTML = htmlOptions(optionsPaintschmes);
            this.elements.aircraftPaintscheme.value = state.aeroflyFlight.aircraft.paintscheme || "";
        });

        this.addEventListener("change", this.handleChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.removeEventListener("change", this.handleChange);
    }

    private handleChange = () => {
        sendToMain("aircraft:set", this.state);
    };

    static registerElement() {
        registerElement("startgeraet-aircraft", AircraftWebComponent);
    }
}
