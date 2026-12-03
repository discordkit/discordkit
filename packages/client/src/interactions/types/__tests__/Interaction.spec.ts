import { describe, it, expect, expectTypeOf } from "vite-plus/test";
import * as v from "valibot";
import { type Interaction, interactionSchema } from "../Interaction.js";
import { InteractionType } from "../InteractionType.js";
import type { ApplicationCommandDataSchema } from "../ApplicationCommandData.js";
import type { MessageComponentData } from "../MessageComponentData.js";
import type { ModalSubmitData } from "../ModalSubmitData.js";
import { ComponentType } from "../../../components/types/ComponentType.js";
import { ApplicationCommandType } from "../../../application-commands/types/ApplicationCommandType.js";

// The fields every interaction carries, camel-cased the way the client receives them. Only `type` and `data` vary between the cases below.
const interaction = (type: number, data: unknown) => ({
  id: `1234567890123456789`,
  applicationId: `1234567890123456789`,
  type,
  data,
  token: `token`,
  version: 1,
  appPermissions: `0`,
  entitlements: [],
  authorizingIntegrationOwners: { "0": `1234567890123456789` },
  attachmentSizeLimit: 26_214_400
});

const slashCommand = {
  id: `1234567890123456789`,
  name: `ping`,
  type: ApplicationCommandType.CHAT_INPUT
};

describe(`interactionSchema data`, () => {
  it(`parses a button click, whose data is message component data`, () => {
    // Discord sends a Message Component Data structure for a MESSAGE_COMPONENT interaction. `data` only accepted application command data, so every button click and select menu choice failed to parse.
    const result = v.safeParse(
      interactionSchema,
      interaction(InteractionType.MESSAGE_COMPONENT, {
        customId: `confirm`,
        componentType: ComponentType.Button
      })
    );

    expect(result.success).toBe(true);
    expect(result.output).toMatchObject({ data: { customId: `confirm` } });
  });

  it(`parses a modal submission, whose data is modal submit data`, () => {
    // Discord sends a Modal Submit Data structure for a MODAL_SUBMIT interaction, so a submitted modal failed to parse as well.
    const result = v.safeParse(
      interactionSchema,
      interaction(InteractionType.MODAL_SUBMIT, {
        customId: `feedback_modal`,
        components: [
          {
            type: ComponentType.Label,
            id: 1,
            component: {
              type: ComponentType.TextInput,
              id: 2,
              customId: `feedback`,
              value: `Love it`
            }
          }
        ]
      })
    );

    expect(result.success).toBe(true);
    expect(result.output).toMatchObject({
      data: { components: [{ component: { value: `Love it` } }] }
    });
  });

  it(`still parses a slash command and an autocomplete request`, () => {
    // Both carry Application Command Data. Accepting the other data structures must not stop these parsing.
    expect(
      v.safeParse(
        interactionSchema,
        interaction(InteractionType.APPLICATION_COMMAND, slashCommand)
      ).success
    ).toBe(true);
    expect(
      v.safeParse(
        interactionSchema,
        interaction(
          InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE,
          slashCommand
        )
      ).success
    ).toBe(true);
  });

  it(`rejects data that does not match the interaction's type`, () => {
    // The data's structure is decided by `type`. A component interaction whose data has no `customId` would reach a handler that narrowed on `type` and then read a field that is not there.
    expect(
      v.safeParse(
        interactionSchema,
        interaction(InteractionType.MESSAGE_COMPONENT, slashCommand)
      ).success
    ).toBe(false);
  });

  it(`types data by the interaction's type, so narrowing on type gives the right data`, () => {
    // Handlers branch on `type` before reading `data`, as `onInteractionCreate`'s example does. After that check, `data` has to be typed as what Discord sends for that type, or a component handler cannot read `customId` without a cast.
    expectTypeOf<
      Extract<
        Interaction,
        { type: typeof InteractionType.MESSAGE_COMPONENT }
      >[`data`]
    >().toEqualTypeOf<MessageComponentData | undefined>();
    expectTypeOf<
      Extract<
        Interaction,
        { type: typeof InteractionType.MODAL_SUBMIT }
      >[`data`]
    >().toEqualTypeOf<ModalSubmitData | undefined>();
  });

  it(`lets data be read before narrowing, so a presence check still compiles`, () => {
    // Code that checks `interaction.data` before looking at `type` compiled against the old single interface. A ping has no data, but if its variant left `data` out entirely, reading it from the union would stop compiling.
    expectTypeOf<Interaction[`data`]>().toEqualTypeOf<
      | ApplicationCommandDataSchema
      | MessageComponentData
      | ModalSubmitData
      | undefined
    >();
  });

  it(`rejects data on a ping, which Discord never sends`, () => {
    // Discord: data is "guaranteed to be present for all interaction types besides PING". The ping variant declares `data` only so it can be read; it must not let a payload through.
    expect(
      v.safeParse(
        interactionSchema,
        interaction(InteractionType.PING, slashCommand)
      ).success
    ).toBe(false);
  });
});
