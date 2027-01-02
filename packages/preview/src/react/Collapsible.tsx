import type { ReactElement } from "react";
import type { Collapsible as CollapsibleComponent } from "@discordkit/client/components/types/Collapsible";
import type { CollapsibleItem as CollapsibleItemData } from "@discordkit/client/components/types/CollapsibleItem";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { ActionRow } from "./ActionRow.js";
import { FileAttachment } from "./FileAttachment.js";
import { ChevronIcon } from "./icons.js";
import { useInspect } from "./Inspect.js";
import { MediaGallery } from "./MediaGallery.js";
import { holdsOpenTarget, useOpenSelect } from "./OpenSelect.js";
import { activation, usePlaying, usePlayed } from "./PlayContext.js";
import { useSceneSettings } from "./SceneContext.js";
import { Section } from "./Section.js";
import { Separator } from "./Separator.js";
import { TextDisplay } from "./TextDisplay.js";
import { unsupportedComponent } from "./unsupportedComponent.js";
import styles from "./Collapsible.module.css";

export interface CollapsibleProps {
  component: CollapsibleComponent;
  /** Whether it sits in a container, which draws it without a box of its own. */
  inContainer: boolean;
}

type Child = CollapsibleItemData[`components`][number];

/** One child of a collapsible item, drawn by its own component. */
const renderChild = (child: Child, key: number): ReactElement => {
  switch (child.type) {
    case ComponentType.TextDisplay: {
      return <TextDisplay key={key} component={child} />;
    }
    case ComponentType.Separator: {
      return <Separator key={key} component={child} />;
    }
    case ComponentType.MediaGallery: {
      return <MediaGallery key={key} component={child} />;
    }
    case ComponentType.ActionRow: {
      return <ActionRow key={key} component={child} />;
    }
    case ComponentType.Section: {
      return <Section key={key} component={child} />;
    }
    case ComponentType.File: {
      return <FileAttachment key={key} component={child} />;
    }
    default: {
      throw unsupportedComponent(
        (child satisfies never as { type: number }).type,
        `a Collapsible's item`
      );
    }
  }
};

/** One item: its label and description beside a chevron, and, when it is drawn expanded, its components under them. */
const CollapsibleItem = ({
  item
}: {
  item: CollapsibleItemData;
}): ReactElement => {
  const { expandCollapsibles } = useSceneSettings();
  const open = useOpenSelect();
  // Opened or closed while playing; otherwise as the scene draws it.
  const [toggled, toggle] = usePlayed(
    item.expanded === true || expandCollapsibles
  );
  // An item holding the select or menu the scene draws open is drawn expanded, since the client could show that list only with the item open.
  const expanded =
    toggled || (open !== null && holdsOpenTarget(item.components, open.target));
  const playing = usePlaying();
  return (
    <div className={styles.collapsibleItem} {...useInspect(item)}>
      <div
        className={styles.trigger}
        {...(playing
          ? {
              role: `button`,
              "aria-expanded": expanded,
              ...activation(() => {
                toggle(!expanded);
              })
            }
          : {})}
      >
        <div className={styles.triggerText}>
          <div className={styles.label}>{item.label}</div>
          {item.description === undefined || item.description === `` ? null : (
            <div className={styles.description}>{item.description}</div>
          )}
        </div>
        <ChevronIcon
          className={
            expanded
              ? styles.chevron
              : `${styles.chevron} ${styles.chevronCollapsed}`
          }
        />
      </div>
      {expanded ? (
        <div className={styles.panelContent}>
          {item.components.map((child, index) => renderChild(child, index))}
        </div>
      ) : null}
    </div>
  );
};

/**
 * A Collapsible: one to ten items, each a label (and an optional description) that shows or hides its components, stacked with a line between them. At a message's top level it is a bordered box like a container's; in a container it has no box, and a line under it when something follows.
 *
 * Drawn as a posted message first shows it: each item open or closed by its `expanded`, or every item open when the scene sets `expandCollapsibles`. Clicking does nothing, as the preview is a picture of one moment, unless a `PlayProvider` is playing it: then each item's label opens and closes it.
 */
export const Collapsible = ({
  component,
  inContainer
}: CollapsibleProps): ReactElement => (
  <div
    className={`${styles.collapsibleGroup} ${inContainer ? styles.inContainer : styles.standalone}`}
    {...useInspect(component)}
  >
    {component.items.map((item, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity; items have no id.
      <CollapsibleItem key={index} item={item} />
    ))}
  </div>
);
