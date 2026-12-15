import {Ollama} from "ollama";
import {OllamaCalendarResponseValidator} from "./validators/OllamaCalendarResponseValidator.js";
import {OllamaCalendarCommandParserOptions} from "./contracts/OllamaCalendarCommandParserOptions.js";
import {OllamaDateExpression, OllamaWeekday} from "./contracts/OllamaCalendarResponse.js";
import {NeedsClarificationCommand} from "../../application/calendar/commands/NeedsClarificationCommand.js";
import {CalendarEventDraftCommand} from "../../application/calendar/commands/CalendarEventDraftCommand.js";
import {CalendarCommand} from "../../application/calendar/dto/CalendarCommand.js";
import {DateReference, IsoWeekday} from "../../application/calendar/dto/DateReference.js";
import {CalendarCommandParser} from "../../application/calendar/ports/CalendarCommandParser.js";

const DEFAULT_DURATION_IN_MINUTES = 60;

const ISO_WEEKDAYS: Record<OllamaWeekday, IsoWeekday> = {
    montag: 1,
    dienstag: 2,
    mittwoch: 3,
    donnerstag: 4,
    freitag: 5,
    samstag: 6,
    sonntag: 7,
};

export class OllamaCalendarCommandParserAdapter implements CalendarCommandParser {
    private readonly client: Ollama
    private readonly responseValidator: OllamaCalendarResponseValidator

    public constructor(
        private readonly options: OllamaCalendarCommandParserOptions,
    ) {
        this.client = new Ollama({
            host: options.host,
        })

        this.responseValidator = new OllamaCalendarResponseValidator();
    }

    public async parse(input: string): Promise<CalendarCommand> {
        const response = await this.client.chat({
            model: this.options.model,
            stream: false,
            think: false,
            messages: [
                {
                    role: "system",
                    content: this.createSystemPrompt(),
                },
                {
                    role: "user",
                    content: input,
                }
            ],
            format: this.responseValidator.getJsonSchema(),
            options: {
                temperature: 0,
            }
        });

        const json: unknown = JSON.parse(response.message.content);
        const result = this.responseValidator.validate(json);

        if (!result) {
            return new NeedsClarificationCommand("Das habe ich nicht verstanden. Kannst du den Termin anders formulieren?");
        }

        if (!result.title) {
            return new NeedsClarificationCommand("Wie soll der Termin heißen?");
        }

        if (result.date.kind === "missing") {
            return new NeedsClarificationCommand(`An welchem Tag ist „${result.title}“?`);
        }

        if (!result.time) {
            return new NeedsClarificationCommand(`Um wieviel Uhr beginnt „${result.title}“?`);
        }

        return new CalendarEventDraftCommand(
            result.title,
            this.toDateReference(result.date),
            result.time,
            result.durationInMinutes ?? DEFAULT_DURATION_IN_MINUTES,
        );
    }

    private toDateReference(date: Exclude<OllamaDateExpression, { kind: "missing" }>): DateReference {
        switch (date.kind) {
            case "relative":
                return {kind: "relative", daysFromToday: date.daysFromToday};
            case "weekday":
                return {kind: "weekday", weekday: ISO_WEEKDAYS[date.weekday], nextWeek: date.nextWeek};
            case "calendar":
                return {kind: "calendar", day: date.day, month: date.month, year: date.year};
        }
    }

    private createSystemPrompt(): string {
        return `
You extract calendar events from German natural language.
You NEVER calculate dates. You only describe the date the way the user said it.
Never invent information: if something is not in the input, use null or kind "missing".

Fields:
- "title": a short, capitalized German title, e.g. "Raid Alli". null if the input contains no title.
- "date": the date expression, exactly one kind:
  - kind "relative": "heute" = 0, "morgen" = 1, "übermorgen" = 2, "in 3 Tagen" = 3, "in 2 Wochen" = 14 -> "daysFromToday".
  - kind "weekday": a weekday name like "Dienstag", "am Freitag", "nächsten Freitag" -> "weekday" in lowercase German, "nextWeek": false.
    ONLY if the user explicitly says "nächste Woche <Wochentag>" or "<Wochentag> nächste Woche" -> "nextWeek": true.
  - kind "calendar": an explicit date like "1.1.", "24.12.", "3. März", "24.12.2027" -> "day", "month", and "year" only if the user states a year, otherwise null.
  - kind "missing": ONLY if the input contains no date at all.
- "time": the start time in 24h format "HH:mm", e.g. "8 Uhr abends" = "20:00", "halb 8 abends" = "19:30". null if no time is given.
- "durationInMinutes": only if the user states a duration or an end time, otherwise null.

Examples:
"1.1 19 Uhr 3 Stunden raid alli"
{"title": "Raid Alli", "date": {"kind": "calendar", "day": 1, "month": 1, "year": null}, "time": "19:00", "durationInMinutes": 180}

"morgen Raid"
{"title": "Raid", "date": {"kind": "relative", "daysFromToday": 1}, "time": null, "durationInMinutes": null}

"Dienstag halb 8 abends Zahnarzt"
{"title": "Zahnarzt", "date": {"kind": "weekday", "weekday": "dienstag", "nextWeek": false}, "time": "19:30", "durationInMinutes": null}

"nächste Woche Freitag 18-22 Uhr Spieleabend"
{"title": "Spieleabend", "date": {"kind": "weekday", "weekday": "freitag", "nextWeek": true}, "time": "18:00", "durationInMinutes": 240}

"Kino um 20 Uhr"
{"title": "Kino", "date": {"kind": "missing"}, "time": "20:00", "durationInMinutes": null}
        `.trim();
    }
}
