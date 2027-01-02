import { useCallback, useMemo } from "react";
import type { Inspect } from "../../react/Inspect.js";
import type { Scene } from "../../scene.js";
import { valueAt } from "../editor/paths.js";
import { buildTree, flatten } from "../editor/tree.js";

/** The attribute the preview's components carry, naming the tree node each was drawn from. */
export const nodeAttribute = `data-dkp-node`;

/**
 * Which object in the scene each drawn element came from, for selecting by clicking: every message, embed and component, by the tree's id for it. The preview's components ask for it through `InspectContext` and mark their outermost element; nothing is marked for anyone else (see `react/Inspect.ts`). One map serves every frame, since they draw the same scene.
 */
export const useInspect = (scene: Scene | undefined): Inspect => {
  const ids = useMemo(() => {
    const map = new WeakMap<object, string>();
    if (scene === undefined) return map;
    for (const node of flatten(buildTree(scene))) {
      const value = valueAt(scene, node.path);
      if (typeof value === `object` && value !== null) map.set(value, node.id);
    }
    return map;
  }, [scene]);
  return useCallback(
    (node: object) => {
      const id = ids.get(node);
      return id === undefined ? undefined : { [nodeAttribute]: id };
    },
    [ids]
  );
};

/** The node id under a click (or the pointer) in a frame, if it landed on something the tree has. */
export const clickedNode = (target: EventTarget | null): string | undefined =>
  (target instanceof Element
    ? target
        .closest<HTMLElement>(`[${nodeAttribute}]`)
        ?.getAttribute(nodeAttribute)
    : undefined) ?? undefined;
