import {CalendarPort} from "../ports/CalendarPort.js";
import {PendingEventStore} from "../ports/PendingEventStore.js";
import {CreateCalendarEventCommand} from "../commands/CreateCalendarEventCommand.js";
import {CalendarEventConflictResult} from "../results/CalendarEventConflictResult.js";
import {CalendarEventCreateResult} from "../results/CalendarEventCreateResult.js";

export class ScheduleCalendarEventService {
    public constructor(
        private readonly calendarPort: CalendarPort,
        private readonly pendingEventStore: PendingEventStore,
    ) {}

    public async execute(command: CreateCalendarEventCommand): Promise<CalendarEventConflictResult | CalendarEventCreateResult> {
        const conflicts = await this.calendarPort.findConflicts(command);

        if (conflicts.length > 0) {
            const pendingReference = this.pendingEventStore.save(command);
            return new CalendarEventConflictResult(conflicts, command, pendingReference);
        }

        return this.create(command);
    }

    public async confirmPending(pendingReference: string): Promise<CalendarEventCreateResult | null> {
        const command = this.pendingEventStore.take(pendingReference);

        return command ? this.create(command) : null;
    }

    public cancelPending(pendingReference: string): boolean {
        return this.pendingEventStore.take(pendingReference) !== null;
    }

    private async create(command: CreateCalendarEventCommand): Promise<CalendarEventCreateResult> {
        const event = await this.calendarPort.createEvent(command);
        return new CalendarEventCreateResult(event);
    }
}
