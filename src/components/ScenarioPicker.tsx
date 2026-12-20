import type { CSSProperties } from "react";
import { SCENARIOS } from "../data";
import { translate, type TranslationKey } from "../i18n";
import type { Language, ScenarioId } from "../types";

interface ScenarioPickerProps {
  selected: ScenarioId;
  language: Language;
  progress: Record<ScenarioId, number>;
  onSelect: (id: ScenarioId) => void;
  onClose: () => void;
}

export function ScenarioPicker({ selected, language, progress, onSelect, onClose }: ScenarioPickerProps) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="scenario-dialog" role="dialog" aria-modal="true" aria-labelledby="scenario-dialog-title">
        <div className="dialog-heading">
          <div>
            <p className="dialog-kicker">{translate(language, "chooseScenario")}</p>
            <h2 id="scenario-dialog-title">{translate(language, "scenarioSelection")}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label={translate(language, "close")}>×</button>
        </div>
        <div className="scenario-grid">
          {SCENARIOS.map((scenario) => {
            const progressPercent = Math.min(100, Math.round((progress[scenario.id] / 1200) * 100));
            return (
              <button
                className={`scenario-card${selected === scenario.id ? " is-selected" : ""}`}
                style={{ "--scenario-accent": scenario.accent } as CSSProperties}
                key={scenario.id}
                type="button"
                onClick={() => onSelect(scenario.id)}
                aria-pressed={selected === scenario.id}
              >
                <span className={`scenario-preview preview-${scenario.id}`} aria-hidden="true">
                  <span className="preview-symbol">{scenario.icon}</span>
                  <span className="preview-orbit orbit-a" />
                  <span className="preview-orbit orbit-b" />
                </span>
                <span className="scenario-card-body">
                  <span className="scenario-subject">{translate(language, scenario.subjectKey as TranslationKey)}</span>
                  <strong>{translate(language, scenario.nameKey as TranslationKey)}</strong>
                  <span className="scenario-description">{translate(language, scenario.descriptionKey as TranslationKey)}</span>
                  <span className="scenario-progress"><span style={{ width: `${progressPercent}%` }} /></span>
                </span>
                {selected === scenario.id && <span className="selected-check" aria-label="Selected">✓</span>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
