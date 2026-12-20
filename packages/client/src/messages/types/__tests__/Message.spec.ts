import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { messageSchema } from "../Message.js";
import { ComponentType } from "../../../components/types/ComponentType.js";
import { MessageType } from "../MessageType.js";

describe(`messageSchema`, () => {
  it(`accepts the flat components array Discord sends`, () => {
    // `messageComponentSchema` is itself an array, so wrapping it in
    // `v.array()` produced `ActionRow[][]` — a shape Discord never sends,
    // which meant parsing a real message with components failed.
    const result = v.safeParse(messageSchema, {
      id: `1234567890123456789`,
      channelId: `1234567890123456789`,
      author: {
        id: `1234567890123456789`,
        username: `someone`,
        discriminator: `0001`,
        globalName: null,
        avatar: null
      },
      content: ``,
      timestamp: new Date().toISOString(),
      editedTimestamp: null,
      tts: false,
      mentionEveryone: false,
      mentions: [],
      mentionRoles: [],
      attachments: [],
      embeds: [],
      pinned: false,
      type: 0,
      flags: 0,
      components: [
        {
          type: ComponentType.ActionRow,
          components: [
            {
              type: ComponentType.Button,
              style: 2,
              label: `Yes`,
              customId: `yes`
            }
          ]
        }
      ]
    });

    expect(result.success).toBe(true);
  });

  it(`keeps the actor who triggered a system message`, () => {
    // In a bot join message the author is the bot; `actor` is the only record of who added it. An unmodelled key is stripped on parse, so without the field that user was lost.
    const actor = {
      id: `2234567890123456789`,
      username: `inviter`,
      discriminator: `0`,
      globalName: `Inviter`,
      avatar: null
    };

    const message = v.parse(messageSchema, {
      id: `1234567890123456789`,
      channelId: `1234567890123456789`,
      author: {
        id: `3234567890123456789`,
        username: `somebot`,
        discriminator: `0`,
        globalName: null,
        avatar: null,
        bot: true
      },
      content: ``,
      timestamp: new Date().toISOString(),
      editedTimestamp: null,
      tts: false,
      mentionEveryone: false,
      mentions: [],
      mentionRoles: [],
      attachments: [],
      embeds: [],
      pinned: false,
      type: MessageType.USER_JOIN,
      flags: 0,
      actor
    });

    expect(message.actor).toMatchObject(actor);
  });
});
