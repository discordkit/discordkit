import { afterAll } from "vite-plus/test";
import { MockUtils } from "@discordkit/test-utils";
import { discord } from "@discordkit/core/requests/DiscordSession";
import { datauri } from "@discordkit/core/validations/datauri";
import {
  fileUpload,
  type FileUpload
} from "@discordkit/core/validations/fileUpload";
import { snowflake } from "@discordkit/core/validations/snowflake";
import { reactionEmoji } from "@discordkit/core/validations/reactionEmoji";
import { faker } from "@faker-js/faker";
import {
  applicationFlag,
  ApplicationFlags
} from "../application/types/ApplicationFlags.js";
import { channelFlag, ChannelFlags } from "../channel/types/ChannelFlags.js";
import { activityFlag, ActivityFlags } from "../guild/types/ActivityFlags.js";
import {
  guildMemberFlag,
  GuildMemberFlags
} from "../guild/types/GuildMemberFlags.js";
import {
  systemChannelFlag,
  SystemChannelFlags
} from "../guild/types/SystemChannelFlags.js";
import {
  attachmentFlag,
  AttachmentFlags
} from "../messages/types/AttachmentFlags.js";
import { embedFlag, EmbedFlags } from "../messages/types/EmbedFlags.js";
import { messageFlag, MessageFlag } from "../messages/types/MessageFlag.js";
import {
  deferredCallbackMessageFlag,
  DeferredCallbackMessageFlags,
  interactionCallbackMessageFlag,
  InteractionCallbackMessageFlags
} from "../interactions/types/InteractionCallbackData.js";
import {
  contentScanMetadataFlag,
  ContentScanMetadataFlags
} from "../components/types/ContentScanMetadataFlags.js";
import { permissionFlag, Permissions } from "../permissions/Permissions.js";
import { roleFlag, RoleFlags } from "../permissions/RoleFlags.js";
import { userFlag, UserFlags } from "../user/types/UserFlags.js";
import { skuFlag, SKUFlags } from "../sku/types/SKUFlags.js";
import {
  lobbyMemberFlag,
  LobbyMemberFlags
} from "../lobby/types/LobbyMemberFlags.js";

export const mockUtils = new MockUtils(discord, {
  customMocks: [
    [snowflake, (): string => MockUtils.uid.getUniqueID().toString()],
    // A Unicode emoji, the form these endpoints are most often called with
    // and one the schema previously rejected outright.
    [reactionEmoji, (): string => faker.internet.emoji()],
    [datauri, (): string => faker.image.dataUri()],
    [
      fileUpload,
      (): FileUpload => ({
        filename: faker.system.commonFileName(`txt`),
        content: new Blob([faker.lorem.paragraph()], { type: `text/plain` })
      })
    ],
    [applicationFlag, MockUtils.flagMatcher(ApplicationFlags)],
    [channelFlag, MockUtils.flagMatcher(ChannelFlags)],
    [activityFlag, MockUtils.flagMatcher(ActivityFlags)],
    [guildMemberFlag, MockUtils.flagMatcher(GuildMemberFlags)],
    [systemChannelFlag, MockUtils.flagMatcher(SystemChannelFlags)],
    [attachmentFlag, MockUtils.flagMatcher(AttachmentFlags)],
    [messageFlag, MockUtils.flagMatcher(MessageFlag)],
    [
      interactionCallbackMessageFlag,
      MockUtils.flagMatcher(InteractionCallbackMessageFlags)
    ],
    [
      deferredCallbackMessageFlag,
      MockUtils.flagMatcher(DeferredCallbackMessageFlags)
    ],
    [permissionFlag, MockUtils.flagMatcher(Permissions)],
    [roleFlag, MockUtils.flagMatcher(RoleFlags)],
    [userFlag, MockUtils.flagMatcher(UserFlags)],
    [skuFlag, MockUtils.flagMatcher(SKUFlags)],
    [lobbyMemberFlag, MockUtils.flagMatcher(LobbyMemberFlags)],
    [embedFlag, MockUtils.flagMatcher(EmbedFlags)],
    [contentScanMetadataFlag, MockUtils.flagMatcher(ContentScanMetadataFlags)]
  ]
});

afterAll(() => {
  mockUtils.reset();
});
