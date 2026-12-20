import { SCENARIOS } from "../data";
import { translate, type TranslationKey } from "../i18n";
import type { Language, ScenarioId } from "../types";

interface SessionReportProps {
  scenario: ScenarioId;
  language: Language;
  elapsedSeconds: number;
  withinTargetSeconds: number;
  milestones: number;
  progressSeconds: number;
  onClose: () => void;
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return remaining ? `${minutes}m ${remaining}s` : `${minutes}m`;
}

export function SessionReport({ scenario, language, elapsedSeconds, withinTargetSeconds, milestones, progressSeconds, onClose }: SessionReportProps) {
  const meta = SCENARIOS.find((item) => item.id === scenario);
  const percent = elapsedSeconds === 0 ? 0 : Math.round((withinTargetSeconds / elapsedSeconds) * 100);
  const scenarioName = meta ? translate(language, meta.nameKey as TranslationKey) : "";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="small-dialog report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div className="report-icon" aria-hidden="true">✦</div>
        <p className="dialog-kicker">{scenarioName}</p>
        <h2 id="report-title">{translate(language, "sessionComplete")}</h2>
        <p className="dialog-copy">{translate(language, "reportSummary")}</p>
        <div className="report-stats">
          <div><strong>{formatDuration(elapsedSeconds)}</strong><span>{translate(language, "sessionTime")}</span></div>
          <div><strong>{percent}%</strong><span>{translate(language, "withinTargetPercent")}</span></div>
          <div><strong>{milestones}</strong><span>{translate(language, "discoveries")}</span></div>
          <div><strong>{Math.min(100, Math.round(progressSeconds / 1200 * 100))}%</strong><span>{translate(language, "totalProgress")}</span></div>
        </div>
        <button className="primary-button report-close" type="button" onClick={onClose}>{translate(language, "close")}</button>
      </section>
    </div>
  );
}
