import { AircraftWebComponent } from "../form/AircraftWebComponent.js";
import { CloudsWebComponent } from "../form/CloudsWebComponent.js";
import { FlightplanWebComponent } from "../form/FlightplanWebComponent.js";
import { CruiseWebComponent } from "../form/CruiseWebComponent.js";
import { WeatherStatusWebComponent } from "../form/WeatherStatusWebComponent.js";
import { TemperatureWebComponent } from "../form/TemperatureWebComponent.js";
import { TimeAndDateWebComponent } from "../form/TimeAndDateWebComponent.js";
import { VisibilityWebComponent } from "../form/VisibilityWebComponent.js";
import { WindWebComponent } from "../form/WindWebComponent.js";
import { ImportExportWebComponent } from "../form/ImportExportWebComponent.js";
import { MetarInputWebComponent } from "../form/MetarInputWebComponent.js";
import { registerElement } from "../../renderer/registerElement.js";
import { IconWebComponent } from "../util/IconWebComponent.js";

export class MainWebComponent extends HTMLElement {
    private isInitialized = false;

    private initialize() {
        AircraftWebComponent.registerElement();
        CruiseWebComponent.registerElement();
        FlightplanWebComponent.registerElement();
        TimeAndDateWebComponent.registerElement();
        WeatherStatusWebComponent.registerElement();
        WindWebComponent.registerElement();
        TemperatureWebComponent.registerElement();
        VisibilityWebComponent.registerElement();
        CloudsWebComponent.registerElement();
        ImportExportWebComponent.registerElement();
        MetarInputWebComponent.registerElement();
        IconWebComponent.registerElement();

        this.setAttribute("aria-role", "main");
        this.innerHTML = `\
<details open>
    <summary><h2>Aircraft</h2></summary>
    <div class="d-flex d-flex-special">
        <startgeraet-aircraft></startgeraet-aircraft>
        <startgeraet-cruise></startgeraet-cruise>
    </div>
</details>

<details open>
    <summary><h2>Flight plan</h2></summary>
    <div class="d-flex">
        <startgeraet-flightplan></startgeraet-flightplan>
        <startgeraet-time-and-date></startgeraet-time-and-date>
    </div>
</details>

<details open>
    <summary><h2>Weather</h2></summary>
    <div class="d-flex">
        <startgeraet-weather-status></startgeraet-weather-status>
        <startgeraet-wind></startgeraet-wind>
        <startgeraet-temperature></startgeraet-temperature>
        <startgeraet-visibility></startgeraet-visibility>
        <startgeraet-clouds></startgeraet-clouds>
        <startgeraet-metar-input></startgeraet-metar-input>
    </div>
</details>

<details open>
    <summary><h2>Import / export</h2></summary>
    <div class="d-flex">
        <startgeraet-import-export></startgeraet-import-export>
    </div>
</details>
        `;
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }
    }

    static registerElement() {
        registerElement("startgeraet-main", MainWebComponent);
    }
}
