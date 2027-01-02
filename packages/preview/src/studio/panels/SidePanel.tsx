import {
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode
} from "react";
import { Button } from "react-aria-components";
import { PanelIcon } from "../controls/icons.js";
import styles from "./SidePanel.module.css";

/** How narrow and wide a side panel can be dragged, in CSS pixels. */
export const panelLimits = { min: 240, max: 640 };

/** How far one press of an arrow key moves a panel's edge. */
const step = 16;

const clampWidth = (width: number): number =>
  Math.min(panelLimits.max, Math.max(panelLimits.min, Math.round(width)));

export interface SidePanelProps {
  side: `left` | `right`;
  /** What the panel is, for its landmark and its buttons: "Layers and surroundings". */
  label: string;
  width: number;
  onWidthChange: (width: number) => void;
  isCollapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  /** In the stacked layout a panel is the page's width, so it neither resizes nor folds. */
  isStacked: boolean;
  children: ReactNode;
}

/**
 * A panel beside the canvas, as Figma's are: its inner edge can be dragged (or moved with the arrow keys once focused, as a window splitter is) to make it wider or narrower, and it can be folded away to a strip with one button that brings it back.
 */
export const SidePanel = ({
  side,
  label,
  width,
  onWidthChange,
  isCollapsed,
  onCollapsedChange,
  isStacked,
  children
}: SidePanelProps): ReactElement => {
  const drag = useRef<{ x: number; width: number }>(undefined);
  // Dragging the inner edge toward the canvas widens the panel: right for the left panel, left for the right one.
  const toward = side === `left` ? 1 : -1;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, width };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current === undefined) return;
    onWidthChange(
      clampWidth(drag.current.width + (event.clientX - drag.current.x) * toward)
    );
  };
  const onPointerUp = (): void => {
    drag.current = undefined;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const keys: Partial<Record<string, number>> = {
      ArrowLeft: width - step * toward,
      ArrowRight: width + step * toward,
      Home: panelLimits.min,
      End: panelLimits.max
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onWidthChange(clampWidth(next));
  };

  if (isStacked) {
    return (
      <aside className={styles.stacked} aria-label={label}>
        {children}
      </aside>
    );
  }
  if (isCollapsed) {
    return (
      <aside className={styles.collapsed} aria-label={label} data-side={side}>
        <Button
          className={styles.toggle}
          aria-label={`Show the ${label} panel`}
          onPress={() => onCollapsedChange(false)}
        >
          <PanelIcon className={styles.icon} data-side={side} />
        </Button>
      </aside>
    );
  }
  return (
    <aside
      className={styles.panel}
      aria-label={label}
      data-side={side}
      style={{ width }}
    >
      <div className={styles.content}>{children}</div>
      <Button
        className={styles.fold}
        aria-label={`Hide the ${label} panel`}
        onPress={() => onCollapsedChange(true)}
      >
        <PanelIcon className={styles.icon} data-side={side} />
      </Button>
      {/* The window-splitter pattern: a focusable separator whose value is the panel's width. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-static-element-interactions -- a focusable separator is the WAI-ARIA window splitter, which takes the arrow keys. */}
      <div
        className={styles.splitter}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an <hr> can be neither focused nor dragged, which a window splitter is.
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize the ${label} panel`}
        aria-valuenow={width}
        aria-valuemin={panelLimits.min}
        aria-valuemax={panelLimits.max}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      />
    </aside>
  );
};
