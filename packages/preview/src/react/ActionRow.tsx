import type { ReactElement } from "react";
import type { ActionRow as ActionRowComponent } from "@discordkit/client/components/types/ActionRow";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { MessageButton } from "./MessageButton.js";
import { unsupportedComponent } from "./unsupportedComponent.js";
import styles from "./ActionRow.module.css";

export interface ActionRowProps {
  component: ActionRowComponent;
}

/** An Action Row of buttons. A select menu in a row is not drawn yet, and is refused rather than left out. */
export const ActionRow = ({ component }: ActionRowProps): ReactElement => (
  <div className={styles.actionRow}>
    <div className={styles.children}>
      {component.components.map((child, index) => {
        if (child.type !== ComponentType.Button) {
          throw unsupportedComponent(child.type, `an Action Row`);
        }
        // oxlint-disable-next-line react/no-array-index-key -- payload order is the identity; buttons have no stable key of their own.
        return <MessageButton key={index} button={child} />;
      })}
    </div>
  </div>
);
