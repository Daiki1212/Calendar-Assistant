export type OllamaWeekday = "montag" | "dienstag" | "mittwoch" | "donnerstag" | "freitag" | "samstag" | "sonntag";

export type OllamaDateExpression =
    | { kind: "relative"; daysFromToday: number }
    | { kind: "weekday"; weekday: OllamaWeekday; nextWeek: boolean }
    | { kind: "calendar"; day: number; month: number; year: number | null }
    | { kind: "missing" };

export interface OllamaCalendarResponse {
    title: string | null;
    date: OllamaDateExpression;
    time: string | null;
    durationInMinutes: number | null;
}
