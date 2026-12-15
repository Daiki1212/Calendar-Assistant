import {calendar_v3, google} from "googleapis";
import {JWT} from "google-auth-library";
import {CalendarEventCreate} from "../../../application/calendar/dto/CalendarEventCreate.js";
import {CalendarEventConflict} from "../../../application/calendar/dto/CalendarEventConflict.js";

export class GoogleCalendarGateway {
    private readonly calendar: calendar_v3.Calendar;

    public constructor(
        authClient: JWT,
        private readonly calendarId: string,
    ) {
        this.calendar = google.calendar({version: 'v3', auth: authClient});
    }

    public async findConflicts(start: string, end: string): Promise<CalendarEventConflict[]> {
        const response = await this.calendar.events.list({
            calendarId: this.calendarId,
            timeMin: start,
            timeMax: end,
            singleEvents: true,
            orderBy: 'startTime',
            maxResults: 10,
        });

        return (response.data.items ?? [])
            .filter(event => this.blocksTimeSlot(event))
            .map(event => ({
                title: event.summary ?? "Unbenannter Termin",
                start: event.start!.dateTime!,
                end: event.end!.dateTime!,
            }));
    }

    private blocksTimeSlot(event: calendar_v3.Schema$Event): boolean {
        const isMarkedAsFree = event.transparency === "transparent";
        const isAllDay = !event.start?.dateTime || !event.end?.dateTime;

        return !isMarkedAsFree && !isAllDay;
    }

    public async createEvent(title: string, start: string, end: string): Promise<CalendarEventCreate> {
        const response = await this.calendar.events.insert({
            calendarId: this.calendarId,
            requestBody: {
                summary: title,
                start: {dateTime: start},
                end: {dateTime: end},
            },
        })

        const event = response.data;
        return {
            id: event.id ?? "",
            title: event.summary ?? title,
            start: event.start?.dateTime ?? start,
            end: event.end?.dateTime ?? end,
            externalUrl: event.htmlLink ?? null,
        };
    }

    public async deleteEvent(eventId: string): Promise<void> {
        await this.calendar.events.delete({
            calendarId: this.calendarId,
            eventId,
        });
    }
}
