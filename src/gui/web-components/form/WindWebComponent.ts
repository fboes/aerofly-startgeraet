import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";

export type WindWebComponentState = {
    speed_kts: number;
    gust_kts: number;
    directionInDegree: number;
};

export class WindWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        windSpeed: HTMLInputElement;
        windGust: HTMLInputElement;
        windDirection: HTMLInputElement;
        windPill: HTMLOutputElement;
    };

    private initialize() {
        this.setAttribute("aria-role", "region");
        this.innerHTML = `\
<h3><startgeraet-icon icon="wind"></startgeraet-icon> Wind</h3>
<div class="d-flex">
    <div class="form-group">
        <label for="wind-speed">Wind speed</label>
        <span class="input-group">
            <input id="wind-speed" type="number" min="0" value="5" />
            <span>kts</span>
        </span>
    </div>
    <div class="form-group">
        <label for="wind-gust">Wind gusts</label>
        <span class="input-group">
            <input id="wind-gust" type="number" min="0" value="0" />
            <span>kts</span>
        </span>
    </div>
    <div class="form-group">
        <label for="wind-direction">Wind direction</label>
        <span class="input-group">
            <input id="wind-direction" type="number" min="-1" max="360" value="241" />
            <span>°</span>
        </span>
    </div>
</div>

<span class="section-pill">
    <output></output>
</span>
        `;

        this.elements = {
            windSpeed: this.querySelector("#wind-speed") as HTMLInputElement,
            windGust: this.querySelector("#wind-gust") as HTMLInputElement,
            windDirection: this.querySelector("#wind-direction") as HTMLInputElement,
            windPill: this.querySelector(".section-pill output") as HTMLOutputElement,
        };
    }

    get state(): WindWebComponentState {
        return {
            speed_kts: this.elements.windSpeed.valueAsNumber || 0,
            gust_kts: this.elements.windGust.valueAsNumber || 0,
            directionInDegree: this.elements.windDirection.valueAsNumber || 0,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.windSpeed.valueAsNumber = Math.round(state.aeroflyFlight.wind.speed_kts);
            this.elements.windGust.valueAsNumber = Math.round(state.aeroflyFlight.wind.gust_kts);
            this.elements.windDirection.valueAsNumber = Math.round(state.aeroflyFlight.wind.directionInDegree);

            this.elements.windGust.classList.toggle(
                "input-warning",
                state.aeroflyFlight.wind.gust_kts !== 0 &&
                    state.aeroflyFlight.wind.gust_kts < state.aeroflyFlight.wind.speed_kts,
            );

            const beaufort = this.knotsToBeaufort(state.aeroflyFlight.wind.speed_kts);
            this.elements.windPill.innerText = beaufort.beaufort.toString();
            this.elements.windPill.title = beaufort.severity;
            this.elements.windPill.classList = beaufort.severity.toLowerCase();
        });

        this.addEventListener("input", this.handleChange);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.removeEventListener("input", this.handleChange);
    }

    private handleChange = () => {
        this.elements.windDirection.valueAsNumber = (this.elements.windDirection.valueAsNumber + 360) % 360;
        sendToMain("wind:set", this.state);
    };

    private knotsToBeaufort(knots: number): { beaufort: number; severity: string } {
        const beaufort =
            [1, 3, 6, 10, 16, 21, 27, 33, 40, 47, 55, 63].findIndex((limit) => knots <= limit) + 1 ||
            (knots < 1 ? 0 : 12);
        const severity = this.beaufortToSeverity(beaufort);

        return { severity, beaufort };
    }

    private beaufortToSeverity(beaufort: number): string {
        switch (beaufort) {
            case 6:
            case 7:
                return "Strong";
            case 8:
            case 9:
                return "Gale";
            case 10:
            case 11:
                return "Storm";
            case 12:
                return "Hurricane";
        }

        return "Light";
    }

    static registerElement() {
        registerElement("startgeraet-wind", WindWebComponent);
    }
}
