import {
  useCallback,
  useId,
  useMemo,
  useState,
  type ReactElement
} from "react";
import type { StringSelect } from "@discordkit/client/components/types/StringSelect";
import { isComponentsV2 } from "../components.js";
import { resolveAuthor } from "../format/resolve.js";
import { formatHeaderTime } from "../format/timestamp.js";
import { parseMarkdown } from "../markdown/parse.js";
import type { SceneMessage } from "../scene.js";
import { AppTag } from "./AppTag.js";
import { ClassicComponents } from "./ClassicComponents.js";
import { DefaultAvatar } from "./DefaultAvatar.js";
import { Embed } from "./Embed.js";
import { EyeIcon } from "./icons.js";
import { Image } from "./Image.js";
import { useInspect } from "./Inspect.js";
import { Markup } from "./Markup.js";
import { MessageComponents } from "./MessageComponents.js";
import { MenuPopout } from "./MenuPopout.js";
import {
  defaultValues,
  nextChosen,
  OpenSelectContext,
  OpenSelectControlsContext,
  openSelectAnchor,
  openSelectTarget,
  playedOpenTarget,
  type OpenKey,
  type OpenSelect,
  type OpenSelectControls,
  type OpenTarget
} from "./OpenSelect.js";
import { sameStrings, usePlay, usePlayed } from "./PlayContext.js";
import { useSceneSettings } from "./SceneContext.js";
import { SelectPopout } from "./SelectPopout.js";
import styles from "./Message.module.css";

export interface MessageProps {
  message: SceneMessage;
  /** When the message was sent, in milliseconds since the epoch. */
  sentAt: number;
  /** The first message of a group: drawn with the avatar and the header. A message that continues the group above it is drawn as its body alone. */
  groupStart: boolean;
  /** Its place in the scene, for error messages. */
  index: number;
}

// Shared with lint, which has to decide the same thing without React.
export { isComponentsV2 };

/** The line under an ephemeral reply. */
const EphemeralNotice = (): ReactElement => (
  <div className={styles.ephemeralNotice}>
    <EyeIcon className={styles.ephemeralIcon} />
    {`Only you can see this • `}
    <a className={styles.dismiss} href="#dismiss">
      Dismiss message
    </a>
  </div>
);

const EditedMark = (): ReactElement => (
  <span className={`${styles.timestamp} ${styles.timestampInline}`}>
    <span className={styles.edited}>(edited)</span>
  </span>
);

/** A Components V2 message's body. It has no content line, so the edited mark gets one of its own, under the components and at their leading edge, where the desktop client draws it (spec §7b). */
const ComponentsBody = ({
  message,
  index
}: {
  message: SceneMessage;
  index: number;
}): ReactElement => {
  const { content, embeds = [], components = [] } = message.payload;
  if ((content ?? ``) !== `` || embeds.length > 0) {
    throw new Error(
      `@discordkit/preview cannot draw message ${String(index + 1)}: it is a Components V2 message (it has the IS_COMPONENTS_V2 flag or a layout component) but also has ${(content ?? ``) === `` ? `embeds` : `content`}. Discord refuses to send a V2 message with \`content\` or \`embeds\`, so no real message looks like this. Move the text into a Text Display, or drop the flag and the layout components to send a classic message.`
    );
  }
  return (
    <>
      <div className={styles.accessories}>
        <MessageComponents components={components} />
      </div>
      {message.edited ? (
        <div className={`${styles.content} ${styles.editedLine}`}>
          <EditedMark />
        </div>
      ) : null}
    </>
  );
};

/** A classic message's body: its content with the edited mark at the end of it, then its embeds and its rows of buttons. */
const ClassicBody = ({ message }: { message: SceneMessage }): ReactElement => {
  const { content = ``, embeds = [], components = [] } = message.payload;
  const hasContent = content !== `` || message.edited === true;
  return (
    <>
      {hasContent ? (
        <div className={styles.content}>
          <Markup nodes={parseMarkdown(content, `message`)} />
          {message.edited ? <EditedMark /> : null}
        </div>
      ) : null}
      {embeds.length > 0 || components.length > 0 ? (
        <div className={styles.accessories}>
          {embeds.map((embed, position) => (
            // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity; embeds have no key of their own.
            <Embed key={position} embed={embed} index={position} />
          ))}
          {components.length > 0 ? (
            <ClassicComponents components={components} />
          ) : null}
        </div>
      ) : null}
    </>
  );
};

/** What each string select in a message has had chosen while playing, by `customId`, with the options its payload marked `default` then. */
type PlayedChoices = Readonly<
  Record<string, { seed: readonly string[]; value: readonly string[] }>
>;

