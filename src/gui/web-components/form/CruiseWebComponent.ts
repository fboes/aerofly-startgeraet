import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { numberFormat } from "../util/numberFormat.js";

export type CruiseWebComponentState = {
    cruiseSpeed_kts: number;
    cruiseAltitude_ft: number;
};

export class CruiseWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        aircraftCruiseSpeed: HTMLInputElement;
        aircraftCruiseAltitude: HTMLInputElement;
    };

    get state(): CruiseWebComponentState {
        return {
            cruiseSpeed_kts: this.elements.aircraftCruiseSpeed.valueAsNumber || 1,
            cruiseAltitude_ft: this.elements.aircraftCruiseAltitude.valueAsNumber || 1,
        };
    }

    private initialize() {
        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="globe"></startgeraet-icon> Cruise settings</h3>
<div class="d-flex">
    <div class="form-group">
        <label for="aircraft-cruise-speed">Cruise speed</label>
        <span class="input-group">
            <input id="aircraft-cruise-speed" type="number" min="0" step="1" />
            <span>kts</span>
        </span>
    </div>
     <div class="form-group">
        <label for="aircraft-cruise-altitude">Cruise altitude</label>
        <span class="input-group">
            <input id="aircraft-cruise-altitude" type="number" min="0" step="1" class="altitude" />
            <span>ft</span>
        </span>
    </div>
</div>
        `;
        this.elements = {
            aircraftCruiseSpeed: this.querySelector("#aircraft-cruise-speed") as HTMLInputElement,
            aircraftCruiseAltitude: this.querySelector("#aircraft-cruise-altitude") as HTMLInputElement,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.aircraftCruiseSpeed.valueAsNumber = Math.round(state.route.cruiseSpeed_kts);
            this.elements.aircraftCruiseSpeed.setAttribute(
                "placeholder",
                (state.aircraftData?.cruiseSpeedKts ?? 0).toFixed(),
            );
            this.elements.aircraftCruiseSpeed.title = state.aircraftData?.cruiseSpeedKts
                ? `Default: ${numberFormat(state.aircraftData.cruiseSpeedKts)} kts`
                : "";

            this.elements.aircraftCruiseAltitude.valueAsNumber = Math.round(state.route.cruiseAltitude_ft);
            this.elements.aircraftCruiseAltitude.setAttribute(
                "placeholder",
                (state.aircraftData?.cruiseAltitudeFt ?? 0).toFixed(),
            );
            this.elements.aircraftCruiseAltitude.title = state.aircraftData?.cruiseAltitudeFt
                ? `Default: ${numberFormat(state.aircraftData.cruiseAltitudeFt)} ft`
                : "";
        });

        this.addEventListener("change", this.handleChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.removeEventListener("change", this.handleChange);
    }

    private handleChange = () => {
        sendToMain("cruise:set", this.state);
    };

    static registerElement() {
        registerElement("startgeraet-cruise", CruiseWebComponent);
    }
}
