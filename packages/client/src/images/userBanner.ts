import * as v from "valibot";
import { getAsset } from "@discordkit/core/requests/getAsset";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { snowflake } from "@discordkit/core/validations/snowflake";
import { imageSizes } from "./types/ImageSizes.js";

export const userBannerSchema = v.object({
  user: snowflake,
  banner: boundedString(),
  format: v.exactOptional(v.picklist([`png`, `jpg`, `webp`, `avif`, `gif`])),
  params: v.exactOptional(
    v.object({
      size: imageSizes
    })
  )
});

export const userBanner = ({
  user,
  banner,
  format,
  params
}: v.InferOutput<typeof userBannerSchema>): string =>
  getAsset(`/banners/${user}/${banner}.${format ?? `png`}`, params);
