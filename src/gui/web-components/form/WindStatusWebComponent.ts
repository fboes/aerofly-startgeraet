import { registerElement } from "../../renderer/registerElement.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";

export class WindStatusWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        windSpeed: HTMLOutputElement;
        windGusts: HTMLOutputElement;
        mixedSpan: HTMLSpanElement;
    };

    private initialize() {
        this.innerHTML = `\
<output class="windspeed" title="Beaufort scale: Wind speed"></output>
<span>/ <output class="windgusts" title="Gust"></output></span>
        `;

        this.elements = {
            windSpeed: this.querySelector(".windspeed") as HTMLOutputElement,
            windGusts: this.querySelector(".windgusts") as HTMLOutputElement,
            mixedSpan: this.querySelector("span") as HTMLSpanElement,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            const severity = this.windServerity(state.aeroflyFlight.wind.speed_kts);
            this.elements.windSpeed.innerText = severity;
            this.elements.windSpeed.classList = severity.toLowerCase();

            const gustLabel = this.gustSeverity(state.aeroflyFlight.wind.speed_kts, state.aeroflyFlight.wind.gust_kts);
            this.elements.windGusts.innerText = gustLabel;
            this.elements.windGusts.classList = severity.toLowerCase();

            this.elements.mixedSpan.classList.toggle("d-none", gustLabel === "");
        });
    }

    private windServerity(windSpeedKnots: number): string {
        if (windSpeedKnots < 11) {
            return "Light";
        }

        if (windSpeedKnots < 22) {
            return "Moderate";
        }

        if (windSpeedKnots < 34) {
            return "Strong";
        }

        if (windSpeedKnots < 48) {
            return "Gale";
        }

        if (windSpeedKnots < 64) {
            return "Storm";
        }

        return "Hurricane";
    }

    private gustSeverity(windSpeedKnots: number, gustSpeedKnots: number): string {
        if (gustSpeedKnots <= windSpeedKnots) {
            return "";
        }

        return this.windServerity(gustSpeedKnots);
    }

    static registerElement() {
        registerElement("startgeraet-wind-status", WindStatusWebComponent);
    }
}
