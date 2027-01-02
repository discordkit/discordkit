import { useCallback, useRef, type ReactElement, type ReactNode } from "react";
import type { TextInput } from "@discordkit/client/components/types/TextInput";
import { useFieldTitle, useModalState } from "./ModalContext.js";
import spoilerStyles from "./Spoiler.module.css";

export interface TypedTextProps {
  input: TextInput;
  /** What the field shows now. */
  text: string;
  /** A paragraph takes line breaks. */
  multiline: boolean;
  /** The class of the drawn box. */
  className: string;
  inspect: Readonly<Record<`data-${string}`, string>> | undefined;
  /** What the box draws: the text or the placeholder, and a paragraph's counter. */
  children: ReactNode;
}

/**
 * A text input's box while a play provider is playing: drawn exactly as it is otherwise, with a visually hidden native `<input>` (or `<textarea>` for a paragraph) in it that takes the typing. The browser does the editing, so pasting, input methods and `maxLength` work as they do in a form, and each keystroke is drawn by the box as the scene's `values` would draw it. A press anywhere on the box focuses it.
 *
 * The box draws no caret and no focused state: the scene cannot describe either, and slice 10a adds no drawing.
 */
export const TypedText = ({
  input,
  text,
  multiline,
  className,
  inspect,
  children
}: TypedTextProps): ReactElement => {
  const { play } = useModalState();
  const title = useFieldTitle();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const set = play?.set;
  const { customId } = input;
  const onChange = useCallback(
    (event: { currentTarget: { value: string } }): void => {
      set?.(customId, event.currentTarget.value);
    },
    [set, customId]
  );
  const focus = useCallback((): void => {
    const field = ref.current;
    if (field === null || document.activeElement === field) return;
    field.focus();
    // Typing goes on at the end of what is there, since no caret shows where it would go otherwise.
    field.setSelectionRange(field.value.length, field.value.length);
  }, []);
  const control = {
    ref,
    className: spoilerStyles.toggle,
    value: text,
    maxLength: input.maxLength,
    "aria-label": title ?? input.label ?? input.placeholder,
    onChange
  };
  return (
    // A press on the box focuses its input, as a press on a form field does. The input is the keyboard's way in, so the box needs no role of its own.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the hidden input inside is the keyboard route.
    <div className={className} onClick={focus} {...inspect}>
      {multiline ? (
        <textarea {...control} />
      ) : (
        <input type="text" {...control} />
      )}
      {children}
    </div>
  );
};
