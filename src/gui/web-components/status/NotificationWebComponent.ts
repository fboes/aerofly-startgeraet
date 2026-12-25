import {
    NOTIFICATION_EVENT_IDENTIFIER,
    parseNotificationEvent,
    type NotificationEventPayload,
    type NotificationEventType,
} from "../../renderer/notificationEventHandler.js";
import { BaseStateSubscriberWebComponent } from "../util/StateSubscriberWebComponent.base.js";
import { registerElement } from "../../renderer/registerElement.js";
import { html } from "../../../core/formatter/html.js";

export class NotificationWebComponent extends BaseStateSubscriberWebComponent {
    private readonly hideDelay = 3_500;
    private readonly multiHideDelay = 500;

    constructor() {
        super();
        this.role = "alert";
        this.ariaLive = "assertive";
        this.ariaAtomic = "true";
    }

    connectedCallback() {
        document.body.addEventListener(NOTIFICATION_EVENT_IDENTIFIER, this.handleNotification);

        this.subscribeToStateUpdates((state) => {
            if (state.isMissingMainMcf) {
                this.handleNotificationDetails({
                    message:
                        "`main.mcf` not found or not writable. Please use the configuration to set the correct path.",
                    type: "error",
                });
            }
        });
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        document.body.removeEventListener(NOTIFICATION_EVENT_IDENTIFIER, this.handleNotification);
    }

    private handleNotification = (event: Event): void => {
        const details = parseNotificationEvent(event);
        if (details.message === "") {
            return;
        }

        this.handleNotificationDetails(details);
    };

    private handleNotificationDetails<T>(details: NotificationEventPayload<T>) {
        this.log(details);

        const output = document.createElement("output");
        const icon = this.getIcon(details.type);

        this.querySelector("output.waiting")?.classList.add("has-stopped");

        output.innerHTML = `<startgeraet-icon icon="${html(icon)}"></startgeraet-icon>&nbsp;<span></span>`;
        (output.querySelector("span") as HTMLSpanElement).innerText = details.message;
        this.appendChild(output);

        // Create function to remove box
        const remove = () => {
            output.addEventListener("transitionend", () => output.remove(), { once: true });
            output.classList.remove("is-visible");
        };

        // Wait for box to be attached, trigger the display animation afterwards
        setTimeout(() => {
            output.classList.add(details.type, "is-visible");
        }, 1);

        // Remove the box automatically after some time
        const removeTimeout = setTimeout(
            remove,
            this.hideDelay + (this.childNodes.length - 1) * this.multiHideDelay, // Give user more time if more boxes are visible
        );

        // Clicking the box removes the box... and the timer for removal
        output.addEventListener(
            "click",
            () => {
                clearTimeout(removeTimeout);
                remove();
            },
            { once: true },
        );
    }

    private getIcon(type: NotificationEventType): "check" | "x" | "hourglass-split" | "info" {
        switch (type) {
            case "success":
                return "check";
            case "error":
                return "x";
            case "waiting":
                return "hourglass-split";
            default:
                return "info";
        }
    }

    private log<T>(details: NotificationEventPayload<T>): void {
        switch (details.type) {
            case "error":
                console.error(details.message, details.payload);
                break;
            case "waiting":
                console.warn(details.message, details.payload);
                break;
            default:
                console.log(details.message, details.payload);
                break;
        }
    }

    static registerElement() {
        registerElement("startgeraet-notification", NotificationWebComponent);
    }
}
