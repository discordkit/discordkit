import * as v from "valibot";
import { getAsset } from "@discordkit/core/requests/getAsset";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { snowflake } from "@discordkit/core/validations/snowflake";
import { imageSizes } from "./types/ImageSizes.js";

export const guildMemberAvatarSchema = v.object({
  guild: snowflake,
  user: snowflake,
  avatar: boundedString(),
  format: v.exactOptional(v.picklist([`png`, `jpg`, `webp`, `avif`, `gif`])),
  params: v.exactOptional(
    v.object({
      size: imageSizes
    })
  )
});

export const guildMemberAvatar = ({
  guild,
  user,
  avatar,
  format,
  params
}: v.InferOutput<typeof guildMemberAvatarSchema>): string =>
  getAsset(
    `/guilds/${guild}/users/${user}/avatars/${avatar}.${format ?? `png`}`,
    params
  );
