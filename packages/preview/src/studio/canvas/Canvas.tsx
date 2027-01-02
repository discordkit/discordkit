import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement
} from "react";
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  type Key
} from "react-aria-components";
import {
  createShapeId,
  HandTool,
  react,
  SelectTool,
  TldrawEditor,
  useValue,
  type Editor,
  type TLShapeId
} from "tldraw";
import { licenseKeyMetaName } from "../../bridge/protocol.js";
import {
  ChevronIcon,
  HandIcon,
  PlusIcon,
  PointerIcon
} from "../controls/icons.js";
import {
  framePositions,
  loadArrangement,
  saveArrangement,
  withFrameAt
} from "./arrangement.js";
import { CanvasContext, type CanvasState } from "./CanvasContext.js";
import { isInPlayingFrame } from "./framePlay.js";
import {
  viewportShapeType,
  ViewportShapeUtil,
  type ViewportShape
} from "./ViewportShape.js";
import "./tldraw.css";
import styles from "./Canvas.module.css";

/** Which way the arrow keys move the selection through the tree: to the parent, the first child, or a sibling. */
export type Direction = `parent` | `child` | `previous` | `next`;

const directions: Partial<Record<string, Direction>> = {
  ArrowUp: `parent`,
  ArrowDown: `child`,
  ArrowLeft: `previous`,
  ArrowRight: `next`
};

const shapeUtils = [ViewportShapeUtil];
const tools = [SelectTool, HandTool];
// No text is made by double-clicking the canvas: the canvas holds frames only.
const options = { createTextOnCanvasDoubleClick: false };

/** The frame's shape id for the viewport at `index`. */
const frameId = (index: number): TLShapeId =>
  createShapeId(`viewport-${String(index)}`);

const isFrame = (shape: { type: string } | undefined): shape is ViewportShape =>
  shape?.type === viewportShapeType;

/** The tldraw licence key the `studio` command handed the page, if it was given one. */
const licenseKey = (): string | undefined => {
  const content = document.querySelector<HTMLMetaElement>(
    `meta[name="${licenseKeyMetaName}"]`
  )?.content;
  return content === `` ? undefined : content;
};

/** How long the camera rests before it is kept, so a pan is written once, not on every frame. */
const cameraSaveDelay = 300;

/** Room around the frames when zooming to fit, in screen pixels: enough for their names. */
const fitInset = 96;

const fit = (editor: Editor, animate: boolean): void => {
  const bounds = editor.getCurrentPageBounds();
  if (bounds === undefined) return;
  editor.zoomToBounds(bounds, {
    inset: fitInset,
    targetZoom: 1,
    ...(animate ? { animation: { duration: 200 } } : {})
  });
};

export interface CanvasProps {
  /** What the frames draw. */
  state: Omit<CanvasState, `picking`>;
  /** Where the frames' places and the camera are kept in the browser, per file. */
  storageKey: string;
  /** The viewport whose frame is selected, if one is. */
  selectedFrame: number | undefined;
  /** Called when tldraw's selection becomes a frame, or stops being one. */
  onSelectFrame: (index: number | undefined) => void;
  /** Called when the person presses the empty canvas, or Escape with a component selected: nothing is selected then. */
  onClear: () => void;
  /** Moves the component selection through the tree, from the arrow keys. */
  onNavigate: (direction: Direction) => void;
  onAddViewport: () => void;
  /** Removes the viewport at `index` from the scene, unless it is the last. */
  onRemoveViewport: (index: number) => void;
  /** Why viewports cannot be added or removed now, if they cannot. */
  disabledReason: string | undefined;
}

/**
 * The canvas: one frame per viewport of the scene on tldraw's infinite canvas, with a floating toolbar (select, hand, add a viewport) and the zoom. The scene says which viewports exist and the frames follow it; where each frame sits and where the camera looks are the browser's, kept per file (see `arrangement.ts`).
 *
 * tldraw is given only the frame's shape and the select and hand tools, and none of its own interface, so its drawing tools, menus and keyboard shortcuts (undo included: Studio's undo is the document's) are not there.
 */
