import {DateTime} from "luxon";
import {CalendarEventConflictResult} from "../results/CalendarEventConflictResult.js";
import {CalendarEventCreateResult} from "../results/CalendarEventCreateResult.js";
import {AssistantResponse} from "../../AssistantResponse.js";
import {CALENDAR_TIME_ZONE} from "../time/CalendarTimeZone.js";

export class CalendarResponsePresenter {
    public presentConflict(result: CalendarEventConflictResult): AssistantResponse {
        const requestedStart = this.toBerlin(result.requested.start);
        const requestedEnd = requestedStart.plus({minutes: result.requested.durationInMinutes});

        const formattedConflicts = result.conflicts
            .map(conflict => `• **${conflict.title}**, ${this.formatRange(this.toBerlin(conflict.start), this.toBerlin(conflict.end))}`)
            .join("\n");

        return {
            text: [
                `**${result.requested.title}**, ${this.formatRange(requestedStart, requestedEnd)}`,
                "",
                "Zu dieser Zeit ist schon etwas eingetragen:",
                formattedConflicts,
                "",
                "Soll ich den Termin trotzdem eintragen?",
            ].join("\n"),
            actions: [
                {type: "confirm-pending", reference: result.pendingReference, label: "Trotzdem eintragen"},
                {type: "cancel-pending", reference: result.pendingReference, label: "Abbrechen"},
            ],
        };
    }

    public presentCreated(result: CalendarEventCreateResult): AssistantResponse {
        const event = result.event;

        return {
            text: [
                "✅ **Termin eingetragen**",
                `**${event.title}**, ${this.formatRange(this.toBerlin(event.start), this.toBerlin(event.end))}`,
            ].join("\n"),
            actions: [
                {type: "undo-event", reference: event.id, label: "Rückgängig"},
            ],
        };
    }

    public presentCancelled(): AssistantResponse {
        return this.plain("Alles klar, der Termin wurde nicht eingetragen.");
    }

    public presentExpired(): AssistantResponse {
        return this.plain("Diese Anfrage ist abgelaufen oder wurde schon bearbeitet. Schick mir den Termin bitte noch einmal.");
    }

    public presentRemoved(): AssistantResponse {
        return this.plain("↩️ Der Termin wurde wieder entfernt.");
    }

    public plain(text: string): AssistantResponse {
        return {text, actions: []};
    }

    private toBerlin(iso: string): DateTime {
        return DateTime.fromISO(iso, {zone: CALENDAR_TIME_ZONE}).setLocale("de");
    }

    private formatRange(start: DateTime, end: DateTime): string {
        const startText = start.toFormat("ccc, dd.MM.yyyy, HH:mm");

        return start.hasSame(end, "day")
            ? `${startText}–${end.toFormat("HH:mm")} Uhr`
            : `${startText} Uhr bis ${end.toFormat("ccc, dd.MM.yyyy, HH:mm")} Uhr`;
    }
}
