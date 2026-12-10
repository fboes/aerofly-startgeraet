import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";

export class WeatherStatusWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        flightCategoryUs: HTMLSelectElement;
        flightCategoryIcao: HTMLSelectElement;
        mixedSpan: HTMLSpanElement;
    };

    private initialize() {
        this.innerHTML = `\
<span><output id="flight-category-us" title="Flight category (US)"></output> /</span>
<output id="flight-category-icao" title="Flight category (ICAO)"></output>
`;
        this.elements = {
            flightCategoryUs: this.querySelector("#flight-category-us") as HTMLSelectElement,
            flightCategoryIcao: this.querySelector("#flight-category-icao") as HTMLSelectElement,
            mixedSpan: this.querySelector("span") as HTMLSpanElement,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            const isMixed = state.flightCategory.us !== state.flightCategory.icao;

            this.elements.mixedSpan.style.display = isMixed ? "inline" : "none";

            this.elements.flightCategoryUs.innerText = state.flightCategory.us;
            this.elements.flightCategoryUs.title = `US flight category: ` + state.flightCategory.us;
            this.elements.flightCategoryUs.classList = state.flightCategory.us.toLowerCase();

            this.elements.flightCategoryIcao.innerText = state.flightCategory.icao;
            this.elements.flightCategoryIcao.title = isMixed
                ? `ICAO flight category: `
                : `Flight category: ` + state.flightCategory.icao;
            this.elements.flightCategoryIcao.classList = state.flightCategory.icao.toLowerCase();
        });
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
    }

    static registerElement() {
        registerElement("startgeraet-weather-status", WeatherStatusWebComponent);
    }
}
