import * as v from "valibot";
import { getAsset } from "@discordkit/core/requests/getAsset";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { snowflake } from "@discordkit/core/validations/snowflake";
import { imageSizes } from "./types/ImageSizes.js";

export const guildMemberBannerSchema = v.object({
  guild: snowflake,
  user: snowflake,
  banner: boundedString(),
  format: v.exactOptional(v.picklist([`png`, `jpg`, `webp`, `avif`, `gif`])),
  params: v.exactOptional(
    v.object({
      size: imageSizes
    })
  )
});

export const guildMemberBanner = ({
  guild,
  user,
  banner,
  format,
  params
}: v.InferOutput<typeof guildMemberBannerSchema>): string =>
  getAsset(
    `/guilds/${guild}/users/${user}/banners/${banner}.${format ?? `png`}`,
    params
  );
