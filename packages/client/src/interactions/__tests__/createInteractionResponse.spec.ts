import { describe, it, expect } from "vite-plus/test";
import { toValidated } from "@discordkit/core/requests/toValidated";
import * as v from "valibot";
import { mockUtils } from "#mocks";
import { MessageFlag } from "../../messages/types/MessageFlag.js";
import { InteractionCallbackType } from "../types/InteractionCallbackType.js";
import { interactionCallbackResponseSchema } from "../types/InteractionCallbackResponse.js";
import {
  createInteractionResponse,
  createInteractionResponseSchema
} from "../createInteractionResponse.js";

describe(`createInteractionResponse`, { repeats: 5 }, () => {
  const { config, expected } = mockUtils.request.post(
    `/interactions/:interaction/:token/callback`,
    createInteractionResponseSchema,
    v.undefinedable(interactionCallbackResponseSchema)
  );

  it(`validates input, fetches, and validates output`, async () => {
    await expect(
      toValidated(
        createInteractionResponse,
        createInteractionResponseSchema,
        v.undefinedable(interactionCallbackResponseSchema)
      )(config, { anonymous: true })
    ).resolves.toStrictEqual(expected);
  });
});

const deferred = (flags: number) => ({
  interaction: `1234567890123456789`,
  token: `token`,
  body: {
    type: InteractionCallbackType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
    data: { flags }
  }
});

describe(`createInteractionResponseSchema deferred response flags`, () => {
  it(`accepts EPHEMERAL, so a deferred reply can be private`, () => {
    // Deferring with EPHEMERAL is how a slow command answers only the user who ran it; the loading state and the eventual reply stay private.
    expect(
      v.safeParse(
        createInteractionResponseSchema,
        deferred(MessageFlag.EPHEMERAL)
      ).success
    ).toBe(true);
  });

  it(`rejects IS_COMPONENTS_V2, which Discord only accepts on the later edit`, () => {
    // Discord: on a DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE response "the only valid message flag you may use is EPHEMERAL". Any number was accepted, so a deferral that set IS_COMPONENTS_V2 passed validation and only failed at the API, leaving the interaction unanswered.
    const result = v.safeParse(
      createInteractionResponseSchema,
      deferred(MessageFlag.EPHEMERAL | MessageFlag.IS_COMPONENTS_V2)
    );

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/EPHEMERAL/);
  });
});
