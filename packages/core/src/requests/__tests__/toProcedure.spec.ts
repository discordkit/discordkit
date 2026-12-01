import { describe, it, expect } from "vite-plus/test";
import {
  pipe,
  array,
  object,
  string,
  minLength,
  maxLength,
  type InferOutput
} from "valibot";
import { initTRPC } from "@trpc/server";
import { MockUtils } from "@discordkit/test-utils";
import { type Fetcher, get } from "../methods.js";
import { toProcedure } from "../toProcedure.js";
import { discord } from "../DiscordSession.js";
import { bitfield } from "../../validations/bitfield.js";
import { snowflake } from "../../validations/snowflake.js";
import { asDigits } from "../../validations/asDigits.js";

const Permissions = {
  CREATE_INSTANT_INVITE: 0x00_00_00_00_00_00_00_01,
  KICK_MEMBERS: 0x00_00_00_00_00_00_00_02,
  BAN_MEMBERS: 0x00_00_00_00_00_00_00_04,
  ADMINISTRATOR: 0x00_00_00_00_00_00_00_08,
  MANAGE_CHANNELS: 0x00_00_00_00_00_00_00_10,
  MANAGE_GUILD: 0x00_00_00_00_00_00_00_20,
  ADD_REACTIONS: 0x00_00_00_00_00_00_00_40,
  VIEW_AUDIT_LOG: 0x00_00_00_00_00_00_00_80,
  PRIORITY_SPEAKER: 0x00_00_00_00_00_00_01_00,
  STREAM: 0x00_00_00_00_00_00_02_00,
  VIEW_CHANNEL: 0x00_00_00_00_00_00_04_00,
  SEND_MESSAGES: 0x00_00_00_00_00_00_08_00,
  SEND_TTS_MESSAGES: 0x00_00_00_00_00_00_10_00,
  MANAGE_MESSAGES: 0x00_00_00_00_00_00_20_00,
  EMBED_LINKS: 0x00_00_00_00_00_00_40_00,
  ATTACH_FILES: 0x00_00_00_00_00_00_80_00,
  READ_MESSAGE_HISTORY: 0x00_00_00_00_00_01_00_00,
  MENTION_EVERYONE: 0x00_00_00_00_00_02_00_00,
  USE_EXTERNAL_EMOJIS: 0x00_00_00_00_00_04_00_00,
  VIEW_GUILD_INSIGHTS: 0x00_00_00_00_00_08_00_00,
  CONNECT: 0x00_00_00_00_00_10_00_00,
  SPEAK: 0x00_00_00_00_00_20_00_00,
  MUTE_MEMBERS: 0x00_00_00_00_00_40_00_00,
  DEAFEN_MEMBERS: 0x00_00_00_00_00_80_00_00,
  MOVE_MEMBERS: 0x00_00_00_00_01_00_00_00,
  USE_VAD: 0x00_00_00_00_02_00_00_00,
  CHANGE_NICKNAME: 0x00_00_00_00_04_00_00_00,
  MANAGE_NICKNAMES: 0x00_00_00_00_08_00_00_00,
  MANAGE_ROLES: 0x00_00_00_00_10_00_00_00,
  MANAGE_WEBHOOKS: 0x00_00_00_00_20_00_00_00,
  MANAGE_GUILD_EXPRESSIONS: 0x00_00_00_00_40_00_00_00,
  USE_APPLICATION_COMMANDS: 0x00_00_00_00_80_00_00_00,
  REQUEST_TO_SPEAK: 0x00_00_00_01_00_00_00_00,
  MANAGE_EVENTS: 0x00_00_00_02_00_00_00_00,
  MANAGE_THREADS: 0x00_00_00_04_00_00_00_00,
  CREATE_PUBLIC_THREADS: 0x00_00_00_08_00_00_00_00,
  CREATE_PRIVATE_THREADS: 0x00_00_00_10_00_00_00_00,
  USE_EXTERNAL_STICKERS: 0x00_00_00_20_00_00_00_00,
  SEND_MESSAGES_IN_THREADS: 0x00_00_00_40_00_00_00_00,
  USE_EMBEDDED_ACTIVITIES: 0x00_00_00_80_00_00_00_00,
  MODERATE_MEMBERS: 0x00_00_01_00_00_00_00_00,
  VIEW_CREATOR_MONETIZATION_ANALYTICS: 0x00_00_02_00_00_00_00_00,
  USE_SOUNDBOARD: 0x00_00_04_00_00_00_00_00,
  CREATE_GUILD_EXPRESSIONS: 0x00_00_08_00_00_00_00_00,
  CREATE_EVENTS: 0x00_00_10_00_00_00_00_00,
  USE_EXTERNAL_SOUNDS: 0x00_00_20_00_00_00_00_00,
  SEND_VOICE_MESSAGES: 0x00_00_40_00_00_00_00_00,
  SEND_POLLS: 0x00_02_00_00_00_00_00_00,
  USE_EXTERNAL_APPS: 0x00_04_00_00_00_00_00_00
} as const;

const permissionFlag = bitfield(`permission`, Permissions);

describe(`toProcedure`, () => {
  const mockUtils = new MockUtils(discord, {
    customMocks: [
      [permissionFlag, MockUtils.flagMatcher(Permissions)],
      [snowflake, () => MockUtils.uid.getUniqueID().toString()]
    ]
  });
  const userSchema = object({
    id: snowflake,
    username: pipe(string(), minLength(2), maxLength(16)),
    permissions: asDigits(permissionFlag)
  });
  const { expected } = mockUtils.request.get(
    `/listUsers`,
    null,
    array(userSchema)
  );

  it(`builds a query procedure with no input and an output schema`, async () => {
    const tRPC = initTRPC.create();
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- its type comes from this test's local schema, which the rule does not see.
    const listUsers: Fetcher<
      null,
      InferOutput<typeof userSchema>[]
    > = async () => get(`/listUsers`);
    const listUsersProcedure = toProcedure(
      `query`,
      listUsers,
      null,
      array(userSchema)
    );

    await expect(
      tRPC
        .router({
          listUsers: listUsersProcedure(tRPC.procedure)
        })
        .createCaller({})
        .listUsers()
    ).resolves.toStrictEqual(expected);
  });

  it(`builds a query procedure with both input and output schemas`, async () => {
    const tRPC = initTRPC.create();
    const inputSchema = object({ id: snowflake });
    const sentinel = {
      id: `0`,
      username: `ab`,
      permissions: `0`
    } satisfies InferOutput<typeof userSchema>;
    const getUser: Fetcher<
      typeof inputSchema,
      InferOutput<typeof userSchema>
    > = async () => sentinel;
    const getUserProcedure = toProcedure(
      `query`,
      getUser,
      inputSchema,
      userSchema
    );

    await expect(
      tRPC
        .router({
          getUser: getUserProcedure(tRPC.procedure)
        })
        .createCaller({})
        .getUser({ id: `0` })
    ).resolves.toStrictEqual(sentinel);
  });

  it(`builds a mutation procedure with input and no output schema`, async () => {
    const tRPC = initTRPC.create();
    const inputSchema = object({ id: snowflake });
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- its type comes from this test's local schema, which the rule does not see.
    const deleteUser: Fetcher<typeof inputSchema> = async () => undefined;
    const deleteUserProcedure = toProcedure(
      `mutation`,
      deleteUser,
      inputSchema
    );

    await expect(
      tRPC
        .router({
          deleteUser: deleteUserProcedure(tRPC.procedure)
        })
        .createCaller({})
        .deleteUser({ id: `0` })
    ).resolves.toBeUndefined();
  });
});
