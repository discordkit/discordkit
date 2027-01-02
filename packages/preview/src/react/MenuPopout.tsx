import {
  Fragment,
  useCallback,
  useMemo,
  useRef,
  type ReactElement
} from "react";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { MenuActionItem } from "@discordkit/client/components/types/MenuActionItem";
import { MenuActionItemStyle } from "@discordkit/client/components/types/MenuActionItemStyle";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import type { OverflowMenuGroup } from "@discordkit/client/components/types/OverflowMenuGroup";
import { ArrowUpRightIcon } from "./icons.js";
import { useInspect } from "./Inspect.js";
import { usePopoutPlay } from "./OpenSelect.js";
import { PartialEmoji } from "./PartialEmoji.js";
import { activation } from "./PlayContext.js";
import { overlayAttribute } from "./SelectPopout.js";
import { unsupportedComponent } from "./unsupportedComponent.js";
import styles from "./MenuPopout.module.css";

const overlay = { [overlayAttribute]: `` };

const itemColors: Record<MenuActionItemStyle, string> = {
  [MenuActionItemStyle.Default]: styles.colorDefault,
  [MenuActionItemStyle.Danger]: styles.colorDanger,
  [MenuActionItemStyle.Link]: styles.colorDefault
};

/** One Menu Action Item: its emoji, its label and description, and the arrow a link item carries. Its colour follows its style; a disabled item is faded. */
const MenuItem = ({
  item,
  choose
}: {
  item: MenuActionItem;
  /** While playing: what choosing the item does. */
  choose: (() => void) | undefined;
}): ReactElement => {
  const style = item.style ?? MenuActionItemStyle.Default;
  const disabled = item.disabled === true;
  const classes = [
    styles.item,
    itemColors[style],
    disabled ? styles.disabled : ``
  ]
    .filter(Boolean)
    .join(` `);
  return (
    <div
      className={classes}
      {...(choose === undefined
        ? {}
        : {
            role: `menuitem`,
            "aria-disabled": disabled ? true : undefined,
            // Choosing a disabled action does nothing, as in Discord; a link action does not navigate either.
            ...activation(() => {
              if (!disabled) choose();
            }),
            // The arrow keys move between items; Tab does not stop on each.
            tabIndex: -1
          })}
      {...useInspect(item)}
    >
      <div className={styles.labelContainer}>
        {item.emoji ? (
          <span className={styles.emoji}>
            <PartialEmoji emoji={item.emoji} />
          </span>
        ) : null}
        <div className={styles.label}>
          {item.label}
          {item.description === undefined || item.description === `` ? null : (
            <div className={styles.subtext}>{item.description}</div>
          )}
        </div>
        {style === MenuActionItemStyle.Link ? (
          <span className={styles.iconContainer}>
            <ArrowUpRightIcon className={styles.icon} />
          </span>
        ) : null}
      </div>
    </div>
  );
};

/** One group of items, under its label when it has one. */
const MenuGroup = ({
  group,
  choose
}: {
  group: OverflowMenuGroup;
  choose: (() => void) | undefined;
}): ReactElement => (
  <div
    {...(choose === undefined
      ? {}
      : {
          role: `group`,
          "aria-label": group.label === `` ? undefined : group.label
        })}
    {...useInspect(group)}
  >
    {group.label === undefined || group.label === `` ? null : (
      <div className={styles.groupLabel}>{group.label}</div>
    )}
    {group.components.map((item, index) => {
      // The client's types allow only Menu Action Items here; an untyped payload can hold anything.
      const kind: unknown = item.type;
      if (kind !== ComponentType.MenuActionItem) {
        throw unsupportedComponent(Number(kind), `an Overflow Menu's group`);
      }
      // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity; items need not have an id.
      return <MenuItem key={index} item={item} choose={choose} />;
    })}
  </div>
);

export interface MenuPopoutProps {
  menu: OverflowMenu;
  /** The anchor name its closed button carries. */
  anchorName: string;
}

/**
 * An Overflow Menu, open, as the client shows it after its button is clicked: its groups of Menu Action Items, each group under its label and a line between groups, in a menu 8px below the button and lined up with its leading edge, as wide as its widest line.
 *
 * Positioned with CSS anchor positioning against the closed button, from outside the card the button sits in, as a select's list is (`SelectPopout`), so it overlays whatever is below.
 */
export const MenuPopout = ({
  menu,
  anchorName
}: MenuPopoutProps): ReactElement => {
  // React's style type has no entry for `position-anchor` yet.
  const style = useMemo(
    (): Record<string, string> => ({ positionAnchor: anchorName }),
    [anchorName]
  );
  const ref = useRef<HTMLDivElement>(null);
  const popout = usePopoutPlay(ref);
  const { close } = popout;
  // Choosing an action, any but a disabled one, closes the menu; nothing else happens, so a link action does not navigate.
  const choose = useCallback((): void => {
    close(true);
  }, [close]);
  return (
    <div
      ref={ref}
      className={styles.menu}
      style={style}
      {...overlay}
      {...(popout.interactive ? { role: `menu` } : {})}
      {...popout.props}
    >
      <div className={styles.scroller}>
        {menu.groups.map((group, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity; groups have no id.
          <Fragment key={index}>
            {index === 0 ? null : <div className={styles.separator} />}
            <MenuGroup
              group={group}
              choose={popout.interactive ? choose : undefined}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
};
