import type { KeyboardEvent, ReactElement } from "react";
import type { RadioGroup as RadioGroupComponent } from "@discordkit/client/components/types/RadioGroup";
import { useInspect } from "./Inspect.js";
import { useFieldTitle, useModalState } from "./ModalContext.js";
import styles from "./RadioGroup.module.css";

export interface RadioGroupProps {
  group: RadioGroupComponent;
  /** The chosen option's value, from the scene's `values`; without it, the first option marked `default`. */
  chosen: string | undefined;
}

/** The keys that move the choice to the next or the previous option, as in a browser's radio group. */
const steps: Partial<Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1
};

/**
 * A Radio Group: one row per option, its ring (filled, with a dot, when chosen), its label and its description under the label.
 *
 * While a `PlayProvider` is playing, it is a radio group as a browser's is: a click, Space or Enter chooses an option; Tab stops once, on the chosen option (or the first); the arrow keys move the choice.
 */
export const RadioGroup = ({
  group,
  chosen
}: RadioGroupProps): ReactElement => {
  const { play } = useModalState();
  const title = useFieldTitle();
  const selected =
    chosen ?? group.options.find((option) => option.default === true)?.value;
  const interactive = play?.interactive === true;
  const choose = (value: string): void => {
    play?.set(group.customId, value);
  };
  const focusable = group.options.some((option) => option.value === selected)
    ? selected
    : group.options[0]?.value;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const at = group.options.findIndex((option) => option.value === focusable);
    const next =
      group.options[(at + step + group.options.length) % group.options.length];
    choose(next.value);
    const row =
      event.currentTarget.querySelectorAll(`[role="radio"]`)[
        group.options.indexOf(next)
      ];
    if (row instanceof HTMLElement) row.focus();
  };
  return (
    <div
      className={styles.group}
      {...(interactive
        ? { role: `radiogroup`, "aria-label": title, onKeyDown }
        : {})}
      {...useInspect(group)}
    >
      {group.options.map((option) => {
        const on = option.value === selected;
        return (
          <div
            key={option.value}
            className={styles.option}
            {...(interactive
              ? {
                  role: `radio`,
                  "aria-checked": on,
                  tabIndex: option.value === focusable ? 0 : -1,
                  onClick: () => {
                    choose(option.value);
                  },
                  onKeyDown: (event: KeyboardEvent) => {
                    if (event.key === ` ` || event.key === `Enter`) {
                      event.preventDefault();
                      choose(option.value);
                    }
                  }
                }
              : {})}
          >
            <span
              className={`${styles.ring} ${on ? styles.chosen : ``}`}
              aria-hidden="true"
            >
              {on ? <span className={styles.dot} /> : null}
            </span>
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
