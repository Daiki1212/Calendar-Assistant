import {DateTime} from "luxon";
import {CalendarEventDraftCommand} from "../commands/CalendarEventDraftCommand.js";
import {CreateCalendarEventCommand} from "../commands/CreateCalendarEventCommand.js";
import {NeedsClarificationCommand} from "../commands/NeedsClarificationCommand.js";
import {DateReference} from "../dto/DateReference.js";
import {CALENDAR_TIME_ZONE} from "../time/CalendarTimeZone.js";

const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export class CalendarEventDraftResolver {
    public constructor(
        private readonly now: () => DateTime = () => DateTime.now(),
    ) {}

    public resolve(draft: CalendarEventDraftCommand): CreateCalendarEventCommand | NeedsClarificationCommand {
        const now = this.now().setZone(CALENDAR_TIME_ZONE);
        const today = now.startOf("day");
        const date = this.resolveDate(draft.date, today);

        if (!date) {
            return new NeedsClarificationCommand("Das Datum konnte ich nicht eindeutig bestimmen. An welchem Tag soll der Termin sein?");
        }

        const time = TIME_PATTERN.exec(draft.time);
        if (!time) {
            return new NeedsClarificationCommand("Die Uhrzeit habe ich nicht verstanden. Um wieviel Uhr beginnt der Termin?");
        }

        const start = date.set({hour: Number(time[1]), minute: Number(time[2])});

        if (start < now) {
            const formattedStart = start.setLocale("de").toFormat("ccc, dd.MM.yyyy, HH:mm");
            return new NeedsClarificationCommand(`„${draft.title}“ würde am ${formattedStart} Uhr in der Vergangenheit liegen. Wann soll der Termin stattfinden?`);
        }

        return new CreateCalendarEventCommand(
            draft.title,
            start.toFormat("yyyy-MM-dd'T'HH:mm:ss"),
            draft.durationInMinutes,
        );
    }

    private resolveDate(reference: DateReference, today: DateTime): DateTime | null {
        switch (reference.kind) {
            case "relative":
                return reference.daysFromToday >= 0
                    ? today.plus({days: reference.daysFromToday})
                    : null;

            case "weekday":
                return reference.nextWeek
                    ? today.startOf("week").plus({weeks: 1, days: reference.weekday - 1})
                    : today.plus({days: ((reference.weekday - today.weekday + 7) % 7) || 7});

            case "calendar":
                return this.resolveCalendarDate(reference.day, reference.month, reference.year, today);
        }
    }

    private resolveCalendarDate(day: number, month: number, year: number | null, today: DateTime): DateTime | null {
        if (year !== null) {
            return this.valiDate(year, month, day);
        }

        const thisYear = this.valiDate(today.year, month, day);
        if (thisYear && thisYear >= today) {
            return thisYear;
        }

        return this.valiDate(today.year + 1, month, day);
    }

    private valiDate(year: number, month: number, day: number): DateTime | null {
        const date = DateTime.fromObject({year, month, day}, {zone: CALENDAR_TIME_ZONE});
        return date.isValid ? date : null;
    }
}
