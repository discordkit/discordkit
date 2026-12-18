import type { ReactElement } from "react";
import type { CheckboxGroup as CheckboxGroupComponent } from "@discordkit/client/components/types/CheckboxGroup";
import { CheckboxMark } from "./CheckboxMark.js";
import { useInspect } from "./Inspect.js";
import { useFieldTitle, useModalState } from "./ModalContext.js";
import { activation } from "./PlayContext.js";
import styles from "./CheckboxGroup.module.css";

export interface CheckboxGroupProps {
  group: CheckboxGroupComponent;
  /** The ticked options' values, from the scene's `values`; without it, the options marked `default`. */
  ticked: readonly string[] | undefined;
}

/** A Checkbox Group: one row per option, its box, its label and its description under the label. While a `PlayProvider` is playing, a click, Space or Enter on a row ticks or unticks it, up to the group's `maxValues`. */
export const CheckboxGroup = ({
  group,
  ticked
}: CheckboxGroupProps): ReactElement => {
  const { play } = useModalState();
  const title = useFieldTitle();
  const current =
    ticked ??
    group.options
      .filter((option) => option.default === true)
      .map((option) => option.value);
  const interactive = play?.interactive === true;
  return (
    <div
      className={styles.group}
      {...(interactive ? { role: `group`, "aria-label": title } : {})}
      {...useInspect(group)}
    >
      {group.options.map((option) => {
        const on = current.includes(option.value);
        return (
          <div
            key={option.value}
            className={styles.option}
            {...(interactive
              ? {
                  role: `checkbox`,
                  "aria-checked": on,
                  ...activation(() => {
                    // Ticking past `maxValues` does nothing.
                    if (
                      !on &&
                      group.maxValues !== undefined &&
                      current.length >= group.maxValues
                    ) {
                      return;
                    }
                    play.set(
                      group.customId,
                      on
                        ? current.filter((value) => value !== option.value)
                        : [...current, option.value]
                    );
                  })
                }
              : {})}
          >
            <CheckboxMark ticked={on} />
            <div className={styles.text}>
              <div className={styles.label}>{option.label}</div>
              {option.description === undefined ? null : (
                <div className={styles.description}>{option.description}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
