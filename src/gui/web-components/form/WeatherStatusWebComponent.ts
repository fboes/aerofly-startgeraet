import type { AeroflylightCategoryUs, AeroflylightCategoryIcao } from "../../../core/util/AeroflyFlightHelper.js";
import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";

export class WeatherStatusWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        flightCategoryUs: HTMLSelectElement;
        flightCategoryIcao: HTMLSelectElement;
    };

    private initialize() {
        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="cloud-sun"></startgeraet-icon> Flight category</h3>
<div class="d-flex">
    <div class="form-group">
        <label for="flight-category-icao">Flight category (ICAO)</label>
        <select id="flight-category-icao">
            <option value="VFR">VFR</option>
            <option value="IFR">IFR</option>
        </select>
    </div>
    <div class="form-group">
        <label for="flight-category-us">Flight category (US)</label>
        <select id="flight-category-us">
            <option value="VFR">VFR</option>
            <option value="MVFR">MVFR</option>
            <option value="IFR">IFR</option>
            <option value="LIFR">LIFR</option>
        </select>
    </div>
</div>
`;
        this.elements = {
            flightCategoryUs: this.querySelector("#flight-category-us") as HTMLSelectElement,
            flightCategoryIcao: this.querySelector("#flight-category-icao") as HTMLSelectElement,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.flightCategoryUs.value = state.flightCategory.us;
            this.elements.flightCategoryIcao.value = state.flightCategory.icao;
        });

        this.elements.flightCategoryUs.addEventListener("change", this.handleFlightCategoryUsChange);
        this.elements.flightCategoryIcao.addEventListener("change", this.handleFlightCategoryIcaoChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.elements.flightCategoryUs.removeEventListener("change", this.handleFlightCategoryUsChange);
        this.elements.flightCategoryIcao.removeEventListener("change", this.handleFlightCategoryIcaoChange);
    }

    private handleFlightCategoryUsChange = () => {
        sendToMain("flight-category:us:set", this.elements.flightCategoryUs.value as AeroflylightCategoryUs);
    };

    private handleFlightCategoryIcaoChange = () => {
        sendToMain("flight-category:icao:set", this.elements.flightCategoryIcao.value as AeroflylightCategoryIcao);
    };

    static registerElement() {
        registerElement("startgeraet-weather-status", WeatherStatusWebComponent);
    }
}
