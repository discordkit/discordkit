import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { achievementIconSchema } from "../achievementIcon.js";
import { applicationAssetSchema } from "../applicationAsset.js";
import { applicationCoverSchema } from "../applicationCover.js";
import { applicationIconSchema } from "../applicationIcon.js";
import { customEmojiSchema } from "../customEmoji.js";
import { guildBannerSchema } from "../guildBanner.js";
import { guildDiscoverySplashSchema } from "../guildDiscoverySplash.js";
import { guildIconSchema } from "../guildIcon.js";
import { guildMemberAvatarSchema } from "../guildMemberAvatar.js";
import { guildMemberBannerSchema } from "../guildMemberBanner.js";
import { guildScheduledEventCoverSchema } from "../guildScheduledEventCover.js";
import { guildSplashSchema } from "../guildSplash.js";
import { guildTagBadgeSchema } from "../guildTagBadge.js";
import { roleIconSchema } from "../roleIcon.js";
import { stickerImageSchema } from "../sticker.js";
import { stickerPackBannerSchema } from "../stickerPackBanner.js";
import { storePageAssetSchema } from "../storePageAsset.js";
import { teamIconSchema } from "../teamIcon.js";
import { userAvatarSchema } from "../userAvatar.js";
import { userBannerSchema } from "../userBanner.js";

// The CDN Endpoints table in Discord's reference lists AVIF for exactly these endpoints (since Dec 2026). Default User Avatar and Avatar Decoration are PNG-only and take no format; Sticker is PNG, Lottie or GIF.
const avifEndpoints = {
  achievementIcon: achievementIconSchema,
  applicationAsset: applicationAssetSchema,
  applicationCover: applicationCoverSchema,
  applicationIcon: applicationIconSchema,
  customEmoji: customEmojiSchema,
  guildBanner: guildBannerSchema,
  guildDiscoverySplash: guildDiscoverySplashSchema,
  guildIcon: guildIconSchema,
  guildMemberAvatar: guildMemberAvatarSchema,
  guildMemberBanner: guildMemberBannerSchema,
  guildScheduledEventCover: guildScheduledEventCoverSchema,
  guildSplash: guildSplashSchema,
  guildTagBadge: guildTagBadgeSchema,
  roleIcon: roleIconSchema,
  stickerPackBanner: stickerPackBannerSchema,
  storePageAsset: storePageAssetSchema,
  teamIcon: teamIconSchema,
  userAvatar: userAvatarSchema,
  userBanner: userBannerSchema
};

describe(`image formats`, () => {
  it.each(Object.entries(avifEndpoints))(
    `%s accepts AVIF, which the CDN serves for it`,
    (_name, schema) => {
      expect(v.safeParse(schema.entries.format, `avif`).success).toBe(true);
    }
  );

  it(`sticker rejects AVIF, which the CDN does not serve for stickers`, () => {
    // Requesting a format the endpoint does not list returns an error from the CDN instead of an image, so the helper must not build that URL.
    expect(v.safeParse(stickerImageSchema.entries.format, `avif`).success).toBe(
      false
    );
  });
});
