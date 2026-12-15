import {CalendarCommand} from "../dto/CalendarCommand.js";
import {DateReference} from "../dto/DateReference.js";

export class CalendarEventDraftCommand implements CalendarCommand {
    public readonly type = "calendar-event-draft";

    constructor(
        public readonly title: string,
        public readonly date: DateReference,
        public readonly time: string,
        public readonly durationInMinutes: number,
    ) {}
}
