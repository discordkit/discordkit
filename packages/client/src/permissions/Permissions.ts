import * as v from "valibot";
import { bitfield } from "@discordkit/core/validations/bitfield";

// NOTE: Because teats bitwise operates as 32bit by default, we have
// to encode Discord permissions using hexidecimal notation `0x02`
// instead of bitwise `1 << 2`

/**
 * Permissions are a way to limit and grant certain abilities to users in Discord. A set of base permissions can be configured at the guild level for different roles. When these roles are attached to users, they grant or revoke specific privileges within the guild. Along with the guild-level permissions, Discord also supports permission overwrites that can be assigned to individual roles or members on a per-channel basis.
 *
 * | Type |	Description |	Channel Types |
 * |:----:|:-----------:|---------------|
 * | **T**	| Text	| GUILD_TEXT, GUILD_ANNOUNCEMENT, GUILD_FORUM, GUILD_MEDIA |
 * | **V**	| Voice	| GUILD_VOICE |
 * | **S**	| Stage	| GUILD_STAGE_VOICE |
 */
export const Permissions = {
  /** Allows creation of instant invites `T V S` */
  CREATE_INSTANT_INVITE: 0x00_00_00_00_00_00_00_01,
  /** Allows kicking members */
  KICK_MEMBERS: 0x00_00_00_00_00_00_00_02,
  /** Allows banning members */
  BAN_MEMBERS: 0x00_00_00_00_00_00_00_04,
  /** Allows all permissions and bypasses channel permission overwrites */
  ADMINISTRATOR: 0x00_00_00_00_00_00_00_08,
  /** Allows management and editing of channels `T V S` */
  MANAGE_CHANNELS: 0x00_00_00_00_00_00_00_10,
  /** Allows management and editing of the guild	 */
  MANAGE_GUILD: 0x00_00_00_00_00_00_00_20,
  /** Allows for adding new reactions to messages. This permission does not apply to reacting with an existing reaction on a message `T V S` */
  ADD_REACTIONS: 0x00_00_00_00_00_00_00_40,
  /** Allows for viewing of audit logs */
  VIEW_AUDIT_LOG: 0x00_00_00_00_00_00_00_80,
  /** Allows for using priority speaker in a voice channel `V` */
  PRIORITY_SPEAKER: 0x00_00_00_00_00_00_01_00,
  /** Allows the user to go live `V S` */
  STREAM: 0x00_00_00_00_00_00_02_00,
  /** Allows guild members to view a channel, which includes reading messages in text channels and joining voice channels `T V S` */
  VIEW_CHANNEL: 0x00_00_00_00_00_00_04_00,
  /** Allows for sending messages in a channel and creating threads in a forum (does not allow sending messages in threads) `T V S` */
  SEND_MESSAGES: 0x00_00_00_00_00_00_08_00,
  /** Allows for sending of `/tts` messages `T V S` */
  SEND_TTS_MESSAGES: 0x00_00_00_00_00_00_10_00,
  /** Allows for deletion of other users messages	`T V S` */
  MANAGE_MESSAGES: 0x00_00_00_00_00_00_20_00,
  /** Links sent by users with this permission will be auto-embedded `T V S` */
  EMBED_LINKS: 0x00_00_00_00_00_00_40_00,
  /** Allows for uploading images and files `T V S` */
  ATTACH_FILES: 0x00_00_00_00_00_00_80_00,
  /** Allows for reading of message history `T V S` */
  READ_MESSAGE_HISTORY: 0x00_00_00_00_00_01_00_00,
  /** Allows for using the `@everyone` tag to notify all users in a channel, and the `@here` tag to notify all online users in a channel `T V S` */
  MENTION_EVERYONE: 0x00_00_00_00_00_02_00_00,
  /** Allows the usage of custom emojis from other servers `T V S` */
  USE_EXTERNAL_EMOJIS: 0x00_00_00_00_00_04_00_00,
  /** Allows for viewing guild insights */
  VIEW_GUILD_INSIGHTS: 0x00_00_00_00_00_08_00_00,
  /** Allows for joining of a voice channel `V S` */
  CONNECT: 0x00_00_00_00_00_10_00_00,
  /** Allows for speaking in a voice channel `V` */
  SPEAK: 0x00_00_00_00_00_20_00_00,
  /** Allows for muting members in a voice channel `V S` */
  MUTE_MEMBERS: 0x00_00_00_00_00_40_00_00,
  /** Allows for deafening of members in a voice channel `V` */
  DEAFEN_MEMBERS: 0x00_00_00_00_00_80_00_00,
  /** Allows for moving of members between voice channels `V S` */
  MOVE_MEMBERS: 0x00_00_00_00_01_00_00_00,
  /** Allows for using voice-activity-detection in a voice channel `V` */
  USE_VAD: 0x00_00_00_00_02_00_00_00,
  /** Allows for modification of own nickname */
  CHANGE_NICKNAME: 0x00_00_00_00_04_00_00_00,
  /** Allows for modification of other users nicknames */
  MANAGE_NICKNAMES: 0x00_00_00_00_08_00_00_00,
  /** Allows management and editing of roles `T V S` */
  MANAGE_ROLES: 0x00_00_00_00_10_00_00_00,
  /** Allows management and editing of webhooks `T V S` */
  MANAGE_WEBHOOKS: 0x00_00_00_00_20_00_00_00,
  /** Allows management and editing of emojis, stickers, and soundboard sounds */
  MANAGE_GUILD_EXPRESSIONS: 0x00_00_00_00_40_00_00_00,
  /** Allows members to use application commands, including slash commands and context menu commands `T V S` */
  USE_APPLICATION_COMMANDS: 0x00_00_00_00_80_00_00_00,
  /** Allows for requesting to speak in stage channels. (This permission is under active development and may be changed or removed.) `S` */
  REQUEST_TO_SPEAK: 0x00_00_00_01_00_00_00_00,
  /** Allows for creating, editing, and deleting scheduled events `V S` */
  MANAGE_EVENTS: 0x00_00_00_02_00_00_00_00,
  /** Allows for deleting and archiving threads, and viewing all private threads `T` */
  MANAGE_THREADS: 0x00_00_00_04_00_00_00_00,
  /** Allows for creating public and announcement threads `T` */
  CREATE_PUBLIC_THREADS: 0x00_00_00_08_00_00_00_00,
  /** Allows for creating private threads `T` */
  CREATE_PRIVATE_THREADS: 0x00_00_00_10_00_00_00_00,
  /** Allows the usage of custom stickers from other servers `T V S` */
  USE_EXTERNAL_STICKERS: 0x00_00_00_20_00_00_00_00,
  /** Allows for sending messages in threads `T` */
  SEND_MESSAGES_IN_THREADS: 0x00_00_00_40_00_00_00_00,
  /** Allows for using Activities (applications with the `EMBEDDED` flag) in a voice channel `T V` */
  USE_EMBEDDED_ACTIVITIES: 0x00_00_00_80_00_00_00_00,
  /** Allows for timing out users to prevent them from sending or reacting to messages in chat and threads, and from speaking in voice and stage channels */
  MODERATE_MEMBERS: 0x00_00_01_00_00_00_00_00,
  /** Allows for viewing role subscription insights */
  VIEW_CREATOR_MONETIZATION_ANALYTICS: 0x00_00_02_00_00_00_00_00,
  /** Allows for using soundboard in a voice channel `V` */
  USE_SOUNDBOARD: 0x00_00_04_00_00_00_00_00,
  /** Allows for creating emojis, stickers, and soundboard sounds, and editing and deleting those created by the current user. Not yet available to developers, [see changelog](https://discord.com/developers/docs/change-log#clarification-on-permission-splits-for-expressions-and-events). */
  CREATE_GUILD_EXPRESSIONS: 0x00_00_08_00_00_00_00_00,
  /** Allows for creating scheduled events, and editing and deleting those created by the current user. Not yet available to developers, [see changelog](https://discord.com/developers/docs/change-log#clarification-on-permission-splits-for-expressions-and-events). `V S` */
  CREATE_EVENTS: 0x00_00_10_00_00_00_00_00,
  /** Allows the usage of custom soundboard sounds from other servers `V` */
  USE_EXTERNAL_SOUNDS: 0x00_00_20_00_00_00_00_00,
  /** Allows sending voice messages `T V S` */
  SEND_VOICE_MESSAGES: 0x00_00_40_00_00_00_00_00,
  /** Allows setting voice channel status `V` */
  SET_VOICE_CHANNEL_STATUS: 0x00_01_00_00_00_00_00_00,
  /** Allows sending polls `T V S` */
  SEND_POLLS: 0x00_02_00_00_00_00_00_00,
  /** Allows user-installed apps to send public responses. When disabled, users will still be allowed to use their apps but the responses will be ephemeral. This only applies to apps not also installed to the server. `T V S` */
  USE_EXTERNAL_APPS: 0x00_04_00_00_00_00_00_00,
  /** Allows pinning and unpinning messages `T` */
  PIN_MESSAGES: 0x00_08_00_00_00_00_00_00,
  /** Allows bypassing slowmode restrictions `T V S` */
  BYPASS_SLOWMODE: 0x00_10_00_00_00_00_00_00
} as const;

export const permissionsSchema = v.enum_(Permissions);
export const permissionFlag = bitfield(
  `permissionFlag`,
  Permissions,
  `Invalid Permissions Flag`
);
