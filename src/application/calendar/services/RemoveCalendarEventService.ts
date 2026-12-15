import {CalendarPort} from "../ports/CalendarPort.js";

export class RemoveCalendarEventService {
    public constructor(
        private readonly calendarPort: CalendarPort,
    ) {}

    public async execute(eventId: string): Promise<void> {
        await this.calendarPort.deleteEvent(eventId);
    }
}
