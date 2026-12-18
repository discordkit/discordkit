import type { ReactElement } from "react";
import type { TextInput } from "@discordkit/client/components/types/TextInput";
import { useInspect } from "./Inspect.js";
import { useModalState } from "./ModalContext.js";
import { TypedText } from "./TypedText.js";
import styles from "./TextInput.module.css";

export interface ShortTextInputProps {
  input: TextInput;
  /** What has been typed, from the scene's `values`; without it, the payload's `value`, else the placeholder. */
  text: string | undefined;
}

/** A single-line Text Input (`TextInputStyle.Short`): one line of text in the field box, cut at its end, or the placeholder in the placeholder colour. While a `PlayProvider` is playing, it takes typing. */
export const ShortTextInput = ({
  input,
  text = input.value
}: ShortTextInputProps): ReactElement => {
  const inspect = useInspect(input);
  const interactive = useModalState().play?.interactive === true;
  const className = `${styles.box} ${styles.short}`;
  const drawn =
    text === undefined || text === `` ? (
      <span className={styles.placeholder}>{input.placeholder ?? ``}</span>
    ) : (
      <span className={styles.line}>{text}</span>
    );
  return interactive ? (
    <TypedText
      input={input}
      text={text ?? ``}
      multiline={false}
      className={className}
      inspect={inspect}
    >
      {drawn}
    </TypedText>
  ) : (
    <div className={className} {...inspect}>
      {drawn}
    </div>
  );
};