/** What a string select has had chosen while playing, while the options its payload marks `default` are unchanged, and only the options it still has; undefined when nothing was played or the scene has changed its defaults since. */
const playedChoice = (
  all: PlayedChoices,
  select: StringSelect
): string[] | undefined => {
  const played = Object.hasOwn(all, select.customId)
    ? all[select.customId]
    : undefined;
  if (
    played === undefined ||
    !sameStrings(played.seed, defaultValues(select))
  ) {
    return undefined;
  }
  return played.value.filter((value) =>
    select.options.some((option) => option.value === value)
  );
};

/**
 * One message as a channel shows it at Discord's default ("cozy") density: the author's avatar in the gutter, a header with their name, the app tag and the time, then the message's body, which is either its Components V2 components or its classic content, embeds and buttons.
 */
export const Message = ({
  message,
  sentAt,
  groupStart,
  index
}: MessageProps): ReactElement => {
  const { context, clock } = useSceneSettings();
  const author = resolveAuthor(message.author, context);
  const inspect = useInspect(message);
  const play = usePlay();
  const popoutId = useId();
  const [openKey, setOpenKey, openPlayed] = usePlayed<OpenKey | null>(
    message.openSelect ?? null
  );
  const { components } = message.payload;
  const openSelect = useMemo(() => {
    const seeded = (): {
      target: OpenTarget;
      context: OpenSelect;
    } | null => {
      if (message.openSelect === undefined) return null;
      const target = openSelectTarget(components, message.openSelect, index);
      if (target instanceof Error) throw target;
      return {
        target,
        context: {
          target: message.openSelect,
          anchorName: openSelectAnchor(index)
        }
      };
    };
    // The scene's own `openSelect` is checked even while something else is played open, so a scene that cannot be drawn says so in every frame.
    const scene = seeded();
    if (!openPlayed) return scene;
    if (openKey === null) return null;
    // What was opened while playing, unless the scene has since lost it; then the scene's own.
    const target = playedOpenTarget(components, openKey, index);
    return target === undefined
      ? scene
      : {
          target,
          context: { target: openKey, anchorName: openSelectAnchor(index) }
        };
  }, [message.openSelect, components, index, openKey, openPlayed]);
  const [chosen, setChosen] = useState<PlayedChoices>({});
  const chosenFor = useCallback(
    (select: StringSelect): string[] | undefined =>
      playedChoice(chosen, select),
    [chosen]
  );
  const openTarget = openSelect?.context.target ?? null;
  const controls = useMemo((): OpenSelectControls | null => {
    if (play === null) return null;
    const { playing } = play;
    return {
      interactive: playing,
      popoutId,
      playedOpen: openPlayed && openTarget !== null,
      toggle: (key) => {
        if (playing) setOpenKey(openTarget === key ? null : key);
      },
      close: () => {
        if (playing) setOpenKey(null);
      },
      chosen: chosenFor,
      choose: (select, value) => {
        if (!playing) return;
        setChosen((all) => {
          const seed = defaultValues(select);
          const current = playedChoice(all, select) ?? seed;
          return {
            ...all,
            [select.customId]: {
              seed,
              value: nextChosen(select, current, value)
            }
          };
        });
      }
    };
  }, [play, popoutId, openPlayed, openTarget, setOpenKey, chosenFor]);
  const className = [
    styles.message,
    groupStart ? styles.groupStart : ``,
    message.ephemeral ? styles.ephemeral : ``
  ]
    .filter(Boolean)
    .join(` `);
  return (
    <div className={className} {...inspect}>
      {groupStart ? (
        <>
          {author.avatar === undefined ? (
            <DefaultAvatar avatar={author.fallback} className={styles.avatar} />
          ) : (
            <Image reference={author.avatar} alt="" className={styles.avatar} />
          )}
          <h3 className={styles.header}>
            <span className={styles.headerText}>
              <span className={styles.username}>{author.name}</span>
              {author.bot ? (
                <AppTag verified={author.verified ?? false} />
              ) : null}
            </span>
            <span className={`${styles.timestamp} ${styles.timestampInline}`}>
              <time dateTime={new Date(sentAt).toISOString()}>
                {formatHeaderTime(sentAt, clock)}
              </time>
            </span>
          </h3>
        </>
      ) : null}
      <OpenSelectControlsContext value={controls}>
        <OpenSelectContext value={openSelect?.context ?? null}>
          {isComponentsV2(message.payload) ? (
            <ComponentsBody message={message} index={index} />
          ) : (
            <ClassicBody message={message} />
          )}
        </OpenSelectContext>
        {message.ephemeral ? <EphemeralNotice /> : null}
        {openSelect === null ? null : `select` in openSelect.target ? (
          <SelectPopout
            // A new list for each select opened, so focus moves into it.
            key={`select:${openSelect.target.select.customId}`}
            select={openSelect.target.select}
            anchorName={openSelect.context.anchorName}
          />
        ) : (
          <MenuPopout
            key={`menu:${String(openSelect.target.menu.id)}`}
            menu={openSelect.target.menu}
            anchorName={openSelect.context.anchorName}
          />
        )}
      </OpenSelectControlsContext>
    </div>
  );
};
