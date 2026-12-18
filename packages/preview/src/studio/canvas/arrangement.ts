import { isObject } from "@discordkit/core/utils/isObject";

/**
 * Where the frames sit on the canvas and where the camera looks: the editor's arrangement, kept in the browser per file and never written to the scene (§12h). The scene owns which viewports exist; this only remembers where a person put them.
 *
 * Viewports have no id of their own in the scene, so a frame is known by its index in `viewports`. A frame nobody has moved has no entry and is laid out in the row; one that was moved keeps the place it was moved to.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Camera extends Point {
  z: number;
}

export interface Arrangement {
  /** Where each moved frame's top-left corner is, on the canvas, by the viewport's index. */
  frames: Record<number, Point>;
  camera?: Camera;
}

/** The room between frames in the row, in canvas pixels: enough for each frame's name to read as its own. */
export const frameGap = 64;

const empty = (): Arrangement => ({ frames: {} });

const isNumber = (value: unknown): value is number =>
  typeof value === `number` && Number.isFinite(value);

const isPoint = (value: unknown): value is Point =>
  isObject(value) && isNumber(value.x) && isNumber(value.y);

/** Reads a stored arrangement, keeping only what is well formed: storage is shared with anything else on the origin, and an older Studio may have written it. */
export const readArrangement = (text: string | null): Arrangement => {
  if (text === null) return empty();
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return empty();
  }
  if (!isObject(value)) return empty();
  const { frames, camera } = value;
  const result = empty();
  if (isObject(frames)) {
    for (const [key, point] of Object.entries(frames)) {
      const index = Number(key);
      if (Number.isInteger(index) && index >= 0 && isPoint(point)) {
        result.frames[index] = { x: point.x, y: point.y };
      }
    }
  }
  if (
    isObject(camera) &&
    isPoint(camera) &&
    isNumber(camera.z) &&
    camera.z > 0
  ) {
    result.camera = { x: camera.x, y: camera.y, z: camera.z };
  }
  return result;
};

/** Where each frame goes: a moved frame where it was put, the others in a row from the left with their tops level, each after the room the frames before it take (moved or not, so a frame keeps its place in the row when another is dragged away). */
export const framePositions = (
  widths: readonly number[],
  arrangement: Arrangement
): Point[] => {
  let x = 0;
  return widths.map((width, index) => {
    const at = arrangement.frames[index] ?? { x, y: 0 };
    x += width + frameGap;
    return at;
  });
};

/** The arrangement after the viewport at `index` was removed: the frames after it move down one index, so each keeps the place it had. */
export const withoutFrame = (
  arrangement: Arrangement,
  index: number
): Arrangement => {
  const frames: Record<number, Point> = {};
  for (const [key, point] of Object.entries(arrangement.frames)) {
    const at = Number(key);
    if (at < index) frames[at] = point;
    else if (at > index) frames[at - 1] = point;
  }
  return { ...arrangement, frames };
};

/** The arrangement with the frame at `index` put at `point`. */
export const withFrameAt = (
  arrangement: Arrangement,
  index: number,
  point: Point
): Arrangement => ({
  ...arrangement,
  frames: { ...arrangement.frames, [index]: point }
});

/** Where a file's arrangement is kept in the browser's storage: by the file's path, or the draft's own key. */
export const arrangementKey = (file: string | undefined): string =>
  `discordkit-preview:canvas:${file ?? `draft`}`;

/** The arrangement kept for `key`, or an empty one when there is none or storage cannot be read (blocked, or full of something else). */
export const loadArrangement = (key: string): Arrangement => {
  try {
    return readArrangement(localStorage.getItem(key));
  } catch {
    return empty();
  }
};

/** Keeps the arrangement for `key`. Where storage refuses, the canvas still works and only forgets its arrangement on reload, which is not worth interrupting anyone for. */
export const saveArrangement = (
  key: string,
  arrangement: Arrangement
): void => {
  try {
    localStorage.setItem(key, JSON.stringify(arrangement));
  } catch {
    // Kept for this page only.
  }
};
