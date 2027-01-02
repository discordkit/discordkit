import type { HTMLAttributes, ReactElement } from "react";
import type { StringSelect as StringSelectComponent } from "@discordkit/client/components/types/StringSelect";
import { useFieldTitle } from "./ModalContext.js";
import {
  useOpenSelectAnchor,
  useOpenSelectControls,
  type OpenSelectControls
} from "./OpenSelect.js";
import { PartialEmoji } from "./PartialEmoji.js";
import { activation } from "./PlayContext.js";
import {
  defaultPlaceholder,
  SelectControl,
  type SelectValue
} from "./SelectControl.js";

export interface StringSelectProps {
  select: StringSelectComponent;
}

/** Whether a select lets more than one value be chosen, which changes how its chosen values are drawn: `maxValues` above 1. Discord's default is 1. */
export const isMultiSelect = (select: { maxValues?: number }): boolean =>
  (select.maxValues ?? 1) > 1;

/** What makes a string select's box a select-only combobox while playing: Tab reaches it, a click, Enter, Space or the down arrow opens its list, and it says whether the list is open. A disabled select says so and does nothing. */
const comboboxProps = (
  select: StringSelectComponent,
  controls: OpenSelectControls,
  open: boolean,
  label: string
): HTMLAttributes<HTMLDivElement> => {
  const common = {
    role: `combobox`,
    "aria-label": label,
    "aria-haspopup": `listbox` as const,
    "aria-expanded": open,
    "aria-controls": open ? controls.popoutId : undefined
  };
  if (select.disabled === true) return { ...common, "aria-disabled": true };
  const toggle = activation(() => {
    controls.toggle(select.customId);
  });
  return {
    ...common,
    ...toggle,
    onKeyDown: (event) => {
      if (event.key === `ArrowDown` && !open) {
        event.preventDefault();
        controls.toggle(select.customId);
        return;
      }
      toggle.onKeyDown(event);
    }
  };
};

/**
 * A String Select, closed: its placeholder, or the options marked `default`, one on its own or several as tags, with each option's emoji. When the scene's `openSelect` names it, it carries the anchor its list is drawn against.
 *
 * While a `PlayProvider` is playing, it opens and closes its list, and shows what was chosen from it in place of the options marked `default`.
 */
export const StringSelect = ({ select }: StringSelectProps): ReactElement => {
  const anchorName = useOpenSelectAnchor(select.customId);
  const controls = useOpenSelectControls();
  const title = useFieldTitle();
  const chosen = controls?.chosen(select);
  const values: SelectValue[] = select.options
    .filter((option) =>
      chosen === undefined
        ? option.default === true
        : chosen.includes(option.value)
    )
    .map((option) => ({
      label: option.label,
      ...(option.emoji ? { icon: <PartialEmoji emoji={option.emoji} /> } : {})
    }));
  const multi = isMultiSelect(select);
  return (
    <SelectControl
      select={select}
      values={multi ? values : values.slice(0, 1)}
      valueStyle={multi ? `tags` : `single`}
      placeholder={select.placeholder}
      disabled={select.disabled ?? false}
      anchorName={anchorName}
      triggerProps={
        controls?.interactive === true
          ? comboboxProps(
              select,
              controls,
              anchorName !== undefined,
              title ?? select.placeholder ?? defaultPlaceholder
            )
          : undefined
      }
    />
  );
};
