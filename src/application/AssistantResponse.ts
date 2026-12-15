export type AssistantActionType = "confirm-pending" | "cancel-pending" | "undo-event";

export interface AssistantAction {
    readonly type: AssistantActionType;
    readonly reference: string;
    readonly label: string;
}

export interface AssistantResponse {
    readonly text: string;
    readonly actions: AssistantAction[];
}
