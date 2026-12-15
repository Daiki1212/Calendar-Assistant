import {CalendarEventConflict} from "../dto/CalendarEventConflict.js";
import {CreateCalendarEventCommand} from "../commands/CreateCalendarEventCommand.js";

export class CalendarEventConflictResult {
  public constructor(
    public readonly conflicts: CalendarEventConflict[],
    public readonly requested: CreateCalendarEventCommand,
    public readonly pendingReference: string,
  ) {}
}
