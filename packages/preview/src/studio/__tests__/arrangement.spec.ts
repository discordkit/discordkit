import { describe, expect, it } from "vite-plus/test";
import {
  arrangementKey,
  frameGap,
  framePositions,
  readArrangement,
  withFrameAt,
  withoutFrame
} from "../canvas/arrangement.js";

/**
 * Where the canvas puts frames. A person relies on: frames they never moved lining up in a row with their tops level, so they compare line by line; a frame they moved staying where they put it, also when a viewport before it is removed; and nothing they did on the canvas ever reaching the scene, which is why this lives in browser storage under a key of its own per file.
 */

describe(`the canvas's arrangement`, () => {
  it(`lays frames nobody moved in a row from the left, tops level, each after the one before and a gap`, () => {
    expect(framePositions([732, 393, 412], { frames: {} })).toStrictEqual([
      { x: 0, y: 0 },
      { x: 732 + frameGap, y: 0 },
      { x: 732 + frameGap + 393 + frameGap, y: 0 }
    ]);
  });

  it(`keeps a moved frame where it was put, and leaves the others where the row puts them, so moving one never shuffles the rest`, () => {
    const moved = withFrameAt({ frames: {} }, 0, { x: -500, y: 300 });
    expect(framePositions([732, 393], moved)).toStrictEqual([
      { x: -500, y: 300 },
      { x: 732 + frameGap, y: 0 }
    ]);
  });

  it(`moves later frames' places down one index when a viewport is removed, so each frame keeps the place it had`, () => {
    const arrangement = {
      frames: { 0: { x: 1, y: 1 }, 2: { x: 2, y: 2 }, 3: { x: 3, y: 3 } },
      camera: { x: 0, y: 0, z: 1 }
    };
    expect(withoutFrame(arrangement, 1)).toStrictEqual({
      frames: { 0: { x: 1, y: 1 }, 1: { x: 2, y: 2 }, 2: { x: 3, y: 3 } },
      camera: { x: 0, y: 0, z: 1 }
    });
    // The removed frame's own place goes with it.
    expect(withoutFrame(arrangement, 2).frames).toStrictEqual({
      0: { x: 1, y: 1 },
      2: { x: 3, y: 3 }
    });
  });

  it(`reads only what is well formed, since storage is shared with everything else on the origin`, () => {
    expect(readArrangement(null)).toStrictEqual({ frames: {} });
    expect(readArrangement(`not json`)).toStrictEqual({ frames: {} });
    expect(
      readArrangement(
        JSON.stringify({
          frames: {
            0: { x: 5, y: 6 },
            "-1": { x: 1, y: 1 },
            a: { x: 1, y: 1 },
            2: { x: `1`, y: 1 }
          },
          camera: { x: 1, y: 2, z: 0 }
        })
      )
    ).toStrictEqual({ frames: { 0: { x: 5, y: 6 } } });
    expect(
      readArrangement(
        JSON.stringify({ frames: {}, camera: { x: 1, y: 2, z: 0.5 } })
      )
    ).toStrictEqual({ frames: {}, camera: { x: 1, y: 2, z: 0.5 } });
  });

  it(`keeps each file's arrangement apart, and the draft's apart from every file's`, () => {
    expect(arrangementKey(`/work/a.json`)).not.toBe(
      arrangementKey(`/work/b.json`)
    );
    expect(arrangementKey(undefined)).toBe(`discordkit-preview:canvas:draft`);
  });
});
