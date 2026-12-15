import {randomUUID} from "node:crypto";
import {PendingEventStore} from "../../application/calendar/ports/PendingEventStore.js";
import {CreateCalendarEventCommand} from "../../application/calendar/commands/CreateCalendarEventCommand.js";

interface PendingEntry {
    readonly command: CreateCalendarEventCommand;
    readonly expiresAt: number;
}

export class InMemoryPendingEventStore implements PendingEventStore {
    private readonly entries = new Map<string, PendingEntry>();

    public constructor(
        private readonly timeToLiveInMs: number = 1000 * 60 * 60,
    ) {}

    public save(command: CreateCalendarEventCommand): string {
        this.removeExpired();

        const reference = randomUUID();
        this.entries.set(reference, {command, expiresAt: Date.now() + this.timeToLiveInMs});

        return reference;
    }

    public take(reference: string): CreateCalendarEventCommand | null {
        const entry = this.entries.get(reference);
        this.entries.delete(reference);

        return entry && entry.expiresAt > Date.now() ? entry.command : null;
    }

    private removeExpired(): void {
        const now = Date.now();
        for (const [reference, entry] of this.entries) {
            if (entry.expiresAt <= now) {
                this.entries.delete(reference);
            }
        }
    }
}
