import { useCallback, type ReactElement, type SyntheticEvent } from "react";
import { Button, ToggleButton } from "react-aria-components";
import {
  Group2d,
  HTMLContainer,
  Rectangle2d,
  ShapeUtil,
  T,
  useEditor,
  useValue,
  type Geometry2d,
  type TLShape
} from "tldraw";
import type { ResolvedViewport } from "../../viewport.js";
import { PlayIcon, ResetIcon, StopIcon } from "../controls/icons.js";
import { useCanvasState } from "./CanvasContext.js";
import { FrameDrawing } from "./FrameDrawing.js";
import type { FramePlay } from "./framePlay.js";
import styles from "./Frame.module.css";

export const viewportShapeType = `viewport`;

declare module "tldraw" {
  export interface TLGlobalShapePropsMap {
    /** One viewport of the scene, drawn as a frame. `index` is its place in the scene's `viewports`; `w` its chat column and `h` its drawing's height, both in CSS pixels. */
    [viewportShapeType]: { index: number; w: number; h: number };
  }
}

export type ViewportShape = TLShape<typeof viewportShapeType>;

/** How tall the frame's name is on screen, at every zoom. */
const headingHeight = 28;

/** A frame's name: its device's, or for a free width, the width. */
export const frameName = (viewport: ResolvedViewport): string =>
  viewport.device === null ? `${String(viewport.chatWidth)} px` : viewport.name;

/**
 * A frame's Play and Reset, at the right end of its name's row. They are Studio's own controls inside tldraw's canvas, so every press and key on them is marked as handled for tldraw: a press never starts a drag of the frame or changes the selection (React Aria keeps an enabled button's presses to itself, but a disabled Reset would otherwise pass them on), and a key never reaches tldraw (whose Escape would take the focus).
 */
const FrameControls = ({
  name,
  play,
  onTogglePlay,
  onReset
}: {
  name: string;
  play: FramePlay | undefined;
  onTogglePlay: () => void;
  onReset: () => void;
}): ReactElement => {
  const editor = useEditor();
  const handled = (event: SyntheticEvent): void => {
    editor.markEventAsHandled(event);
  };
  const playing = play?.playing === true;
  return (
    <div
      className={styles.controls}
      data-frame-controls=""
      onPointerDownCapture={handled}
      onPointerUpCapture={handled}
      onKeyDownCapture={handled}
      onKeyUpCapture={handled}
    >
      <Button
        className={styles.control}
        aria-label={`Reset the ${name} frame`}
        isDisabled={play === undefined}
        onPress={onReset}
      >
        <ResetIcon className={styles.controlIcon} />
      </Button>
      <ToggleButton
        className={styles.control}
        aria-label={`Play the ${name} frame`}
        isSelected={playing}
        onChange={onTogglePlay}
      >
        {playing ? (
          <StopIcon className={styles.controlIcon} />
        ) : (
          <PlayIcon className={styles.controlIcon} />
        )}
      </ToggleButton>
    </div>
  );
};

/** A frame: its name, which moves it, its Play and Reset, and its drawing. */
const Frame = ({ shape }: { shape: ViewportShape }): ReactElement => {
  const editor = useEditor();
  const { viewports, picking, plays, onTogglePlay, onResetPlay } =
    useCanvasState();
  const { index } = shape.props;
  const resolved = viewports.at(index);
  const play = plays.get(index);
  const playing = play?.playing === true;
  const isSelected = useValue(
    `frame selected`,
    () => editor.getSelectedShapeIds().includes(shape.id),
    [editor, shape.id]
  );
  const { id } = shape;
  // The drawing's height is the frame's: it changes as the scene is edited, and it is the drawing that knows it. It is layout, not an edit, so none of it reaches tldraw's history (Studio's undo is the document's alone).
  const onHeight = useCallback(
    (height: number): void => {
      const current = editor.getShape<ViewportShape>(id);
      if (current === undefined || current.props.h === height) return;
      editor.run(
        () =>
          editor.updateShape<ViewportShape>({
            id,
            type: viewportShapeType,
            props: { h: height }
          }),
        { history: `ignore` }
      );
    },
    [editor, id]
  );
  if (resolved === undefined) return <HTMLContainer />;
  const name = frameName(resolved);
  return (
    <HTMLContainer
      className={
        isSelected ? `${styles.frame} ${styles.selectedFrame}` : styles.frame
      }
      data-testid="frame"
      data-frame-index={index}
    >
      {/* The name moves the frame: a press on it goes on up to tldraw's canvas, which finds the frame's label there (see `getGeometry`). */}
      <div className={styles.heading}>
        <span className={styles.name} data-testid="frame-name">
          {name}
        </span>
        {/* Said in words as well as in colour, so a playing frame is never taken for a still one. */}
        {playing ? (
          <span className={styles.playingMark} data-testid="frame-playing">
            Playing
          </span>
        ) : null}
        <FrameControls
          name={name}
          play={play}
          onTogglePlay={() => onTogglePlay(index)}
          onReset={() => onResetPlay(index)}
        />
      </div>
      <FrameDrawing
        resolved={resolved}
        picking={picking}
        play={play}
        onHeight={onHeight}
      />
    </HTMLContainer>
  );
};

/**
 * The frame's shape for tldraw. A frame cannot be resized, rotated, edited, bound or cropped; it is as big as its viewport's chat column and its drawing, which the scene decides. It is never culled, so every frame's drawing stays in the page for the selection and for tests, however far the camera is from it.
 *
 * It behaves as tldraw's own frames do, as a design tool's frames do: it is picked up by its name (the label in its geometry) or its edge, a press inside it on nothing a component draws is a press on the canvas, and a selection box takes it only when it holds all of it.
 */
// oxlint-disable-next-line react/prefer-function-component -- tldraw's shape API is a class; its `component` method is the function component.
export class ViewportShapeUtil extends ShapeUtil<ViewportShape> {
  static override type = viewportShapeType;

  static override props = { index: T.number, w: T.number, h: T.number };

  override getDefaultProps(): ViewportShape[`props`] {
    return { index: 0, w: 600, h: 200 };
  }

  override getGeometry(shape: ViewportShape): Geometry2d {
    // The name is drawn at one size on screen, so in the canvas's coordinates its height depends on the zoom, as tldraw's own frames do it.
    const height = headingHeight / this.editor.getEfficientZoomLevel();
    return new Group2d({
      children: [
        new Rectangle2d({
          width: shape.props.w,
          height: shape.props.h,
          isFilled: true
        }),
        new Rectangle2d({
          y: -height,
          width: shape.props.w,
          height,
          isFilled: true,
          isLabel: true,
          excludeFromShapeBounds: true
        })
      ]
    });
  }

  override component(shape: ViewportShape): ReactElement {
    return <Frame shape={shape} />;
  }

  override getIndicatorPath(shape: ViewportShape): Path2D {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);
    return path;
  }

  override isFrameLike(): boolean {
    return true;
  }

  override canResize(): boolean {
    return false;
  }

  override hideResizeHandles(): boolean {
    return true;
  }

  override hideRotateHandle(): boolean {
    return true;
  }

  override canEdit(): boolean {
    return false;
  }

  override canBind(): boolean {
    return false;
  }

  override canCull(): boolean {
    return false;
  }

  override canCrop(): boolean {
    return false;
  }
}
