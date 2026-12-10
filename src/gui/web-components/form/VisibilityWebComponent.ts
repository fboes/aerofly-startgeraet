import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { UNIT_METER_PER_SM } from "../../../core/util/units.js";
import { WeatherStatusWebComponent } from "./WeatherStatusWebComponent.js";

export type VisibilityWebComponentState = {
    visibilityMeters: number;
};

export class VisibilityWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        visibilitySm: HTMLInputElement;
        visibilityMeters: HTMLInputElement;
    };

    private initialize() {
        WeatherStatusWebComponent.registerElement();

        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="cloud-haze"></startgeraet-icon> Visibility</h3>
<div class="d-flex">
    <div class="form-group">
        <label for="visibility-sm">Visibility SM</label>
        <span class="input-group">
            <input id="visibility-sm" type="number" min="0" step="0.25" value="10" />
            <span>SM</span>
        </span>
    </div>
    <div class="form-group">
        <label for="visibility-meters">Visibility m</label>
        <span class="input-group">
            <input id="visibility-meters" type="number" min="0" step="100" value="9999" />
            <span>m</span>
        </span>
    </div>
</div>

<startgeraet-weather-status class="section-pill"></startgeraet-weather-status>
`;
        this.elements = {
            visibilitySm: this.querySelector("#visibility-sm") as HTMLInputElement,
            visibilityMeters: this.querySelector("#visibility-meters") as HTMLInputElement,
        };
    }

    get state(): VisibilityWebComponentState {
        return {
            visibilityMeters: this.elements.visibilityMeters.valueAsNumber || 0,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.elements.visibilitySm.addEventListener("input", this.setMetersFromSm);
        this.elements.visibilityMeters.addEventListener("input", this.setSmFromMeters);
        this.setSmFromMeters();

        this.subscribeToStateUpdates((state) => {
            this.elements.visibilityMeters.valueAsNumber = Math.round(state.aeroflyFlight.visibility_meter);
            this.setSmFromMeters();
        });

        this.addEventListener("input", this.handleChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.elements.visibilitySm.removeEventListener("input", this.setMetersFromSm);
        this.elements.visibilityMeters.removeEventListener("input", this.setSmFromMeters);
        this.removeEventListener("input", this.handleChange);
    }

    private handleChange = () => {
        sendToMain("visibility:set", this.state);
    };

    private setMetersFromSm = () => {
        this.elements.visibilityMeters.valueAsNumber =
            this.elements.visibilitySm.valueAsNumber === 10
                ? 9999
                : Math.round((this.elements.visibilitySm.valueAsNumber * UNIT_METER_PER_SM) / 100) * 100;
    };

    private setSmFromMeters = () => {
        this.elements.visibilitySm.valueAsNumber =
            this.elements.visibilityMeters.valueAsNumber === 9999
                ? 10
                : Math.round(this.elements.visibilityMeters.valueAsNumber / UNIT_METER_PER_SM / 0.25) * 0.25;
    };

    static registerElement() {
        registerElement("startgeraet-visibility", VisibilityWebComponent);
    }
}
