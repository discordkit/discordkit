import * as v from "valibot";
import { asDigits } from "@discordkit/core/validations/asDigits";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { boundedString } from "@discordkit/core/validations/boundedString";
import {
  partialSchema,
  schema,
  variantSchema
} from "@discordkit/core/validations/schema";
import { snowflake } from "@discordkit/core/validations/snowflake";
import { memberSchema } from "../../guild/types/Member.js";
import type { Locales } from "../../application/types/Locales.js";
import { localesSchema } from "../../application/types/Locales.js";
import { channelSchema } from "../../channel/types/Channel.js";
import { messageSchema } from "../../messages/types/Message.js";
import type { User } from "../../user/types/User.js";
import { userSchema } from "../../user/types/User.js";
import { InteractionType } from "./InteractionType.js";
import {
  type ApplicationCommandDataSchema,
  applicationCommandDataSchema
} from "./ApplicationCommandData.js";
import {
  type MessageComponentData,
  messageComponentData
} from "./MessageComponentData.js";
import { type ModalSubmitData, modalSubmitData } from "./ModalSubmitData.js";
import { guildSchema } from "../../guild/types/Guild.js";
import { permissionFlag } from "../../permissions/Permissions.js";
import { entitlementSchema } from "../../entitlements/types/Entitlement.js";
import { authorizingIntegrationOwnersSchema } from "../../application/types/ApplicationIntegrationTypes.js";
import { interactionContextSchema } from "./InteractionContextType.js";

const _commonInteractionSchema = v.object({
  /** ID of the interaction */
  id: snowflake,
  /** ID of the application this interaction is for */
  applicationId: snowflake,
  /** Guild that the interaction was sent from */
  guild: v.exactOptional(partialSchema(guildSchema)),
  /** Guild that the interaction was sent from */
  guildId: v.exactOptional(snowflake),
  /** Channel that the interaction was sent from */
  channel: v.exactOptional(channelSchema),
  /** Channel that the interaction was sent from */
  channelId: v.exactOptional(snowflake),
  /** {@link Member | Guild member} data for the invoking user, including permissions */
  member: v.exactOptional(memberSchema),
  /** User object for the invoking user, if invoked in a DM */
  user: v.exactOptional(v.lazy<v.GenericSchema<User>>(() => userSchema)),
  /** Continuation token for responding to the interaction */
  token: boundedString(),
  /** Read-only property, always 1 */
  version: v.literal(1),
  /** For components, the message they were attached to */
  message: v.exactOptional(v.lazy<v.GenericSchema>(() => messageSchema)),
  /** Bitwise set of permissions the app or bot has within the channel the interaction was sent from */
  appPermissions: asDigits(permissionFlag),
  /** Selected language of the invoking user */
  locale: v.exactOptional<v.GenericSchema<Locales>>(localesSchema),
  /** Guild's preferred locale, if invoked in a guild */
  guildLocale: v.exactOptional<v.GenericSchema<Locales>>(localesSchema),
  /** For monetized apps, any entitlements for the invoking user, representing access to premium SKUs */
  entitlements: v.array(entitlementSchema),
  /**
   * Mapping of installation contexts that the interaction was authorized for to related user or guild IDs. See Authorizing Integration Owners Object for details
   */
  authorizingIntegrationOwners: authorizingIntegrationOwnersSchema,
  /** Context where the interaction was triggered from */
  context: v.exactOptional(interactionContextSchema),
  /** Attachment size limit in bytes */
  attachmentSizeLimit: boundedInteger()
});

type CommonInteractionFields = v.InferOutput<typeof _commonInteractionSchema>;

const _pingInteractionVariantSchema = v.object({
  /** Type of interaction */
  type: v.literal(InteractionType.PING),
  /** A ping carries no data. Declared so that `data` can be read from any interaction before narrowing on `type`. */
  data: v.exactOptional(v.never())
});

export interface PingInteraction
  extends
    CommonInteractionFields,
    v.InferOutput<typeof _pingInteractionVariantSchema> {}

const _applicationCommandInteractionVariantSchema = v.object({
  /** Type of interaction */
  type: v.picklist([
    InteractionType.APPLICATION_COMMAND,
    InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE
  ]),
  /** Interaction data payload */
  data: v.exactOptional(
    applicationCommandDataSchema as v.GenericSchema<ApplicationCommandDataSchema>
  )
});

export interface ApplicationCommandInteraction
  extends
    CommonInteractionFields,
    v.InferOutput<typeof _applicationCommandInteractionVariantSchema> {}

const _messageComponentInteractionVariantSchema = v.object({
  /** Type of interaction */
  type: v.literal(InteractionType.MESSAGE_COMPONENT),
  /** Interaction data payload */
  data: v.exactOptional(
    messageComponentData as v.GenericSchema<MessageComponentData>
  )
});

export interface MessageComponentInteraction
  extends
    CommonInteractionFields,
    v.InferOutput<typeof _messageComponentInteractionVariantSchema> {}

const _modalSubmitInteractionVariantSchema = v.object({
  /** Type of interaction */
  type: v.literal(InteractionType.MODAL_SUBMIT),
  /** Interaction data payload */
  data: v.exactOptional(modalSubmitData as v.GenericSchema<ModalSubmitData>)
});

export interface ModalSubmitInteraction
  extends
    CommonInteractionFields,
    v.InferOutput<typeof _modalSubmitInteractionVariantSchema> {}

/** An interaction, discriminated by `type`: the structure of `data` depends on it. Narrow on `type` before reading `data`. */
export type Interaction =
  | PingInteraction
  | ApplicationCommandInteraction
  | MessageComponentInteraction
  | ModalSubmitInteraction;

/**
 * ### [Interaction](https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-object)
 */
export const interactionSchema = schema<Interaction>(
  v.intersect([
    _commonInteractionSchema,
    variantSchema<Interaction>(`type`, [
      _pingInteractionVariantSchema,
      _applicationCommandInteractionVariantSchema,
      _messageComponentInteractionVariantSchema,
      _modalSubmitInteractionVariantSchema
    ])
  ])
);
