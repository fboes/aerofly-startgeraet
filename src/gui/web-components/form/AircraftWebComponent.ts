import type { AeroflyAircraft } from "@fboes/aerofly-data/data/aircraft-liveries.json";
import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { html, htmlOptions } from "../../../core/formatter/html.js";

export type AircraftWebComponentState = {
    aircraftName: string;
    aircraftPaintscheme: string;
};

export type AircraftWebComponentOption = {
    value: string;
    label: string;
};

export type AircraftWebComponentOptgroupKey =
    | "airliner"
    | "general_aviation"
    | "military"
    | "historical"
    | "helicopter"
    | "aerobatic"
    | "glider";

export type AircraftWebComponentOptgroup = Record<
    AircraftWebComponentOptgroupKey,
    {
        label: string;
        options: AircraftWebComponentOption[];
    }
>;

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

        sendToMain<AeroflyAircraft[]>("aircraft:update").then((aircraftList) => {
            this.elements.aircraftName.innerHTML = this.createAircraftOptionsHtml(aircraftList);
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

    /**
     * @returns all aircraft, split up into `<optgroup>`
     */
    private createAircraftOptionsHtml(aircraftList: AeroflyAircraft[]) {
        const optgroups: AircraftWebComponentOptgroup = {
            airliner: {
                label: "Airliner",
                options: [],
            },
            helicopter: {
                label: "Helicopters",
                options: [],
            },
            general_aviation: {
                label: "General Aviation",
                options: [],
            },
            historical: {
                label: "Historical Aircraft",
                options: [],
            },
            military: {
                label: "Military Aircraft",
                options: [],
            },
            aerobatic: {
                label: "Aerobatic aircraft",
                options: [],
            },
            glider: {
                label: "Gliders",
                options: [],
            },
        };

        for (const aircraft of aircraftList) {
            const o: AircraftWebComponentOption = {
                value: aircraft.aeroflyCode,
                label: aircraft.nameFull,
            };

            if (aircraft.tags.includes("historical")) {
                optgroups.historical.options.push(o);
            } else if (aircraft.tags.includes("airliner")) {
                optgroups.airliner.options.push(o);
            } else if (aircraft.tags.includes("helicopter")) {
                optgroups.helicopter.options.push(o);
            } else if (aircraft.tags.includes("military")) {
                optgroups.military.options.push(o);
            } else if (aircraft.tags.includes("glider")) {
                optgroups.glider.options.push(o);
            } else if (aircraft.tags.includes("aerobatic")) {
                optgroups.aerobatic.options.push(o);
            } else {
                optgroups.general_aviation.options.push(o);
            }
        }

        const optHtml: string[] = [];
        for (const optgroup of [
            optgroups.airliner,
            optgroups.general_aviation,
            optgroups.military,
            optgroups.historical,
            optgroups.helicopter,
            optgroups.aerobatic,
            optgroups.glider,
        ]) {
            if (optgroup === undefined || optgroup.options.length === 0) {
                continue;
            }
            optHtml.push(`<optgroup label="${html(optgroup.label)}">`);
            for (const option of optgroup.options) {
                optHtml.push(`<option value="${html(option.value)}">${html(option.label)}</option>`);
            }
            optHtml.push("</optgroup>");
        }
        return optHtml.join("");
    }

    private handleChange = () => {
        sendToMain("aircraft:set", this.state);
    };

    static registerElement() {
        registerElement("startgeraet-aircraft", AircraftWebComponent);
    }
}
