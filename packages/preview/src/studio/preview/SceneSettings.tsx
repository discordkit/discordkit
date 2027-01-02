import { memo, useId, type ReactElement } from "react";
import type { InputKind } from "../../scene/intake.js";
import {
  defaultLocale,
  defaultNow,
  defaultTheme,
  defaultTimeZone,
  type Scene as SceneData,
  type Theme
} from "../../scene.js";
import type { SceneViewport } from "../../viewport.js";
import {
  ComboField,
  SegmentedField,
  SelectField,
  ToggleField,
  TextInputField
} from "../controls/Fields.js";
import { QuietButton } from "../controls/Buttons.js";
import { ConvertToScene } from "../editor/ConvertToScene.js";
import {
  localeOptions,
  noOpenSelect,
  openSelectValue,
  stringSelectOptions,
  themeOptions,
  timeZoneOptions
} from "./viewOptions.js";
import styles from "./SceneSettings.module.css";

/** A view setting the Design panel changes: a scene field, or which select is open. */
export type ViewChange =
  | { field: `theme`; value: Theme }
  | { field: `viewports`; value: SceneViewport[] }
  | { field: `locale` | `timeZone` | `now`; value: string }
  | { field: `revealSpoilers` | `expandCollapsibles`; value: boolean }
  | { field: `openSelect`; value: string };

const kindNames: Record<Exclude<InputKind, `scene` | `unknown`>, string> = {
  message: `a message payload`,
  modal: `a modal`,
  components: `an array of components`,
  component: `one component`
};

/** Why a view setting is not written to a file of this kind, or undefined for a scene file, which keeps them. */
export const notSavedNote = (
  kind: InputKind | undefined,
  what: string
): string | undefined =>
  kind === undefined || kind === `scene` || kind === `unknown`
    ? undefined
    : `Not written to the file: it holds ${kindNames[kind]}, which has no place for ${what}. To keep them, convert it to a scene from the scene settings (select nothing to see them).`;

const zones = timeZoneOptions();

export interface SceneSettingsProps {
  /** The scene to draw, or undefined when there has never been one that reads. */
  scene: SceneData | undefined;
  /** What the file holds. Only a scene file has a place for view settings. */
  kind: InputKind | undefined;
  onChange: (change: ViewChange) => void;
  /** Why the controls are off, when they are. */
  disabledReason: string | undefined;
  /** Lint's message for a view setting's field, if any. */
  fieldError: (field: `locale` | `timeZone` | `now`) => string | undefined;
  /** Shown when the scene on the canvas is not the pane's text: it does not parse, or a conflict is showing the file's. */
  staleNote: string | undefined;
  /** The file's name, for the conversion's dialog. */
  fileName: string;
  /** Rewrites a bare payload as a scene, so these settings have somewhere to be saved. */
  onConvertToScene: () => void;
  /** The frames' names, in the scene's order. */
  frames: readonly string[];
  /** Selects the frame at `index`, showing its properties. */
  onSelectFrame: (index: number) => void;
}

/**
 * The scene's own settings, which every frame shares: theme, language, time zone, clock, and the states the scene draws (spoilers revealed, collapsibles expanded, a select open). The Design panel shows them when nothing is selected, as Figma shows a page's properties.
 */
export const SceneSettings = memo(
  ({
    scene,
    kind,
    onChange,
    disabledReason,
    fieldError,
    staleNote,
    fileName,
    onConvertToScene,
    frames,
    onSelectFrame
  }: SceneSettingsProps): ReactElement => {
    const headingId = useId();
    const framesId = useId();
    const disabled = disabledReason !== undefined || scene === undefined;
    const theme = scene?.theme ?? defaultTheme;
    const selects = scene === undefined ? [] : stringSelectOptions(scene);

    return (
      <section className={styles.pane} aria-labelledby={headingId}>
        <h3 id={headingId} className={styles.heading}>
          Scene
        </h3>
        <p className={styles.hint}>
          Shared by every frame. Select a component or a frame for its own
          properties.
        </p>
        {/* The keyboard's way to a frame's properties, which on the canvas are reached by its name. */}
        <div className={styles.frames}>
          <h4 id={framesId} className={styles.subheading}>
            Viewports
          </h4>
          <ul className={styles.frameList} aria-labelledby={framesId}>
            {frames.map((name, index) => (
              // The scene's order is the frames' identity: two frames can show one device.
              // oxlint-disable-next-line react/no-array-index-key
              <li key={index}>
                <QuietButton onPress={() => onSelectFrame(index)}>
                  {name}
                </QuietButton>
              </li>
            ))}
          </ul>
        </div>
        <fieldset className={styles.controls}>
          <legend className={styles.visuallyHidden}>
            Preview settings, shared by every viewport
          </legend>
          <SegmentedField
            label="Discord theme"
            value={theme}
            options={themeOptions}
            onChange={(value) => onChange({ field: `theme`, value })}
            isDisabled={disabled}
          />
          <ComboField
            label="Locale"
            value={scene?.locale ?? defaultLocale}
            options={localeOptions}
            onCommit={(value) => onChange({ field: `locale`, value })}
            isDisabled={disabled}
            error={fieldError(`locale`)}
            width={11}
          />
          <ComboField
            label="Time zone"
            value={scene?.timeZone ?? defaultTimeZone}
            options={zones}
            onCommit={(value) => onChange({ field: `timeZone`, value })}
            isDisabled={disabled}
            error={fieldError(`timeZone`)}
            width={18}
          />
          <TextInputField
            label="Clock (now)"
            value={scene?.now ?? defaultNow}
            onCommit={(value) => onChange({ field: `now`, value })}
            isDisabled={disabled}
            error={fieldError(`now`)}
            width={18}
          />
          <ToggleField
            label="Reveal spoilers"
            isSelected={scene?.revealSpoilers ?? false}
            onChange={(value) => onChange({ field: `revealSpoilers`, value })}
            isDisabled={disabled}
          />
          <ToggleField
            label="Expand collapsibles"
            isSelected={scene?.expandCollapsibles ?? false}
            onChange={(value) =>
              onChange({ field: `expandCollapsibles`, value })
            }
            isDisabled={disabled}
          />
          {selects.length === 0 || scene === undefined ? null : (
            <SelectField
              label="Open select"
              value={openSelectValue(scene)}
              options={[
                { id: noOpenSelect, label: `None (all closed)` },
                ...selects
              ]}
              onChange={(value) => onChange({ field: `openSelect`, value })}
              isDisabled={disabled}
            />
          )}
        </fieldset>
        {disabledReason === undefined ? null : (
          <p className={styles.note}>{disabledReason}</p>
        )}
        {kind === undefined || kind === `scene` || kind === `unknown` ? null : (
          <div className={styles.convert}>
            <p className={styles.note}>
              Not written to the file: it holds {kindNames[kind]}, which has no
              place for these settings. To keep them, make it a scene,{" "}
              <code>{`{ "messages": [{ "payload": … }] }`}</code>.
            </p>
            <ConvertToScene
              fileKind={kind}
              fileName={fileName}
              onConvert={onConvertToScene}
              isDisabled={disabled}
            />
          </div>
        )}
        {staleNote === undefined ? null : (
          <p className={styles.staleNote}>{staleNote}</p>
        )}
      </section>
    );
  }
);
