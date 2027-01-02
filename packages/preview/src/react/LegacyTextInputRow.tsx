import type { ReactElement } from "react";
import type { ActionRow } from "@discordkit/client/components/types/ActionRow";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { TextInputStyle } from "@discordkit/client/components/types/TextInputStyle";
import { fieldCount, fieldProblem, fieldValue } from "../modal.js";
import { FieldFrame } from "./FieldFrame.js";
import { useInspect } from "./Inspect.js";
import { useModalState } from "./ModalContext.js";
import { ParagraphTextInput } from "./ParagraphTextInput.js";
import { ShortTextInput } from "./ShortTextInput.js";
import { unsupportedComponent } from "./unsupportedComponent.js";

export interface LegacyTextInputRowProps {
  component: ActionRow;
}

/**
 * The older form of a modal's field, which Discord now calls deprecated but still accepts: an Action Row holding one Text Input, whose own `label` is the field's title. Drawn as a Label would draw the same input, which is what the client is believed to do; no screenshot shows one.
 */
export const LegacyTextInputRow = ({
  component
}: LegacyTextInputRowProps): ReactElement => {
  const { values, submitted, play } = useModalState();
  const inspect = useInspect(component);
  // Untyped JSON can hold the text input as a bare object rather than in an array; drawn the same, as `ActionRow.tsx` does.
  const children = Array.isArray(component.components)
    ? component.components
    : [component.components];
  return (
    <div {...inspect}>
      {children.map((input, index) => {
        if (input.type !== ComponentType.TextInput) {
          throw unsupportedComponent(input.type, `a modal's Action Row`);
        }
        const value =
          fieldValue(play?.values, input) ?? fieldValue(values, input);
        const text = typeof value === `string` ? value : undefined;
        const problem = submitted
          ? fieldProblem(input, fieldCount(input, value))
          : null;
        return (
          <FieldFrame
            // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity.
            key={index}
            component={input}
            // Discord requires a label in this form, and lint reports a missing one (`text-input-label`); the field is still drawn, with no title.
            title={input.label ?? ``}
            required={input.required !== false}
            problem={problem}
            noun="characters"
          >
            {input.style === TextInputStyle.Paragraph ? (
              <ParagraphTextInput input={input} text={text} />
            ) : (
              <ShortTextInput input={input} text={text} />
            )}
          </FieldFrame>
        );
      })}
    </div>
  );
};
