import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement
} from "react";
import { useEditor } from "tldraw";
import {
  missingAttribute,
  placeholderClass,
  transparentPixel
} from "../../react/Image.js";
import { InspectContext } from "../../react/Inspect.js";
import type { ResolvedViewport } from "../../viewport.js";
import { DrawBoundary } from "../preview/DrawBoundary.js";
import { clickedNode } from "../preview/selection.js";
import { useCanvasState } from "./CanvasContext.js";
import { useHighlights } from "./highlight.js";
import styles from "./Frame.module.css";

export interface FrameDrawingProps {
  resolved: ResolvedViewport;
  /** Whether a press here picks what it draws. Off under the hand tool; slice 10c turns it off in a frame that is playing, where the drawing takes the pointer itself. */
  picking: boolean;
  /** Told the drawing's height whenever it changes, so the frame on the canvas is as tall as what it draws. */
  onHeight: (height: number) => void;
}

/**
 * What one frame draws: the scene at its viewport's chat column, at its real size (the canvas's camera does all the zooming), through `DrawBoundary`, with the marks where a phone's first screen ends, and the two highlights over it: the component under the pointer and the selected one, named as the Layers tree names them.
 *
 * A click on a component selects it, as a click in the preview always has. The press is marked as handled for tldraw, so it never starts a drag of the frame; a press on what no component draws is left to tldraw, which selects the frame and can move it.
 */
export const FrameDrawing = memo(
  ({ resolved, picking, onHeight }: FrameDrawingProps): ReactElement => {
    const editor = useEditor();
    const {
      scene,
      assetUrl,
      inspect,
      refusal,
      onProblem,
      nameOf,
      selected,
      onSelect
    } = useCanvasState();
    const drawingRef = useRef<HTMLDivElement>(null);
    const foldRef = useRef<HTMLDivElement>(null);
    const hoverRef = useRef<HTMLDivElement>(null);
    const selectedRef = useRef<HTMLDivElement>(null);
    const [hovered, setHovered] = useState<string>();
    const fold = resolved.visibleChat?.height;
    // The scene at this viewport's chat column. Only the top level is copied, so every message and component keeps the identity the selection map knows it by.
    const drawn = useMemo(
      () =>
        scene === undefined
          ? undefined
          : { ...scene, width: resolved.chatWidth },
      [scene, resolved.chatWidth]
    );
    useHighlights(
      drawingRef,
      hoverRef,
      selectedRef,
      picking ? hovered : undefined,
      selected,
      nameOf,
      drawn
    );

    // The frame is as tall as its drawing, and the fold marks show only when the drawing reaches them.
    useLayoutEffect(() => {
      const drawing = drawingRef.current;
      if (drawing === null) return;
      const measure = (): void => {
        const height = drawing.offsetHeight;
        onHeight(height);
        foldRef.current?.toggleAttribute(
          `hidden`,
          fold === undefined || height <= fold
        );
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(drawing);
      return (): void => observer.disconnect();
    }, [fold, onHeight]);

    // An image that does not arrive (a file the studio command cannot serve, a URL that is gone) is drawn as the placeholder the Node renderer draws in its place, not as the browser's broken-image icon. Error events do not bubble, so they are caught on the way down.
    useEffect(() => {
      const drawing = drawingRef.current;
      if (drawing === null) return;
      const onError = (event: Event): void => {
        const image = event.target;
        if (!(image instanceof HTMLImageElement)) return;
        if (image.getAttribute(`src`) === transparentPixel) return;
        image.setAttribute(missingAttribute, image.getAttribute(`src`) ?? ``);
        image.classList.add(placeholderClass);
        image.src = transparentPixel;
      };
      drawing.addEventListener(`error`, onError, true);
      return (): void => drawing.removeEventListener(`error`, onError, true);
    }, []);

    const sizes = useMemo(
      (): Record<string, string> => ({
        "--frame-width": `${String(resolved.chatWidth)}px`,
        "--frame-fold": `${String(fold ?? 0)}px`
      }),
      [resolved.chatWidth, fold]
    );

    return (
      <div className={styles.body} style={sizes}>
        {/* `all: initial` stops Studio's inherited text styles reaching the preview, and `data-frame-drawing` rolls back tldraw's canvas-wide rules inside it (see tldraw.css), so it is drawn as the Node renderer draws it. */}
        {/* A click selects what was clicked, in the tree and the form. The tree is the keyboard's way to the same thing, so this is a pointer convenience and needs no role of its own. */}
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the tree is the keyboard route to the same selection. */}
        <div
          ref={drawingRef}
          className={picking ? styles.drawing : styles.drawingStill}
          data-testid="preview-viewport"
          data-device={resolved.device ?? `responsive`}
          data-frame-drawing=""
          onPointerDown={(event) => {
            if (
              !picking ||
              event.button !== 0 ||
              editor.inputs.keys.has(`Space`) ||
              clickedNode(event.target) === undefined
            ) {
              return;
            }
            editor.markEventAsHandled(event);
            editor.focus();
          }}
          onClick={(event) => {
            if (!picking) return;
            const id = clickedNode(event.target);
            if (id !== undefined) onSelect(id);
          }}
          onPointerMove={(event) => {
            if (picking) setHovered(clickedNode(event.target));
          }}
          onPointerLeave={() => setHovered(undefined)}
          onDragStart={(event) => event.preventDefault()}
        >
          {drawn === undefined ? (
            <p className={styles.empty}>Nothing to draw yet.</p>
          ) : (
            <InspectContext value={inspect}>
              <DrawBoundary
                scene={drawn}
                layout={resolved.layout}
                assetUrl={assetUrl}
                refusal={refusal}
                onProblem={onProblem}
              />
            </InspectContext>
          )}
        </div>
        {/* A mark at each side, in the chat column's empty margins, as the renderer's sheet draws it: a line or label across the drawing hid rows of the message. The frame's properties say what the marks are. */}
        {fold === undefined ? null : (
          <div
            ref={foldRef}
            className={styles.fold}
            data-testid="viewport-fold"
            aria-hidden="true"
            hidden
          >
            <span />
            <span />
          </div>
        )}
        <div
          ref={hoverRef}
          className={styles.hover}
          data-testid="highlight-hover"
          aria-hidden="true"
        >
          <span className={styles.label} />
        </div>
        <div
          ref={selectedRef}
          className={styles.selected}
          data-testid="highlight-selected"
          aria-hidden="true"
        >
          <span className={styles.label} />
        </div>
      </div>
    );
  }
);
