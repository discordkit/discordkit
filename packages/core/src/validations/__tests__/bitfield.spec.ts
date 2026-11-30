import { describe, it, expect } from "vite-plus/test";
import { object, parse, safeParse } from "valibot";
import { MockUtils } from "@discordkit/test-utils";
import { discord } from "../../requests/DiscordSession.js";
import { bitfield } from "../bitfield.js";
import { asDigits } from "../asDigits.js";
import { asInteger } from "../asInteger.js";
import { snowflake } from "../snowflake.js";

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

export const mockUtils = new MockUtils(discord, {
  customMocks: [
    [permissionFlag, MockUtils.flagMatcher(Permissions)],
    [snowflake, () => MockUtils.uid.getUniqueID().toString()]
  ]
});

describe(`bitField`, () => {
  it(`correctly parses Discord bitfield flags`, () => {
    // Single flag enabled
    expect(
      safeParse(permissionFlag, Permissions.CREATE_INSTANT_INVITE).success
    ).toBe(true);
    // Multiple flags enabled
    expect(
      safeParse(
        permissionFlag,
        Permissions.CREATE_INSTANT_INVITE | Permissions.ADD_REACTIONS
      ).success
    ).toBe(true);
  });

  it(`integrates with valimock`, { repeats: 5 }, () => {
    const sampleSchema = object({
      flags: permissionFlag
    });
    const actual = mockUtils.schema(sampleSchema);
    expect(() => parse(sampleSchema, actual)).not.toThrow();
  });

  it(`integrates with asDigits`, { repeats: 5 }, () => {
    const sampleSchema = object({
      flags: asDigits(permissionFlag)
    });
    const actual = mockUtils.schema(sampleSchema);
    expect(() => parse(sampleSchema, actual)).not.toThrow();
    expect(parse(sampleSchema, actual).flags).toBeTypeOf(`string`);
  });

  it(`integrates with asInteger`, { repeats: 5 }, () => {
    const sampleSchema = object({
      id: snowflake,
      flags: asInteger(permissionFlag)
    });
    const actual = mockUtils.schema(sampleSchema);
    expect(() => parse(sampleSchema, actual)).not.toThrow();
    expect(parse(sampleSchema, actual).flags).toBeTypeOf(`number`);
  });
});
