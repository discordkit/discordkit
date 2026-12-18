import { createContext, useContext } from "react";
import type { AssetUrl } from "../../react/SceneContext.js";
import type { Inspect } from "../../react/Inspect.js";
import type { Scene } from "../../scene.js";
import type { ResolvedViewport } from "../../viewport.js";
import type { FramePlays } from "./framePlay.js";

/**
 * What every frame on the canvas draws from. tldraw renders each frame's shape inside its own editor, which sits inside Studio's React tree, so the frames read Studio's state through this context rather than through the shapes' records, which hold only what tldraw needs (the viewport's index and the frame's size).
 */
export interface CanvasState {
  /** The scene to draw, or undefined when there has never been one that reads. */
  scene: Scene | undefined;
  /** Each viewport of the scene, worked out, by index. */
  viewports: readonly ResolvedViewport[];
  assetUrl: AssetUrl;
  inspect: Inspect;
  /** Why the scene cannot be drawn, when lint already knows; it is then not drawn (see `DrawBoundary`). */
  refusal: string | undefined;
  onProblem: (message: string | undefined) => void;
  /** A tree node's name and summary as the Layers tree shows them ("Collapsible Item · Balance"), for the highlight's label. */
  nameOf: (id: string) => string | undefined;
  /** The selected component's tree id, highlighted in every frame. */
  selected: string | undefined;
  /** Selects a component, from a click on what it draws in any frame. */
  onSelect: (id: string) => void;
  /** Whether a press in a frame picks what it draws (the select tool) rather than panning (the hand tool). A playing frame never picks. */
  picking: boolean;
  /** Each frame's play state, by its viewport's index (see `framePlay.ts`). */
  plays: FramePlays;
  /** Play pressed on a frame: it plays, or stops where it is. */
  onTogglePlay: (index: number) => void;
  /** Reset pressed on a frame: it returns to what the scene describes. */
  onResetPlay: (index: number) => void;
}

export const CanvasContext = createContext<CanvasState | null>(null);

export const useCanvasState = (): CanvasState => {
  const state = useContext(CanvasContext);
  if (state === null) {
    throw new Error(
      `A frame was drawn outside Studio's canvas, which gives it the scene to draw. Render frames only through the canvas's shape.`
    );
  }
  return state;
};