export const Canvas = ({
  state,
  storageKey,
  selectedFrame,
  onSelectFrame,
  onClear,
  onNavigate,
  onAddViewport,
  onRemoveViewport,
  disabledReason
}: CanvasProps): ReactElement => {
  const [editor, setEditor] = useState<Editor>();
  const key = useMemo(() => licenseKey(), []);
  const tool = useValue(`tool`, () => editor?.getCurrentToolId() ?? `select`, [
    editor
  ]);
  const canvasState = useMemo(
    (): CanvasState => ({ ...state, picking: tool === `select` }),
    [state, tool]
  );
  const widths = useMemo(
    () => state.viewports.map((viewport) => viewport.chatWidth),
    [state.viewports]
  );

  // The frames follow the scene's viewports: one per viewport, as wide as its chat column, where it was put or in the row. None of this is an edit, so none of it reaches tldraw's history.
  useEffect(() => {
    if (editor === undefined) return;
    const positions = framePositions(widths, loadArrangement(storageKey));
    editor.run(
      () => {
        widths.forEach((width, index) => {
          const id = frameId(index);
          const { x, y } = positions[index];
          const shape = editor.getShape<ViewportShape>(id);
          if (shape === undefined) {
            editor.createShape<ViewportShape>({
              id,
              type: viewportShapeType,
              x,
              y,
              props: { index, w: width, h: 200 }
            });
          } else if (
            shape.x !== x ||
            shape.y !== y ||
            shape.props.w !== width
          ) {
            editor.updateShape<ViewportShape>({
              id,
              type: viewportShapeType,
              x,
              y,
              props: { w: width }
            });
          }
        });
        const extra = editor
          .getCurrentPageShapes()
          .filter(
            (shape) => isFrame(shape) && shape.props.index >= widths.length
          )
          .map((shape) => shape.id);
        if (extra.length > 0) editor.deleteShapes(extra);
      },
      { history: `ignore`, ignoreShapeLock: true }
    );
  }, [editor, widths, storageKey]);

  // A frame the person moved keeps its place, and the camera where they left it, across reloads.
  useEffect(() => {
    if (editor === undefined) return;
    const stored = loadArrangement(storageKey).camera;
    if (stored !== undefined) {
      editor.setCamera(stored, { immediate: true });
      return;
    }
    // With no camera kept for the file, the frames are fitted into the canvas. What is fitted takes a moment to settle as Studio opens: the frames learn their heights once they have drawn (and again as images arrive), and the canvas loses height to the issues drawer under it once the findings are in. So the fit is made again each time the frames' bounds or the canvas's size change, until the person moves the camera (it is no longer where the last fit put it) or starts working (a press, a key or the wheel anywhere), after which it is theirs.
    let frame = 0;
    let fitted: string | undefined;
    let stopFollowing = (): void => undefined;
    const where = (): string => JSON.stringify(editor.getCamera());
    // tldraw hears of a change in its container's size up to 200ms late; told at once, the fit follows the drawer in the same frame rather than after the frames have been seen in the wrong place.
    const container = editor.getContainer();
    const resizes = new ResizeObserver(() => {
      editor.updateViewportScreenBounds(container);
    });
    resizes.observe(container);
    const starts = [`pointerdown`, `keydown`, `wheel`] as const;
    const letGo = (): void => {
      stopFollowing();
      resizes.disconnect();
      cancelAnimationFrame(frame);
      for (const type of starts) {
        window.removeEventListener(type, letGo, { capture: true });
      }
    };
    stopFollowing = react(`fit as Studio opens`, () => {
      editor.getCurrentPageBounds();
      editor.getViewportScreenBounds();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (fitted !== undefined && where() !== fitted) {
          letGo();
          return;
        }
        fit(editor, false);
        fitted = where();
      });
    });
    for (const type of starts) {
      window.addEventListener(type, letGo, { capture: true, passive: true });
    }
    return letGo;
  }, [editor, storageKey]);

  const latestWidths = useRef(widths);
  useLayoutEffect(() => {
    latestWidths.current = widths;
  });
  useEffect(() => {
    if (editor === undefined) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A frame is kept where it is once it is somewhere other than where the canvas itself would put it: that is a move the person made (dragging it, or nudging it with the arrow keys). The canvas's own placing (the row, a frame after a removed one taking its index) lands exactly where the arrangement says, so it is never mistaken for one.
    const stopMoves = editor.store.listen(
      ({ changes }) => {
        for (const [before, after] of Object.values(changes.updated)) {
          if (
            after.typeName !== `shape` ||
            before.typeName !== `shape` ||
            !isFrame(after) ||
            (before.x === after.x && before.y === after.y)
          ) {
            continue;
          }
          const arrangement = loadArrangement(storageKey);
          const expected = framePositions(latestWidths.current, arrangement).at(
            after.props.index
          );
          if (expected?.x === after.x && expected.y === after.y) continue;
          saveArrangement(
            storageKey,
            withFrameAt(arrangement, after.props.index, {
              x: after.x,
              y: after.y
            })
          );
        }
      },
      { scope: `document` }
    );
    const stopCamera = editor.store.listen(
      () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const { x, y, z } = editor.getCamera();
          const arrangement = loadArrangement(storageKey);
          const kept = arrangement.camera;
          if (kept?.x === x && kept.y === y && kept.z === z) return;
          saveArrangement(storageKey, { ...arrangement, camera: { x, y, z } });
        }, cameraSaveDelay);
      },
      { scope: `session` }
    );
    return (): void => {
      clearTimeout(timer);
      stopMoves();
      stopCamera();
    };
  }, [editor, storageKey]);

  // Studio's selection, shown on the canvas: a selected frame is tldraw's selection; a selected component, or nothing, leaves tldraw with none. Several frames the person drew a box around stay selected together.
  useEffect(() => {
    if (editor === undefined) return;
    const ids = editor.getSelectedShapeIds();
    if (selectedFrame !== undefined && state.selected === undefined) {
      const id = frameId(selectedFrame);
      if (!(ids.length === 1 && ids[0] === id) && editor.getShape(id)) {
        editor.select(id);
      }
    } else if (
      ids.length > 0 &&
      (ids.length === 1 || state.selected !== undefined)
    ) {
      editor.selectNone();
    }
  }, [editor, selectedFrame, state.selected]);

  // tldraw's selection, told to Studio: a press on a frame's name (or on what no component draws) selects the frame; a press on the empty canvas selects nothing.
  useEffect(() => {
    if (editor === undefined) return;
    const stopSelection = react(`frame selection`, () => {
      const shape = editor.getOnlySelectedShape() ?? undefined;
      onSelectFrame(isFrame(shape) ? shape.props.index : undefined);
    });
    const onEvent = (info: { type: string; name: string }): void => {
      if (info.type !== `pointer` || info.name !== `pointer_down`) return;
      if (editor.getCurrentToolId() !== `select`) return;
      const hit = editor.getShapeAtPoint(editor.inputs.getCurrentPagePoint(), {
        hitInside: true,
        hitLabels: true
      });
      if (hit === undefined) onClear();
    };
    editor.on(`event`, onEvent);
    return (): void => {
      stopSelection();
      editor.off(`event`, onEvent);
    };
  }, [editor, onSelectFrame, onClear]);

  /** The canvas's own keys, before tldraw sees them: with a component selected, the arrows move the selection through the tree and Escape clears it; with a frame selected, Delete removes its viewport. Keys typed into a field are left alone, and so are keys typed into a playing frame or on a frame's Play and Reset, which belong to them. */
  const onKeyDownCapture = (event: KeyboardEvent<HTMLElement>): void => {
    const container = editor?.getContainer();
    if (
      editor === undefined ||
      container === undefined ||
      !(event.target instanceof Element) ||
      !container.contains(event.target) ||
      isInPlayingFrame(event.target) ||
      event.target.closest(`[data-frame-controls]`) !== null ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    if (state.selected !== undefined) {
      const direction = directions[event.key];
      if (direction !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        onNavigate(direction);
      } else if (event.key === `Escape`) {
        event.preventDefault();
        event.stopPropagation();
        onClear();
      }
      return;
    }
    if (
      (event.key === `Delete` || event.key === `Backspace`) &&
      selectedFrame !== undefined
    ) {
      event.preventDefault();
      event.stopPropagation();
      onRemoveViewport(selectedFrame);
    }
  };

  const zoom = useValue(`zoom`, () => editor?.getZoomLevel() ?? 1, [editor]);
  const onZoom = (action: Key): void => {
    if (editor === undefined) return;
    const animation = { animation: { duration: 200 } };
    if (action === `in`) editor.zoomIn(undefined, animation);
    else if (action === `out`) editor.zoomOut(undefined, animation);
    else if (action === `fit`) fit(editor, true);
    else if (action === `actual`) editor.resetZoom(undefined, animation);
  };

  return (
    // The canvas's keys are caught on their way down to tldraw, which listens on its own container.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- no role of its own: the keys belong to tldraw's focused canvas inside, which is an application region.
    <section
      className={styles.canvas}
      aria-label="Canvas"
      onKeyDownCapture={onKeyDownCapture}
      // tldraw learns where its canvas is on screen from resizes and, a moment later, scrolls. In one column the page scrolls, and a press right after a scroll would land where the canvas was, so it is told again on every press.
      onPointerDownCapture={() => {
        const container = editor?.getContainer();
        if (container !== undefined) {
          editor?.updateViewportScreenBounds(container);
        }
      }}
    >
      <CanvasContext value={canvasState}>
        <TldrawEditor
          className={styles.editor}
          shapeUtils={shapeUtils}
          tools={tools}
          initialState="select"
          options={options}
          colorScheme="system"
          onMount={setEditor}
          {...(key === undefined ? {} : { licenseKey: key })}
        />
      </CanvasContext>
      <div className={styles.toolbar} role="toolbar" aria-label="Canvas tools">
        <ToggleButtonGroup
          className={styles.tools}
          aria-label="Tool"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[tool]}
          onSelectionChange={(keys) => {
            const [next] = keys;
            if (typeof next === `string`) editor?.setCurrentTool(next);
          }}
        >
          <ToggleButton id="select" className={styles.tool} aria-label="Select">
            <PointerIcon className={styles.icon} />
          </ToggleButton>
          <ToggleButton
            id="hand"
            className={styles.tool}
            aria-label="Hand (pan)"
          >
            <HandIcon className={styles.icon} />
          </ToggleButton>
        </ToggleButtonGroup>
        <span className={styles.divider} />
        <Button
          className={styles.tool}
          onPress={onAddViewport}
          isDisabled={disabledReason !== undefined}
        >
          <PlusIcon className={styles.icon} />
          Add viewport
        </Button>
        <span className={styles.divider} />
        <MenuTrigger>
          <Button
            className={styles.tool}
            aria-label={`Zoom, ${String(Math.round(zoom * 100))}%`}
          >
            {`${String(Math.round(zoom * 100))}%`}
            <ChevronIcon className={styles.icon} />
          </Button>
          <Popover className={styles.menuPopover} placement="bottom">
            <Menu className={styles.menu} aria-label="Zoom" onAction={onZoom}>
              <MenuItem id="in" className={styles.menuItem}>
                Zoom in
              </MenuItem>
              <MenuItem id="out" className={styles.menuItem}>
                Zoom out
              </MenuItem>
              <MenuItem id="fit" className={styles.menuItem}>
                Zoom to fit
              </MenuItem>
              <MenuItem id="actual" className={styles.menuItem}>
                Zoom to 100%
              </MenuItem>
            </Menu>
          </Popover>
        </MenuTrigger>
      </div>
    </section>
  );
};
