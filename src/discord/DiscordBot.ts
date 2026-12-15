import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonInteraction,
    ButtonStyle,
    ChannelType,
    Client,
    Events,
    IntentsBitField,
    Interaction,
    Message,
    Partials,
} from "discord.js";
import {DiscordBotConfig} from "./DiscordBotConfig.js";
import {Assistant} from "../application/Assistant.js";
import {AssistantAction, AssistantActionType, AssistantResponse} from "../application/AssistantResponse.js";

const BUTTON_STYLES: Record<AssistantActionType, ButtonStyle> = {
    "confirm-pending": ButtonStyle.Primary,
    "cancel-pending": ButtonStyle.Secondary,
    "undo-event": ButtonStyle.Secondary,
};

const CUSTOM_ID_SEPARATOR = ":";

export class DiscordBot {
    private readonly client: Client

    constructor(
        private readonly discordBotConfig: DiscordBotConfig,
        private readonly assistant: Assistant,
    ) {
        this.client = new Client({
            intents: [
                IntentsBitField.Flags.Guilds,
                IntentsBitField.Flags.GuildMessages,
                IntentsBitField.Flags.DirectMessages,
                IntentsBitField.Flags.MessageContent,
            ],
            partials: [
                Partials.Channel,
            ],
        })

        this.registerEvents();
    };

    public async start(): Promise<void> {
        await this.client.login(this.discordBotConfig.token);
    }

    private registerEvents(): void {
        this.client.once(
            Events.ClientReady,
            async (client) => {
                console.log("Ready! Logged in", client.user.tag);
                try {
                    await this.handleReady();
                } catch (error) {
                    console.error("Error sending ready message:", error);
                }
            }
        )

        this.client.on(
            Events.MessageCreate,
            async (message) => {
                try {
                    await this.handleMessage(message);
                } catch (error) {
                    console.error("Error handling Discord message:", error);
                }
            }
        )

        this.client.on(
            Events.InteractionCreate,
            async (interaction) => {
                try {
                    await this.handleInteraction(interaction);
                } catch (error) {
                    console.error("Error handling Discord interaction:", error);
                }
            }
        )

        this.client.on(
            Events.Error,
            (error) => {
                console.error("Discord Client Error:", error);
            }
        )
    }

    private async handleReady(): Promise<void> {
        for (const userId of this.discordBotConfig.userId) {
            const user = await this.client.users.fetch(userId);
            await user.send("Ich bin bereit!");
        }
    }

    private isAllowedUser(userId: string): boolean {
        return this.discordBotConfig.userId.includes(userId);
    }

    private async handleMessage(message: Message): Promise<void> {
        if (
            message.author.bot ||
            !this.isAllowedUser(message.author.id) ||
            message.channel.type !== ChannelType.DM
        ) return;

        const content = message.content.trim();
        if (!content) return;

        console.log({
            author: message.author.username,
            authorId: message.author.id,
            content: content,
        });

        const response = await this.assistant.handle(content);

        await message.reply(this.render(response));
    }

    private async handleInteraction(interaction: Interaction): Promise<void> {
        if (!interaction.isButton() || !this.isAllowedUser(interaction.user.id)) return;

        const action = this.parseCustomId(interaction);
        if (!action) return;

        console.log({
            author: interaction.user.username,
            authorId: interaction.user.id,
            action: action.type,
        });

        await interaction.deferUpdate();

        const response = await this.assistant.handleAction(action.type, action.reference);

        await interaction.editReply(this.render(response));
    }

    private parseCustomId(interaction: ButtonInteraction): { type: AssistantActionType, reference: string } | null {
        const separatorIndex = interaction.customId.indexOf(CUSTOM_ID_SEPARATOR);
        if (separatorIndex < 0) return null;

        const type = interaction.customId.slice(0, separatorIndex);
        const reference = interaction.customId.slice(separatorIndex + 1);

        if (!(type in BUTTON_STYLES) || !reference) return null;

        return {type: type as AssistantActionType, reference};
    }

    private render(response: AssistantResponse): { content: string, components: ActionRowBuilder<ButtonBuilder>[] } {
        const components = response.actions.length > 0
            ? [new ActionRowBuilder<ButtonBuilder>().addComponents(response.actions.map(action => this.toButton(action)))]
            : [];

        return {content: response.text, components};
    }

    private toButton(action: AssistantAction): ButtonBuilder {
        return new ButtonBuilder()
            .setCustomId(`${action.type}${CUSTOM_ID_SEPARATOR}${action.reference}`)
            .setLabel(action.label)
            .setStyle(BUTTON_STYLES[action.type]);
    }
}
