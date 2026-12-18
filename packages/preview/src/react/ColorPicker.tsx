import { useMemo, type ReactElement } from "react";
import type { ColorPicker as ColorPickerComponent } from "@discordkit/client/components/types/ColorPicker";
import { colorToHex } from "../format/color.js";
import { isColor } from "../modal.js";
import { ChevronDownIcon, ClearIcon } from "./icons.js";
import styles from "./ColorPicker.module.css";

export interface ColorPickerProps {
  picker: ColorPickerComponent;
  /** The colour the scene says was chosen, already checked to be an RGB integer. Without one, the picker shows its `default`. */
  color: number | undefined;
}

/**
 * A Color Picker, closed: a field holding a swatch of the chosen colour and its hex code, and the chevron that opens the picker. An optional picker holding a colour also shows the button that clears it. With no colour, the swatch is drawn empty, a ring with a line through it, and no text. The open picker is not drawn.
 */
export const ColorPicker = ({
  picker,
  color
}: ColorPickerProps): ReactElement => {
  const chosen = color ?? picker.default;
  const hex = isColor(chosen) ? colorToHex(chosen) : undefined;
  // React's style type has no entries for custom properties; this is the one the swatch paints.
  const swatch = useMemo(
    (): Record<string, string> | undefined =>
      hex === undefined ? undefined : { "--__swatch-color": hex },
    [hex]
  );
  return (
    <div className={styles.trigger}>
      <span
        className={
          hex === undefined
            ? `${styles.swatch} ${styles.emptySwatch}`
            : styles.swatch
        }
        style={swatch}
      />
      <span className={styles.value}>{hex?.toUpperCase()}</span>
      <span className={styles.icons}>
        {hex !== undefined && picker.required === false ? (
          <ClearIcon className={styles.clear} />
        ) : null}
        <ChevronDownIcon className={styles.chevron} />
      </span>
    </div>
  );
};
