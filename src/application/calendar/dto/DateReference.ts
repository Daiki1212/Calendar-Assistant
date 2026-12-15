export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DateReference =
    | { readonly kind: "relative"; readonly daysFromToday: number }
    | { readonly kind: "weekday"; readonly weekday: IsoWeekday; readonly nextWeek: boolean }
    | { readonly kind: "calendar"; readonly day: number; readonly month: number; readonly year: number | null };
