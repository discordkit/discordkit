import type { ReactElement } from "react";
import type { ActionRow as ActionRowComponent } from "@discordkit/client/components/types/ActionRow";
import type { Button } from "@discordkit/client/components/types/Button";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import type { Select } from "@discordkit/client/components/types/Select";
import type { TextInput } from "@discordkit/client/components/types/TextInput";
import { useInspect } from "./Inspect.js";
import { MessageButton } from "./MessageButton.js";
import { MessageSelect } from "./MessageSelect.js";
import { OverflowMenu as OverflowMenuButton } from "./OverflowMenu.js";
import { unsupportedComponent } from "./unsupportedComponent.js";
import styles from "./ActionRow.module.css";

export interface ActionRowProps {
  component: ActionRowComponent;
}

/** An Action Row: up to five buttons and overflow menus, or one select menu. */
export const ActionRow = ({ component }: ActionRowProps): ReactElement => {
  const inspect = useInspect(component);
  // The type says an array, but untyped JSON can hold one child as a bare object. Intake reports that as a `schema-position` error; it is drawn the same, so the image still shows instead of the render failing.
  const children: ReadonlyArray<Button | OverflowMenu | Select | TextInput> =
    Array.isArray(component.components)
      ? component.components
      : [component.components];
  return (
    <div className={styles.actionRow} {...inspect}>
      <div className={styles.children}>
        {children.map((child, index) => {
          // Payload order is the identity of each child; none has a stable key of its own.
          /* oxlint-disable react/no-array-index-key */
          switch (child.type) {
            case ComponentType.Button: {
              return <MessageButton key={index} button={child} />;
            }
            case ComponentType.StringSelect:
            case ComponentType.UserSelect:
            case ComponentType.RoleSelect:
            case ComponentType.MentionableSelect:
            case ComponentType.ChannelSelect: {
              return <MessageSelect key={index} select={child} />;
            }
            case ComponentType.OverflowMenu: {
              return <OverflowMenuButton key={index} menu={child} />;
            }
            // A text input belongs in a modal, though the schema admits it here; a payload built without the schema can hold anything.
            /* oxlint-disable unicorn/no-useless-switch-case -- listed so switch-exhaustiveness-check sees every type; it falls through to default on purpose. */
            case ComponentType.TextInput:
            default: {
              throw unsupportedComponent(child.type, `an Action Row`);
            }
            /* oxlint-enable unicorn/no-useless-switch-case */
          }
          /* oxlint-enable react/no-array-index-key */
        })}
      </div>
    </div>
  );
};
