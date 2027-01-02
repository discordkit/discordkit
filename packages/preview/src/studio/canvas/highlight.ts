import { useLayoutEffect, type RefObject } from "react";
import { nodeAttribute } from "../preview/selection.js";

/** The room between a highlight and its label, in screen pixels. */
const labelGap = 4;

/**
 * Lays one highlight box over the element a frame's drawing marked for the node `id`, in the frame's own coordinates, so it stays on the element at every zoom of the camera and never changes the drawing's layout. The camera scales the frame, so a measurement on screen is divided by the scale the drawing is shown at. The box takes the element's corner radius; its label sits a few pixels above it, or below it when there is no room above, and is kept inside the frame's width. With nothing to highlight (no id, or nothing drawn for it here) the box fades out where it was.
 */
const place = (
  root: HTMLElement,
  box: HTMLElement,
  id: string | undefined,
  name: string | undefined
): void => {
  const element =
    id === undefined
      ? null
      : root.querySelector<HTMLElement>(
          `[${nodeAttribute}="${CSS.escape(id)}"]`
        );
  if (element === null) {
    box.removeAttribute(`data-shown`);
    return;
  }
  const frame = root.getBoundingClientRect();
  const scale = root.offsetWidth === 0 ? 1 : frame.width / root.offsetWidth;
  const at = element.getBoundingClientRect();
  const x = (at.left - frame.left) / scale;
  const y = (at.top - frame.top) / scale;
  const width = at.width / scale;
  const height = at.height / scale;
  // The first time a box is shown it appears where its element is, rather than gliding there from wherever it last was.
  if (!box.hasAttribute(`data-shown`)) box.setAttribute(`data-jump`, ``);
  box.style.setProperty(`translate`, `${String(x)}px ${String(y)}px`);
  box.style.setProperty(`width`, `${String(width)}px`);
  box.style.setProperty(`height`, `${String(height)}px`);
  box.style.setProperty(
    `border-radius`,
    getComputedStyle(element).borderRadius
  );
  box.setAttribute(`data-shown`, ``);
  if (box.hasAttribute(`data-jump`)) {
    requestAnimationFrame(() => box.removeAttribute(`data-jump`));
  }
  const label = box.firstElementChild;
  if (!(label instanceof HTMLElement)) return;
  label.textContent = name ?? ``;
  // The label is drawn at the same size on screen at every zoom, so its size in the frame's coordinates is its size on screen over the scale.
  const labelWidth = label.offsetWidth / scale;
  const labelHeight = label.offsetHeight / scale;
  const gap = labelGap / scale;
  const below = y < labelHeight + gap;
  label.toggleAttribute(`data-below`, below);
  const overflow = x + labelWidth - root.offsetWidth;
  label.style.setProperty(
    `left`,
    `${String(Math.max(-x, overflow > 0 ? -overflow : 0))}px`
  );
};

/**
 * Keeps a frame's two highlights on what they name: the component under the pointer, and the selected one. Each is measured again whenever the drawing changes size, so they follow an edit, a font arriving or an image loading.
 */
export const useHighlights = (
  drawing: RefObject<HTMLElement | null>,
  hoverBox: RefObject<HTMLElement | null>,
  selectedBox: RefObject<HTMLElement | null>,
  hovered: string | undefined,
  selected: string | undefined,
  nameOf: (id: string) => string | undefined,
  /** Anything else that moves what is drawn: the scene, the frame's width. */
  drawn: unknown
): void => {
  useLayoutEffect(() => {
    const root = drawing.current;
    const hover = hoverBox.current;
    const chosen = selectedBox.current;
    if (root === null || hover === null || chosen === null) return;
    const measure = (): void => {
      // The pointer resting on the selected component shows the selection, not a second box over it.
      const hoverId = hovered === selected ? undefined : hovered;
      place(
        root,
        hover,
        hoverId,
        hoverId === undefined ? undefined : nameOf(hoverId)
      );
      place(
        root,
        chosen,
        selected,
        selected === undefined ? undefined : nameOf(selected)
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return (): void => observer.disconnect();
  }, [drawing, hoverBox, selectedBox, hovered, selected, nameOf, drawn]);
};
