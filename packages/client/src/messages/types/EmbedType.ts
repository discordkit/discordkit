import * as v from "valibot";

/**
 * ### [Embed Type](https://discord.com/developers/docs/resources/message#embed-object)
 */
export enum EmbedType {
  /** generic embed rendered from embed attributes */
  RICH = `rich`,
  /** image embed */
  IMAGE = `image`,
  /** video embed */
  VIDEO = `video`,
  /** audio embed rendered with an inline audio player */
  AUDIO = `audio`,
  /** animated gif image embed rendered as a video embed */
  GIF = `gifv`,
  /** article embed */
  ARTICLE = `article`,
  /** link embed */
  LINK = `link`,
  /** poll result embed */
  POLL_RESULT = `poll_result`,
  /** link preview built from Discord components, see [Component Embeds](https://discord.com/developers/docs/link-previews/component-embeds) */
  COMPONENTS = `components`
}

export const embedTypeSchema = v.enum_(EmbedType);
