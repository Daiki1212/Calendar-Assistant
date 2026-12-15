import {CreateCalendarEventCommand} from "../commands/CreateCalendarEventCommand.js";

export interface PendingEventStore {
    save(command: CreateCalendarEventCommand): string;

    take(reference: string): CreateCalendarEventCommand | null;
}
