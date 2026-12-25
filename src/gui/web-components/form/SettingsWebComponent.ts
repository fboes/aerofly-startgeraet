import { sendToMain } from "../../renderer/sendToMain.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import type { ConfigTheme } from "../../../core/io/Config.js";

export type SettingsWebComponentState = {
    mainMcfFilePath: string;
    aeroflyApplicationDirectory: string;
    theme: ConfigTheme;
    fontSizePercent: number;
    syncSimBriefOnStartup: boolean;
    syncTimeOnStartup: boolean;
    syncMetarOnStartup: boolean;
};

export class SettingsWebComponent extends BaseStateSubscriberWebComponent {
    private isInitialized = false;

    private elements!: {
        mainMcfFilePath: HTMLInputElement;
        mainMcfFilePathChooser: HTMLButtonElement;
        aeroflyApplicationDirectory: HTMLInputElement;
        aeroflyApplicationDirectoryChooser: HTMLButtonElement;
        theme: HTMLSelectElement;
        fontSizePercent: HTMLSelectElement;
        syncSimBriefOnStartup: HTMLInputElement;
        syncTimeOnStartup: HTMLInputElement;
        syncMetarOnStartup: HTMLInputElement;
    };

    get state(): SettingsWebComponentState {
        return {
            mainMcfFilePath: this.elements.mainMcfFilePath.value,
            aeroflyApplicationDirectory: this.elements.aeroflyApplicationDirectory.value,
            theme: this.elements.theme.value as ConfigTheme,
            fontSizePercent: Number(this.elements.fontSizePercent.value),
            syncSimBriefOnStartup: this.elements.syncSimBriefOnStartup.checked,
            syncTimeOnStartup: this.elements.syncTimeOnStartup.checked,
            syncMetarOnStartup: this.elements.syncMetarOnStartup.checked,
        };
    }

    private initialize() {
        this.innerHTML = `\
<button id="open-dialog-settings" commandfor="dialog-settings" command="show-modal" title="Open settings" class="icon"><startgeraet-icon icon="gear">
</startgeraet-icon></button>

<dialog id="dialog-settings" closedby="any">
    <h2>Settings</h2>

    <section>
        <div class="form-group">
            <label for="settings-mainmcffilepath">Directory containing main.mcf file</label>
            <span class="d-flex">
                <input id="settings-mainmcffilepath" type="text" required="required" />
                <button id="choose-mainmcffilepath">Choose</button>
            </span>
        </div>
        <div class="form-group">
            <label for="settings-aerofly-applicationdirectory">Directory containing Aerofly FS 4</label>
            <span class="d-flex">
                <input id="settings-aerofly-applicationdirectory" type="text" />
                <button id="choose-aerofly-applicationdirectory">Choose</button>
            </span>
        </div>
        <div class="form-group">
            <label for="settings-theme">Theme</label>
            <select id="settings-theme">
                <option value="system">System settings</option>
                <option value="light">Light mode</option>
                <option value="dark">Dark mode</option>
            </select>
        </div>
        <div class="form-group">
            <label for="settings-fontsizepercent">Font Size</label>
            <select id="settings-fontsizepercent">
                <option value="87.5">Small</option>
                <option value="93.75">Medium</option>
                <option value="100">Large</option>
            </select>
        </div>
    </section>

    <h3>Start-up</h3>
    <section>
        <div class="form-check w-100">
            <input id="settings-syncsimbriefonstartup" type="checkbox" value="1" />
            <label for="settings-syncsimbriefonstartup">Fetch SimBrief on start-up</label>
        </div>
        <div class="form-check w-100">
            <input id="settings-synctimeonstartup" type="checkbox" value="1" />
            <label for="settings-synctimeonstartup">Sync time on start-up</label>
        </div>
        <div class="form-check w-100">
            <input id="settings-syncmetaronstartup" type="checkbox" value="1" />
            <label for="settings-syncmetaronstartup">Fetch METAR on start-up</label>
        </div>
    </section>

    <button commandfor="dialog-settings" command="close" title="Close">✕</button>
</dialog>
        `;

        this.elements = {
            mainMcfFilePath: this.querySelector("#settings-mainmcffilepath") as HTMLInputElement,
            mainMcfFilePathChooser: this.querySelector("#choose-mainmcffilepath") as HTMLButtonElement,
            aeroflyApplicationDirectory: this.querySelector(
                "#settings-aerofly-applicationdirectory",
            ) as HTMLInputElement,
            aeroflyApplicationDirectoryChooser: this.querySelector(
                "#choose-aerofly-applicationdirectory",
            ) as HTMLButtonElement,
            theme: this.querySelector("#settings-theme") as HTMLSelectElement,
            fontSizePercent: this.querySelector("#settings-fontsizepercent") as HTMLSelectElement,
            syncSimBriefOnStartup: this.querySelector("#settings-syncsimbriefonstartup") as HTMLInputElement,
            syncTimeOnStartup: this.querySelector("#settings-synctimeonstartup") as HTMLInputElement,
            syncMetarOnStartup: this.querySelector("#settings-syncmetaronstartup") as HTMLInputElement,
        };
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }

        this.subscribeToStateUpdates((state) => {
            this.elements.mainMcfFilePath.value = state.config.mainMcfFilePath ?? "";
            this.elements.aeroflyApplicationDirectory.value = state.config.aeroflyApplicationDirectory ?? "";
            this.elements.theme.value = state.config.theme ?? "system";

            const fontSize = state.config.fontSizePercent ?? 93.75;
            this.elements.fontSizePercent.value = fontSize.toString();
            document.documentElement.style.fontSize = `${fontSize}%`;

            this.elements.syncSimBriefOnStartup.checked = state.config.syncSimBriefOnStartup;
            this.elements.syncTimeOnStartup.checked = state.config.syncTimeOnStartup;
            this.elements.syncMetarOnStartup.checked = state.config.syncMetarOnStartup;
        });

        this.addEventListener("input", this.handleChange);
        this.elements.mainMcfFilePathChooser.addEventListener("click", this.handlePathChooserClick);
        this.elements.aeroflyApplicationDirectoryChooser.addEventListener(
            "click",
            this.handleapplicationDirectoryChooserClick,
        );
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.removeEventListener("input", this.handleChange);
        this.elements.mainMcfFilePathChooser.removeEventListener("click", this.handlePathChooserClick);
        this.elements.aeroflyApplicationDirectoryChooser.removeEventListener(
            "click",
            this.handleapplicationDirectoryChooserClick,
        );
    }

    handleChange = async () => {
        sendToMain("config:set", this.state);
    };

    handlePathChooserClick = async () => {
        sendToMain("config:choose-main-mcf-path", this.state);
    };

    handleapplicationDirectoryChooserClick = async () => {
        sendToMain("config:choose-aerofly-application-directory", this.state);
    };

    static registerElement() {
        registerElement("startgeraet-settings", SettingsWebComponent);
    }
}
