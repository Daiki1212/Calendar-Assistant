import {CalendarCommandParser} from "./calendar/ports/CalendarCommandParser.js";
import {NeedsClarificationCommand} from "./calendar/commands/NeedsClarificationCommand.js";
import {CalendarEventDraftCommand} from "./calendar/commands/CalendarEventDraftCommand.js";
import {CalendarEventDraftResolver} from "./calendar/services/CalendarEventDraftResolver.js";
import {ScheduleCalendarEventService} from "./calendar/services/ScheduleCalendarEventService.js";
import {RemoveCalendarEventService} from "./calendar/services/RemoveCalendarEventService.js";
import {CalendarEventConflictResult} from "./calendar/results/CalendarEventConflictResult.js";
import {CalendarResponsePresenter} from "./calendar/presenters/CalendarResponsePresenter.js";
import {AssistantActionType, AssistantResponse} from "./AssistantResponse.js";

export class Assistant {
    private readonly presenter = new CalendarResponsePresenter();

    public constructor(
        private readonly calendarCommandParser: CalendarCommandParser,
        private readonly calendarEventDraftResolver: CalendarEventDraftResolver,
        private readonly scheduleCalendarEventService: ScheduleCalendarEventService,
        private readonly removeCalendarEventService: RemoveCalendarEventService,
    ) {}

    public async handle(input: string): Promise<AssistantResponse> {
        try {
            const parsed = await this.calendarCommandParser.parse(input);

            if (parsed instanceof NeedsClarificationCommand) {
                return this.presenter.plain(parsed.question);
            }

            if (!(parsed instanceof CalendarEventDraftCommand)) {
                throw new Error("Unbekannter Command", {cause: parsed});
            }

            const command = this.calendarEventDraftResolver.resolve(parsed);
            if (command instanceof NeedsClarificationCommand) {
                return this.presenter.plain(command.question);
            }

            const result = await this.scheduleCalendarEventService.execute(command);

            if (result instanceof CalendarEventConflictResult) {
                return this.presenter.presentConflict(result);
            }

            return this.presenter.presentCreated(result);
        } catch (error) {
            console.error("Error handling command:", error);
            return this.presenter.plain("Something went wrong. Please Try again.");
        }
    }

    public async handleAction(type: AssistantActionType, reference: string): Promise<AssistantResponse> {
        try {
            switch (type) {
                case "confirm-pending": {
                    const result = await this.scheduleCalendarEventService.confirmPending(reference);
                    return result ? this.presenter.presentCreated(result) : this.presenter.presentExpired();
                }
                case "cancel-pending":
                    if (this.scheduleCalendarEventService.cancelPending(reference)) {
                        return this.presenter.presentCancelled();
                    }
                    return this.presenter.presentExpired();
                case "undo-event":
                    await this.removeCalendarEventService.execute(reference);
                    return this.presenter.presentRemoved();
            }
        } catch (error) {
            console.error("Error handling action:", {type, reference, error});
            return this.presenter.plain("Da ist etwas schiefgelaufen. Bitte versuche es erneut.");
        }
    }
}
