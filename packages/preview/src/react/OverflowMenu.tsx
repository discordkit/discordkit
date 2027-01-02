import { useMemo, type ReactElement } from "react";
import type { OverflowMenu as OverflowMenuComponent } from "@discordkit/client/components/types/OverflowMenu";
import { MoreIcon } from "./icons.js";
import { useInspect } from "./Inspect.js";
import {
  openKeyOf,
  useOpenSelectAnchor,
  useOpenSelectControls
} from "./OpenSelect.js";
import buttonStyles from "./ButtonBase.module.css";
import secondaryStyles from "./SecondaryButton.module.css";
import styles from "./OverflowMenu.module.css";

export interface OverflowMenuProps {
  menu: OverflowMenuComponent;
}

/**
 * An Overflow Menu, closed: a square secondary button holding three dots, in an action row beside buttons or as a section's accessory. When the scene's `openSelect` names it by its `id`, it carries the anchor its menu is drawn against (`MenuPopout`).
 */
export const OverflowMenu = ({ menu }: OverflowMenuProps): ReactElement => {
  const inspect = useInspect(menu);
  const key = openKeyOf(menu);
  const anchorName = useOpenSelectAnchor(key);
  const controls = useOpenSelectControls();
  // React's style type has no entry for `anchor-name` yet.
  const style = useMemo(
    (): Record<string, string> | undefined =>
      anchorName === undefined ? undefined : { anchorName },
    [anchorName]
  );
  return (
    <button
      type="button"
      className={`${buttonStyles.button} ${secondaryStyles.secondary} ${styles.overflowMenu}`}
      // The client's accessible name for the button is not known; this one says what it does.
      aria-label="More actions"
      style={style}
      {...(controls?.interactive === true
        ? {
            "aria-haspopup": `menu` as const,
            "aria-expanded": anchorName !== undefined,
            "aria-controls":
              anchorName === undefined ? undefined : controls.popoutId,
            onClick: () => {
              controls.toggle(key);
            }
          }
        : {})}
      {...inspect}
    >
      <MoreIcon className={styles.icon} />
    </button>
  );
};
