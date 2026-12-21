/** Name of the slash command. */
export declare const DELIVER_COMMAND_NAME: string

/** Text shown in command lists. */
export declare const DELIVER_COMMAND_DESCRIPTION: string

/** The exact usage line shown for invalid input. */
export declare const DELIVER_USAGE: string

/** Parse the text typed after `/deliver`. */
export declare function parseDeliverArguments(text: string | undefined): {
  number: number | null
  followUp: string
  valid: boolean
}

/** Build the prompt text submitted for one `/deliver` invocation. */
export declare function buildDeliverPrompt(input: {
  number: number | null
  followUp: string
  valid: boolean
}): string

/**
 * Register `/deliver` on a server plugin context, feature-detected and
 * never-throwing; `false` when the host lacks the command or session-prompt
 * API or the registration failed.
 */
export declare function registerDeliverCommand(ctx: unknown): Promise<boolean>
