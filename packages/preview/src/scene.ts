import type { ModalCallbackData } from "@discordkit/client/interactions/types/InteractionCallbackData";
import type { Embed } from "@discordkit/client/messages/types/Embed";
import type { MessageComponent } from "@discordkit/client/messages/types/MessageComponent";
import type { SceneViewport } from "./viewport.js";

export type { SceneViewport } from "./viewport.js";

/** Discord's four appearance settings, by the names its settings UI uses. */
export type Theme = `light` | `ash` | `dark` | `onyx`;

/**
 * The part of a message body the renderer draws: the body you would pass to `createMessage`.
 *
 * A message is drawn as Components V2 when `flags` has `IS_COMPONENTS_V2` (`1 << 15`) or when `components` holds anything but action rows, which only V2 allows. Otherwise it is a classic message: `content`, then `embeds`, then rows of buttons.
 */
export interface MessagePayload {
  /** A classic message's text. */
  content?: string;
  /** A classic message's embeds, drawn under its content. */
  embeds?: Embed[];
  components?: MessageComponent;
  flags?: number;
}

export interface SceneMessage {
  payload: MessagePayload;
  /** Key into `context.users`. Without one the message is drawn as from an app named "App". */
  author?: string;
  /** Drawn as an ephemeral reply: tinted, with "Only you can see this" under it. */
  ephemeral?: boolean;
  /** Marked "(edited)". */
  edited?: boolean;
  /** When the message was sent, as an ISO 8601 string. Defaults to the scene's `now`. Drives the header time and whether the message joins the group above it. */
  timestamp?: string;
  /** What to draw open in this message, as the client shows it after a click: the `customId` of a String Select, drawn with its options listed below it, or the `id` (a number) of an Overflow Menu, drawn with its menu below it. Only these can be drawn open: the other selects list members, roles or channels the client fetches. An overflow menu has no `customId`, so it needs an `id` to be named here. */
  openSelect?: string | number;
}

/** The modal a bot opens: the `data` of an interaction response of type `MODAL` (9), as you would pass it to `createInteractionResponse`. Its `components` are Labels and Text Displays, or the older Action Rows of one Text Input. */
export type ModalPayload = ModalCallbackData;

/** What a person has put into one field of a modal: the text of a Text Input or the chosen value of a Radio Group (a string); the chosen values of a select, the checked options of a Checkbox Group, or the names of the files in a File Upload (strings); whether a Checkbox is ticked (a boolean); the colour chosen in a Color Picker (a number, the RGB integer, such as `0x5865f2`). */
export type ModalValue = string | string[] | boolean | number;

/**
 * A modal open over the channel, as the client shows it after a button or command opens it. There is one at most, drawn over every message in the scene, so a scene of "the message with the button, then the modal it opens" is the message plus this.
 *
 * Without `values` the modal is drawn as it opens: empty, except for what the payload fills in (a Text Input's `value`, options marked `default`).
 */
export interface SceneModal {
  payload: ModalPayload;
  /** Key into `context.users`: the app the form is submitted to, whose avatar and name the modal shows. Without one it is the app named "App" a message without an author is from. */
  author?: string;
  /** What has been filled in, keyed by each field's `customId`, drawn in place of the payload's own value or defaults. */
  values?: Record<string, ModalValue>;
  /** Drawn as after Submit was pressed with something missing: every required field left empty, and every text shorter than its `minLength`, shows the error the client shows under it. */
  submitted?: boolean;
}

export interface SceneUser {
  /** The name shown in the message header and in mentions: the member's display name. */
  name: string;
  /** Avatar image URL, or `attachment://name` for a file listed in `context.attachments`. Without one, a coloured circle with the name's initial is drawn, with no network. */
  avatar?: string;
  /** An app or bot account: its messages carry the "APP" tag. */
  bot?: boolean;
  /** A verified app: the tag carries a check mark. */
  verified?: boolean;
}

export interface SceneRole {
  name: string;
  /** The role colour as a number, as the API returns it. `0` or absent means no colour, and the mention uses the default mention colours. */
  color?: number;
}

export interface SceneChannel {
  name: string;
  type?: number;
}

export interface SceneEmoji {
  name: string;
  /** Image URL, or `attachment://name`. */
  url: string;
  animated?: boolean;
}

export interface SceneAttachment {
  /** Path to the file on disk, resolved against the working directory. */
  path: string;
  /** The file's size in bytes, which a File component shows under its name. The renderer does not read it from the file. */
  size?: number;
}

/** A product an app sells, as a Premium button shows it. A payload names only the SKU's id; the client looks up the rest. */
export interface SceneSku {
  name: string;
  /** The price as the viewer would see it, already formatted, such as `$4.99`. */
  price?: string;
}

/** What mentions, custom emoji, attachments and SKUs resolve to, keyed by id (attachments by file name). An id with no entry renders the way Discord shows an unknown one. */
export interface SceneContext {
  users?: Record<string, SceneUser>;
  roles?: Record<string, SceneRole>;
  channels?: Record<string, SceneChannel>;
  emoji?: Record<string, SceneEmoji>;
  attachments?: Record<string, SceneAttachment>;
  skus?: Record<string, SceneSku>;
}

/** One or more messages, drawn top to bottom as they would stack in a channel, and optionally a modal open over them. */
export interface Scene {
  /** The channel's messages. May be empty only when the scene has a `modal`, which is then drawn over an empty channel. */
  messages: SceneMessage[];
  /** A modal open over the messages. */
  modal?: SceneModal;
  context?: SceneContext;
  /** The scene's clock, as an ISO 8601 string. Relative timestamps and "Today at" are measured from it, so the same scene renders the same on any day. Defaults to `defaultNow`. */
  now?: string;
  /** IANA time zone the viewer is in, such as `Asia/Tokyo`. Defaults to `UTC`. */
  timeZone?: string;
  /** The viewer's Discord language, as a BCP 47 tag such as `en-US` or `ja`. Sets how dates and times are written and which font stack Discord uses. Defaults to `en-US`. */
  locale?: string;
  /** Draws every spoiler revealed, as it looks after a click. Spoilers are hidden by default, as a posted message shows them. */
  revealSpoilers?: boolean;
  /** Draws every collapsible item expanded, as it looks after each is clicked open. Without it, each item is drawn open or closed by its `expanded`, as a posted message first shows it. */
  expandCollapsibles?: boolean;
  /** Defaults to `dark`, Discord's default appearance. */
  theme?: Theme;
  /** Width of the chat column in CSS pixels. Defaults to 600. The same as one free-width viewport; ignored when `viewports` is set. */
  width?: number;
  /** The views the scene is meant to be checked in, side by side: devices from the registry (`{ "device": "iphone-14-pro" }`, a desktop window with `"memberList": false` to close the member list) or free widths (`{ "width": 600 }`). Studio shows these, and `render` draws them all into one image. */
  viewports?: SceneViewport[];
}

export const defaultTheme: Theme = `dark`;
export const defaultWidth = 600;
/** A fixed default clock, so a scene that names none still renders the same on every run. */
export const defaultNow = `2026-01-01T12:00:00.000Z`;
export const defaultTimeZone = `UTC`;
export const defaultLocale = `en-US`;
