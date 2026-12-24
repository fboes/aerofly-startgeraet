import { sendToMain } from "../../renderer/sendToMain.js";
import { dispatchNotificationEvent, type NotificationEventPayload } from "../../renderer/notificationEventHandler.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { registerShortcut, htmlShortcutString } from "../../renderer/registerShortcut.js";
import { fmt } from "../../../core/formatter/format.js";

export type ImportSimBriefWebComponentState = {
    simBriefUserName: string;
    useSimBriefWeather: number;
    keepSimBriefTocTod: boolean;
};

export class ImportSimBriefWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;
    private shortcut: (() => void) | undefined = undefined;
    private readonly shortcutKey = "b";

    private elements!: {
        simBriefUserName: HTMLInputElement;
        importSimBrief: HTMLButtonElement;
        quickAction: HTMLButtonElement;
        useSimBriefWeather: HTMLSelectElement;
        keepSimBriefTocTod: HTMLInputElement;
        dialog: HTMLDialogElement;
    };

    private initialize() {
        this.innerHTML = `\
<div class="d-flex form-group button-group">
  <button commandfor="dialog-simbrief" command="show-modal" id="simbrief-quick-action" title="${htmlShortcutString(this.shortcutKey)}">Fetch flight plan from Sim<u>B</u>rief</button>
  <button commandfor="dialog-simbrief" command="show-modal" title="Set-up SimBrief import">&hellip;</button>
</div>

<dialog id="dialog-simbrief" closedby="any">
  <h3>Flight plan import</h3>

  <section class="d-flex">
    <p>Remember to generate a flight plan using the <a href="https://dispatch.simbrief.com/" target="simbrief">SimBrief Dispatch</a> before importing.</p>

    <div class="form-group w-100">
      <label for="settings-simbriefusername">SimBrief username</label>
      <input id="settings-simbriefusername" type="text" pattern="[A-Za-z0-9]+" required="required" autocomplete="username" />
    </div>
    <div class="form-group w-100">
        <label for="setting-simbrief-weather">Use SimBrief weather on import</label>
        <select id="setting-simbrief-weather" required="required">
            <option value="0">Use SimBrief origin weather</option>
            <option value="1">Use SimBrief destination weather</option>
            <hr />
            <option value="-1">Do not use SimBrief weather</option>
        </select>
    </div>
    <div class="form-check w-100">
      <input id="setting-simbrief-toctod" type="checkbox" value="1" />
      <label for="setting-simbrief-toctod">Do not remove TOC/TOD waypoints on import</label>
    </div>
    <button id="import-simbrief" class="w-100" autofocus="autofocus">Import flight plan from SimBrief</button>
  </section>

  <button commandfor="dialog-simbrief" command="close" title="Close">✕</button>

  <footer>
    Please note importing aircraft / airline settings from SimBrief relies on choosing ICAO aircraft / airline codes known to Aerofly FS.<br />
    Also be aware that weather data from SimBrief represents the time of flight plan generation and may not reflect current conditions.
  </footer>
</dialog>
        `;
        this.elements = {
            simBriefUserName: this.querySelector("#settings-simbriefusername") as HTMLInputElement,
            quickAction: this.querySelector("#simbrief-quick-action") as HTMLButtonElement,
            importSimBrief: this.querySelector("#import-simbrief") as HTMLButtonElement,
            useSimBriefWeather: this.querySelector("#setting-simbrief-weather") as HTMLSelectElement,
            keepSimBriefTocTod: this.querySelector("#setting-simbrief-toctod") as HTMLInputElement,
            dialog: this.querySelector("dialog") as HTMLDialogElement,
        };
    }

    get state(): ImportSimBriefWebComponentState {
        return {
            simBriefUserName: this.elements.simBriefUserName.value,
            useSimBriefWeather: Number(this.elements.useSimBriefWeather.value),
            keepSimBriefTocTod: this.elements.keepSimBriefTocTod.checked,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.simBriefUserName.value = state.config.simBriefUserName;
            this.elements.useSimBriefWeather.value = state.config.useSimBriefWeather.toString();
            this.elements.keepSimBriefTocTod.checked = state.config.keepSimBriefTocTod;
        });

        this.elements.importSimBrief.addEventListener("click", this.handleClick);
        this.elements.quickAction.addEventListener("click", this.handleQuickClick);
        this.addEventListener("change", this.handleChange);
        this.shortcut = registerShortcut(this.shortcutKey, () => {
            this.elements.dialog.showModal();
        });
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.elements.importSimBrief.removeEventListener("click", this.handleClick);
        this.elements.quickAction.removeEventListener("click", this.handleQuickClick);
        this.addEventListener("change", this.handleChange);
        if (this.shortcut) {
            this.shortcut();
        }
    }

    private handleChange = async () => {
        await sendToMain<NotificationEventPayload<undefined>>("flightplan:store-simbrief-settings", this.state);
    };

    private handleQuickClick = async (event: Event) => {
        const state = this.state;
        if (state.simBriefUserName) {
            event.preventDefault();
            this.handleClick();
        }
    };

    private handleClick = async () => {
        const state = this.state;
        if (!state.simBriefUserName) {
            dispatchNotificationEvent(document.body, `Please enter a valid SimBrief username`, "error");
            return;
        }

        this.elements.dialog.close();
        dispatchNotificationEvent(
            document.body,
            fmt(`Fetching SimBrief settings for user {{ simBriefUserName }}`, {
                simBriefUserName: state.simBriefUserName,
            }),
            "waiting",
        );

        const response = await sendToMain<NotificationEventPayload<undefined>>("flightplan:import-simbrief", state);
        dispatchNotificationEvent(document.body, response.message, response.type);

        if (response.type === "success") {
            dispatchNotificationEvent<undefined>(
                document.body,
                "Please remember to set the initial starting position of your aircraft in the simulator.",
                "info",
            );
        }
    };

    static registerElement() {
        registerElement("startgeraet-import-simbrief", ImportSimBriefWebComponent);
    }
}
