import * as v from "valibot";

/**
 * ### [Thumbnail Size](https://discord.com/developers/docs/components/reference#thumbnail-thumbnail-sizes)
 *
 * Thumbnails are square. Responsive sizes switch to a smaller size when the message has less room to display.
 */
export enum ThumbnailSize {
  /** Large, shrinking when the message has less room (the default) */
  LargeResponsive = 0,
  /** Large */
  Large = 1,
  /** Medium, shrinking when the message has less room */
  MediumResponsive = 2,
  /** Medium */
  Medium = 3,
  /** Small */
  Small = 4
}

export const thumbnailSizeSchema = v.enum_(ThumbnailSize);
