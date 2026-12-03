import { describe, it, expect, expectTypeOf } from "vite-plus/test";
import * as v from "valibot";
import { toValidated } from "@discordkit/core/requests/toValidated";
import { mockUtils } from "#mocks";
import { executeWebhook, executeWebhookSchema } from "../executeWebhook.js";
import { type Message, messageSchema } from "../../messages/types/Message.js";

describe(`executeWebhook`, { repeats: 5 }, () => {
  const { config, expected } = mockUtils.request.post(
    `/webhooks/:webhook/:token`,
    executeWebhookSchema,
    v.undefinedable(messageSchema)
  );

  it(`validates input, fetches, and validates output`, async () => {
    await expect(
      toValidated(
        executeWebhook,
        executeWebhookSchema,
        v.undefinedable(messageSchema)
      )(config, {
        anonymous: true
      })
    ).resolves.toEqual(expected);
  });

  it(`resolves to the created message, which Discord returns when wait is true`, () => {
    // Discord: "Returns a message or `204 No Content` depending on the `wait` query parameter." Typed as returning nothing, a caller who passed `wait: true` to learn the new message's id had to cast the result.
    expectTypeOf(executeWebhook).returns.resolves.toEqualTypeOf<
      Message | undefined
    >();
  });
});
const request = (embed: Record<string, unknown>) => ({
  webhook: `1234567890123456789`,
  token: `token`,
  body: { embeds: [embed] }
});

describe(`executeWebhookSchema embeds`, () => {
  it(`accepts an embed that sets only the fields it uses`, () => {
    // Every embed field is optional on Discord's side. The embed here was rebuilt without `partial`, so a webhook could only send an embed that set every field, video and provider included.
    expect(
      v.safeParse(
        executeWebhookSchema,
        request({ title: `Patch notes`, description: `Fixed a bug.` })
      ).success
    ).toBe(true);
  });

  it(`still rejects an embed type other than rich`, () => {
    // Webhook embeds are always rich; letting another type through would misdescribe what Discord renders.
    expect(
      v.safeParse(
        executeWebhookSchema,
        request({ type: `image`, title: `Patch notes` })
      ).success
    ).toBe(false);
  });

  it(`accepts an empty embeds array alongside content`, () => {
    // Discord gives `embeds` only a maximum ("array of up to 10 embed objects"), and `createMessage` accepts `embeds: []`. A webhook message built from a list that happened to be empty failed validation here although Discord sends it.
    expect(
      v.safeParse(executeWebhookSchema, {
        webhook: `1234567890123456789`,
        token: `token`,
        body: { content: `No changes today.`, embeds: [] }
      }).success
    ).toBe(true);
  });
});
