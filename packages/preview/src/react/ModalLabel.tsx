import type { ReactElement } from "react";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { Label } from "@discordkit/client/components/types/Label";
import { fieldCount, fieldProblem, fieldValue } from "../modal.js";
import type { ModalValue } from "../scene.js";
import { CheckboxField } from "./CheckboxField.js";
import { FieldFrame, type FieldFrameProps } from "./FieldFrame.js";
import { ModalFieldControl } from "./ModalFieldControl.js";
import { useModalState } from "./ModalContext.js";

export interface ModalLabelProps {
  component: Label;
}

/** What a field's error talks about, for its wording. */
const nounFor = (type: ComponentType): FieldFrameProps[`noun`] =>
  type === ComponentType.TextInput
    ? `characters`
    : type === ComponentType.FileUpload
      ? `files`
      : `choices`;

/** What was put into a field while playing, kept only where it still names something the field has: a radio group's choice while the group has that option, and only the options a checkbox group or string select still has. Undefined drops it, and the field shows the scene's value. */
const stillNamed = (
  field: Label[`component`],
  value: ModalValue | undefined
): ModalValue | undefined => {
  if (value === undefined) return undefined;
  const options: ReadonlyArray<{ value: string }> | undefined =
    field.type === ComponentType.RadioGroup ||
    field.type === ComponentType.CheckboxGroup ||
    field.type === ComponentType.StringSelect
      ? field.options
      : undefined;
  if (options === undefined) return value;
  const has = (item: string): boolean =>
    options.some((option) => option.value === item);
  if (typeof value === `string`) return has(value) ? value : undefined;
  return Array.isArray(value) ? value.filter(has) : value;
};

/**
 * A Label: the title and description of one field, and the field. A Checkbox is drawn the way the client draws one, with the title beside the box rather than above it (`CheckboxField`).
 */
export const ModalLabel = ({ component }: ModalLabelProps): ReactElement => {
  const { values, submitted, play } = useModalState();
  const field = component.component;
  const value =
    stillNamed(field, fieldValue(play?.values, field)) ??
    fieldValue(values, field);
  if (field.type === ComponentType.Checkbox) {
    return (
      <CheckboxField
        label={component}
        checkbox={field}
        ticked={value === undefined ? field.default === true : value === true}
      />
    );
  }
  // Every field but a checkbox has `required`, defaulting to true.
  const problem = submitted
    ? fieldProblem(field, fieldCount(field, value))
    : null;
  return (
    <FieldFrame
      component={component}
      title={component.label}
      description={component.description}
      required={field.required !== false}
      problem={problem}
      noun={nounFor(field.type)}
    >
      <ModalFieldControl field={field} value={value} />
    </FieldFrame>
  );
};
