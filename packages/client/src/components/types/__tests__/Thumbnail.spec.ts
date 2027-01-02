import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { ComponentType } from "../ComponentType.js";
import { thumbnailSchema } from "../Thumbnail.js";
import { ThumbnailSize } from "../ThumbnailSize.js";

const thumbnail = (size: unknown) => ({
  type: ComponentType.Thumbnail,
  media: { url: `https://websitewithopensourceimages/gamepreview.webp` },
  size
});

describe(`thumbnailSchema size`, () => {
  it.each(
    Object.values(ThumbnailSize).filter((value) => typeof value === `number`)
  )(`keeps size %i`, (size) => {
    // An object schema drops keys it does not know, so without `size` in the schema a Large or Small thumbnail would be sent as the default size.
    expect(v.safeParse(thumbnailSchema, thumbnail(size)).output).toMatchObject({
      size
    });
  });

  it(`rejects a size Discord does not define`, () => {
    expect(v.safeParse(thumbnailSchema, thumbnail(5)).success).toBe(false);
  });
});
