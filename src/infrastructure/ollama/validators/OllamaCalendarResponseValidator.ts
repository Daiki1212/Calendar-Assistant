import {z} from "zod";
import {OllamaCalendarResponse} from "../contracts/OllamaCalendarResponse.js";

export class OllamaCalendarResponseValidator {
    private readonly schema = z.object({
        title: z.string().min(1).nullable(),

        date: z.discriminatedUnion("kind", [
            z.object({
                kind: z.literal("relative"),
                daysFromToday: z.number().int().min(0).max(366),
            }),
            z.object({
                kind: z.literal("weekday"),
                weekday: z.enum(["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"]),
                nextWeek: z.boolean(),
            }),
            z.object({
                kind: z.literal("calendar"),
                day: z.number().int().min(1).max(31),
                month: z.number().int().min(1).max(12),
                year: z.number().int().min(2000).max(2100).nullable(),
            }),
            z.object({
                kind: z.literal("missing"),
            }),
        ]),

        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
        durationInMinutes: z.number().int().positive().nullable(),
    });

    public validate(
        input: unknown,
    ): OllamaCalendarResponse | null {
        const result = this.schema.safeParse(input);

        if (!result.success) {
            console.warn("Invalid LLM response:", {input, issues: result.error.issues});
            return null;
        }

        return result.data;
    }

    public getJsonSchema(): object {
        return z.toJSONSchema(this.schema);
    }
}
