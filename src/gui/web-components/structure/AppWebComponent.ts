import { HeaderWebComponent } from "./HeaderWebComponent.js";
import { MainWebComponent } from "./MainWebComponent.js";
import { NotificationWebComponent } from "../status/NotificationWebComponent.js";
import { FooterWebComponent } from "./FooterWebComponent.js";
import { registerElement } from "../../renderer/registerElement.js";
import { AsideWebComponent } from "./AsideWebComponent.js";

export class AppWebComponent extends HTMLElement {
    private isInitialized = false;

    private initialize() {
        NotificationWebComponent.registerElement();
        HeaderWebComponent.registerElement();
        MainWebComponent.registerElement();
        AsideWebComponent.registerElement();
        FooterWebComponent.registerElement();

        this.classList.add("platform-" + window.process.platform);
        this.innerHTML = `\
<startgeraet-notification></startgeraet-notification>
<startgeraet-header></startgeraet-header>
<startgeraet-main></startgeraet-main>
<startgeraet-aside></startgeraet-aside>
<startgeraet-footer></startgeraet-footer>
        `;
    }

    connectedCallback() {
        if (!this.isInitialized) {
            this.initialize();
            this.isInitialized = true;
        }
    }

    static registerElement() {
        registerElement("startgeraet-app", AppWebComponent);
    }
}
