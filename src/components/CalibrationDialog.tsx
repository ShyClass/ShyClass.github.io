import { translate } from "../i18n";
import type { Language } from "../types";

export type CalibrationStage = "quiet" | "talking" | "review" | "failed";

interface CalibrationDialogProps {
  stage: CalibrationStage;
  remaining: number;
  recommended: number | null;
  language: Language;
  onCancel: () => void;
  onAccept: () => void;
  onRetry: () => void;
}

export function CalibrationDialog({ stage, remaining, recommended, language, onCancel, onAccept, onRetry }: CalibrationDialogProps) {
  const progress = stage === "quiet" ? (5 - remaining) / 10 : stage === "talking" ? (5 + 5 - remaining) / 10 : 1;
  const heading = stage === "quiet"
    ? translate(language, "calibrationStageQuiet")
    : stage === "talking"
      ? translate(language, "calibrationStageTalking")
      : stage === "review"
        ? translate(language, "calibrationReview")
        : translate(language, "calibrationFailed");
  const instruction = stage === "quiet"
    ? translate(language, "calibrationQuiet")
    : stage === "talking"
      ? translate(language, "calibrationTalking")
      : stage === "review"
        ? `${translate(language, "calibrationDone")}: ${recommended ?? 0}`
        : translate(language, "calibrationFailed");

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="small-dialog calibration-dialog" role="dialog" aria-modal="true" aria-labelledby="calibration-title">
        <p className="dialog-kicker">{translate(language, "calibrationTitle")}</p>
        <h2 id="calibration-title">{heading}</h2>
        <p className="dialog-copy">{instruction}</p>
        {(stage === "quiet" || stage === "talking") && (
          <>
            <div className="calibration-count">{Math.ceil(remaining)}</div>
            <div className="calibration-progress"><span style={{ width: `${Math.min(100, progress * 100)}%` }}/></div>
          </>
        )}
        {stage === "review" && <div className="recommended-value">{recommended}<small> / 100</small></div>}
        <div className="dialog-actions">
          <button className="secondary-button" type="button" onClick={onCancel}>{translate(language, "cancelCalibration")}</button>
          {stage === "review" && <button className="primary-button" type="button" onClick={onAccept}>{translate(language, "useRecommended")}</button>}
          {stage === "failed" && <button className="primary-button" type="button" onClick={onRetry}>{translate(language, "beginCalibration")}</button>}
        </div>
      </section>
    </div>
  );
}
