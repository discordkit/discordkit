import { useId, type ReactElement, type ReactNode } from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Heading
} from "react-aria-components";
import { ChevronIcon } from "../controls/icons.js";
import { LintState, type OverallState } from "./LintState.js";
import styles from "./IssuesDrawer.module.css";

/**
 * The findings and limits, in a drawer under the canvas: always there, and folded to its header when the person wants the room, where the overall state and its counts stay in sight.
 */
export const IssuesDrawer = ({
  overall,
  children
}: {
  overall: OverallState;
  children: ReactNode;
}): ReactElement => {
  const headingId = useId();
  return (
    <section
      className={styles.drawer}
      aria-labelledby={headingId}
      data-testid="issues-drawer"
    >
      <Disclosure className={styles.disclosure} defaultExpanded>
        <div className={styles.header}>
          <Heading level={2} className={styles.heading} id={headingId}>
            <Button slot="trigger" className={styles.trigger}>
              <ChevronIcon className={styles.chevron} />
              Findings
            </Button>
          </Heading>
          <output className={styles.state}>
            <LintState overall={overall} />
          </output>
        </div>
        <DisclosurePanel className={styles.panel}>{children}</DisclosurePanel>
      </Disclosure>
    </section>
  );
};
