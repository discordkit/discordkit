import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ReactElement
} from "react";
import { ToggleButton } from "react-aria-components";
import { fidelitySummary, viewportFidelity } from "../../parts.js";
import type { Scene as SceneData } from "../../scene.js";
import {
  isDeviceViewport,
  type ResolvedViewport,
  type SceneViewport
} from "../../viewport.js";
import { QuietButton } from "../controls/Buttons.js";
import buttons from "../controls/Buttons.module.css";
import { NumberInputField, ToggleField } from "../controls/Fields.js";
import {
  PlayIcon,
  RemoveIcon,
  ResetIcon,
  StopIcon
} from "../controls/icons.js";
import type { FramePlay } from "../canvas/framePlay.js";
import { DeviceChooser } from "./DeviceChooser.js";
import { chooserKey, chooseViewport } from "./viewOptions.js";
import styles from "./FrameProperties.module.css";

export interface FramePropertiesProps {
  viewport: SceneViewport;
  resolved: ResolvedViewport;
  /** The scene the frame draws, for its report of which parts nobody has seen on its platform. */
  scene: SceneData | undefined;
  onChange: (viewport: SceneViewport) => void;
  /** Absent when this is the only viewport, which cannot be removed. */
  onRemove: (() => void) | undefined;
  isDisabled: boolean;
  /** Why a change here is not written to the file, when the file has no place for viewports. */
  notSaved: string | undefined;
  /** The frame's play state, once it has been played. */
  play: FramePlay | undefined;
  onTogglePlay: () => void;
  onResetPlay: () => void;
}

/**
 * A selected frame's properties in the Design panel (with, after its own controls and caption, Play and Reset, the same as in the frame's header, so a frame can be played and stopped without a pointer): its device chooser, a width for a free width, the member list for a desktop window, a caption saying what is drawn, and the notes that used to sit above each drawing: for a device drawn with a layout that is not its own, that it is not the app; for an iPhone, which parts of this scene have not been seen in the app, or that every part has; the drawing's limits, and where a phone's first screen ends.
 */
export const FrameProperties = memo(
  ({
    viewport,
    resolved,
    scene,
    onChange,
    onRemove,
    isDisabled,
    notSaved,
    play,
    onTogglePlay,
    onResetPlay
  }: FramePropertiesProps): ReactElement => {
    const playing = play?.playing === true;
    const headingId = useId();
    const headingRef = useRef<HTMLHeadingElement>(null);
    const fold = resolved.visibleChat?.height;
    // Shown by a control that is gone now (a viewport's button in the scene settings), the properties take the focus it had, so the keyboard carries on from their heading rather than the top of the page. Shown from the canvas, the canvas keeps it.
    useEffect(() => {
      const active = document.activeElement;
      if (active === null || active === document.body) {
        headingRef.current?.focus();
      }
    }, []);
    // Which parts of this scene the viewport draws from rules nobody has seen on its platform. A scene that cannot be read (a timestamp that is not a date) has none to report; the frame says why it cannot be drawn.
    const fidelity = useMemo(() => {
      if (scene === undefined) return null;
      try {
        const found = viewportFidelity(scene, resolved);
        return { ...found, summary: fidelitySummary(found, resolved) };
      } catch {
        return null;
      }
    }, [scene, resolved]);

    const screen =
      resolved.screen === null
        ? ``
        : `${String(resolved.screen.width)} × ${String(resolved.screen.height)} · ${String(resolved.pixelRatio)}x · `;
    return (
      <section
        className={styles.panel}
        aria-labelledby={headingId}
        data-testid="frame-properties"
      >
        <div className={styles.titleRow}>
          <h3
            ref={headingRef}
            id={headingId}
            className={styles.heading}
            tabIndex={-1}
          >
            {`${resolved.name} viewport`}
          </h3>
          {onRemove === undefined ? null : (
            <QuietButton
              aria-label={`Remove the ${resolved.name} viewport`}
              onPress={onRemove}
              isDisabled={isDisabled}
            >
              <RemoveIcon className={buttons.icon} />
            </QuietButton>
          )}
        </div>
        <div className={styles.controls}>
          <DeviceChooser
            value={chooserKey(viewport)}
            onChange={(key) => onChange(chooseViewport(viewport, key))}
            isDisabled={isDisabled}
          />
          {isDeviceViewport(viewport) ? null : (
            <NumberInputField
              label="Width (px)"
              value={viewport.width}
              minValue={1}
              maxValue={4096}
              width={4}
              onChange={(width) => onChange({ width })}
              isDisabled={isDisabled}
            />
          )}
          {resolved.memberList === null ? null : (
            <ToggleField
              label="Member list"
              isSelected={resolved.memberList}
              onChange={(memberList) =>
                onChange(
                  isDeviceViewport(viewport)
                    ? { device: viewport.device, memberList }
                    : viewport
                )
              }
              isDisabled={isDisabled}
            />
          )}
        </div>
        {notSaved === undefined ? null : (
          <p className={styles.note}>{notSaved}</p>
        )}
        <p className={styles.caption}>
          {screen}
          {String(resolved.chatWidth)} px chat
          {resolved.memberList === null
            ? ``
            : ` · member list ${resolved.memberList ? `open` : `closed`}`}
        </p>
        <div className={styles.play}>
          <ToggleButton
            className={buttons.toggle}
            aria-label={`Play the ${resolved.name} viewport`}
            isSelected={playing}
            onChange={onTogglePlay}
          >
            {playing ? (
              <StopIcon className={buttons.icon} />
            ) : (
              <PlayIcon className={buttons.icon} />
            )}
            Play
          </ToggleButton>
          <QuietButton
            aria-label={`Reset the ${resolved.name} viewport`}
            isDisabled={play === undefined}
            onPress={onResetPlay}
          >
            <ResetIcon className={buttons.icon} />
            Reset
          </QuietButton>
        </div>
        <p className={styles.limit} data-testid="frame-play-state">
          {playing
            ? `Playing: what the frame draws takes the pointer and the keyboard, as in Discord. On the canvas, Tab from the frame's Play button moves into it. Nothing played is written to the file.`
            : play === undefined
              ? `Still: a click in the frame picks a component. Play it to open menus, selects and collapsible items, and type into a modal, as in Discord.`
              : `Stopped where it was left. Reset returns it to what the scene describes.`}
        </p>
        {resolved.note === null ? null : (
          <p className={styles.note}>
            <strong>
              {resolved.layout === resolved.requestedLayout
                ? `Not measured on this device.`
                : `Web layout, not the app.`}
            </strong>{" "}
            {resolved.note}
          </p>
        )}
        {fidelity === null ||
        fidelity.summary === null ||
        !resolved.calibrated ? null : (
          <p
            className={
              fidelity.unobserved.length === 0 ? styles.checked : styles.note
            }
            data-testid="viewport-fidelity"
          >
            {fidelity.summary}
          </p>
        )}
        {fidelity?.limits.map((limit) => (
          <p key={limit} className={styles.limit}>
            {limit}
          </p>
        ))}
        {fold === undefined ? null : (
          <p className={styles.limit}>
            About {String(fold)} px of chat show on one screen (approximate).
            When the message is taller, marks at the sides of the drawing show
            where the screen ends.
          </p>
        )}
      </section>
    );
  }
);
