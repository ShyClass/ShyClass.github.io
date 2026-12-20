import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, getModeTarget, MILESTONE_AT } from "./data";
import { INITIAL_NOISE_MEMORY, updateNoiseState } from "./audio/noiseState";
import { CalibrationDialog, type CalibrationStage } from "./components/CalibrationDialog";
import { CreatorClassModal } from "./components/CreatorClassModal";
import { ScenarioPicker } from "./components/ScenarioPicker";
import { ScenarioScene } from "./components/ScenarioScene";
import { SessionReport } from "./components/SessionReport";
import { SettingsModal } from "./components/SettingsModal";
import { translate } from "./i18n";
import { clearSettings, loadSettings, saveSettings } from "./storage";
import { useNoiseMonitoring } from "./hooks/useNoiseMonitoring";
import type { AppSettings, NoiseState } from "./types";
import pinkTulip from "../Pink Tulipt (1).png";

const SCENARIO = "savanna";
const PROGRESSION_GOAL_SECONDS = 1200;

type IconName = "creator" | "class" | "reset" | "pause" | "play" | "settings" | "landscape";

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    creator: <><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z" /><path d="M19 3v4M17 5h4" /></>,
    class: <><circle cx="9" cy="8" r="3" /><path d="M3 19v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" /></>,
    reset: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5" /></>,
    pause: <><path d="M8 5v14M16 5v14" /></>,
    play: <path d="m8 5 11 7-11 7z" />,
    settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="m19.4 15 .1.1 1.1.9-1 1.8-1.4-.5a8 8 0 0 1-1.6.9l-.3 1.5h-2.1l-.3-1.5a8 8 0 0 1-1.6-.9l-1.4.5-1-1.8 1.1-.9a7 7 0 0 1 0-1.8l-1.1-.9 1-1.8 1.4.5a8 8 0 0 1 1.6-.9l.3-1.5h2.1l.3 1.5a8 8 0 0 1 1.6.9l1.4-.5 1 1.8-1.1.9a7 7 0 0 1-.1 1.8Z" transform="translate(-1 -1) scale(.95)" /></>,
    landscape: <><path d="M3 18 9 9l4 5 3-4 5 8H3Z" /><circle cx="17" cy="7" r="2" /></>,
  };

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...loadSettings(),
    selectedScenario: SCENARIO,
  }));
  const [noiseState, setNoiseState] = useState<NoiseState>("ideal");
  const [storageWarning, setStorageWarning] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [creatorClassOpen, setCreatorClassOpen] = useState(false);
  const [creatorClassTab, setCreatorClassTab] = useState<"creator" | "class">("creator");
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [withinTargetSeconds, setWithinTargetSeconds] = useState(0);
  const [calibrationStage, setCalibrationStage] = useState<CalibrationStage | null>(null);
  const [calibrationRemaining, setCalibrationRemaining] = useState(5);
  const [calibrationRecommendation, setCalibrationRecommendation] = useState<number | null>(null);
  const noiseMemory = useRef(INITIAL_NOISE_MEMORY);
  const skipNextSave = useRef(false);
  const runtime = useRef({ noiseState, progressionEnabled: settings.progressionEnabled });
  const calibration = useRef({ stage: null as CalibrationStage | null, samples: [] as number[], quietAverage: 0 });
  const calibrationStartedMonitoring = useRef(false);
  const target = getModeTarget(settings.mode, settings.customTarget);
  runtime.current = { noiseState, progressionEnabled: settings.progressionEnabled };
  const t = (key: Parameters<typeof translate>[1]) => translate(settings.language, key);

  const onLevel = useCallback((volume: number, deltaSeconds: number) => {
    if (calibration.current.stage === "quiet" || calibration.current.stage === "talking") {
      calibration.current.samples.push(volume);
    }
    const updated = updateNoiseState(noiseMemory.current, {
      volume,
      target,
      sensitivity: settings.sensitivity,
      deltaSeconds,
    });
    noiseMemory.current = updated;
    setNoiseState((previous) => previous === updated.state ? previous : updated.state);
  }, [settings.sensitivity, target]);

  const monitor = useNoiseMonitoring({ onLevel });
  const progressSeconds = settings.progressByScenario[SCENARIO] ?? 0;
  const progress = Math.min(1, progressSeconds / PROGRESSION_GOAL_SECONDS);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    setStorageWarning(!saveSettings(settings));
  }, [settings]);

  useEffect(() => {
    if (monitor.status !== "active") return;
    const timer = window.setInterval(() => {
      const current = runtime.current;
      if (!current.progressionEnabled || (current.noiseState !== "ideal" && current.noiseState !== "appropriate")) return;
      setSettings((previous) => ({
        ...previous,
        progressByScenario: {
          ...previous.progressByScenario,
          [SCENARIO]: (previous.progressByScenario[SCENARIO] ?? 0) + 1,
        },
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [monitor.status]);

  useEffect(() => {
    if (monitor.status !== "active") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((previous) => previous + 1);
      if (runtime.current.noiseState === "ideal" || runtime.current.noiseState === "appropriate") {
        setWithinTargetSeconds((previous) => previous + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [monitor.status]);

  useEffect(() => {
    if (monitor.status === "active" && elapsedSeconds >= settings.durationMinutes * 60) {
      monitor.stop();
      setReportOpen(true);
    }
  }, [elapsedSeconds, monitor.status, monitor.stop, settings.durationMinutes]);

  useEffect(() => {
    if (calibrationStage !== "quiet" && calibrationStage !== "talking") return;
    const timer = window.setInterval(() => {
      setCalibrationRemaining((previous) => {
        if (previous > 1) return previous - 1;
        const samples = calibration.current.samples;
        const average = samples.length ? samples.reduce((sum, level) => sum + level, 0) / samples.length : 0;
        calibration.current.samples = [];
        if (calibration.current.stage === "quiet") {
          calibration.current.quietAverage = average;
          calibration.current.stage = "talking";
          setCalibrationStage("talking");
          return 5;
        }
        const recommendation = Math.max(5, Math.min(90, Math.round((calibration.current.quietAverage + average) / 2)));
        setCalibrationRecommendation(recommendation);
        calibration.current.stage = "review";
        setCalibrationStage("review");
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [calibrationStage]);

  const toggleMonitoring = async () => {
    if (monitor.status === "starting") return;
    if (monitor.status === "active") {
      await monitor.pause();
      return;
    }
    if (monitor.status === "paused") {
      await monitor.resume();
      return;
    }
    noiseMemory.current = INITIAL_NOISE_MEMORY;
    setNoiseState("ideal");
    await monitor.start(settings.selectedDeviceId);
  };

  const resetSession = () => {
    if (monitor.status !== "stopped" && monitor.status !== "error") monitor.stop();
    noiseMemory.current = INITIAL_NOISE_MEMORY;
    setNoiseState("ideal");
    setElapsedSeconds(0);
    setWithinTargetSeconds(0);
    setReportOpen(false);
  };

  const resetProgress = () => {
    if (!window.confirm(t("resetConfirm"))) return;
    setSettings((previous) => ({
      ...previous,
      progressByScenario: { ...previous.progressByScenario, [SCENARIO]: 0 },
    }));
    resetSession();
  };

  const clearSavedData = () => {
    if (!window.confirm(t("confirmClear"))) return;
    if (!clearSettings()) {
      setStorageWarning(true);
      return;
    }
    skipNextSave.current = true;
    setStorageWarning(false);
    setSettings({ ...DEFAULT_SETTINGS, selectedScenario: SCENARIO });
    resetSession();
  };

  const startCalibration = async () => {
    setSettingsOpen(false);
    setCalibrationRecommendation(null);
    setCalibrationRemaining(5);
    calibration.current = { stage: "quiet", samples: [], quietAverage: 0 };
    setCalibrationStage("quiet");
    calibrationStartedMonitoring.current = monitor.status === "stopped" || monitor.status === "error";
    if (monitor.status === "paused") await monitor.resume();
    else if (calibrationStartedMonitoring.current && !(await monitor.start(settings.selectedDeviceId))) {
      calibration.current.stage = "failed";
      setCalibrationStage("failed");
    }
  };

  const finishCalibration = (accept: boolean) => {
    if (accept && calibrationRecommendation !== null) {
      setSettings((previous) => ({ ...previous, mode: "custom", customTarget: calibrationRecommendation }));
    }
    calibration.current.stage = null;
    setCalibrationStage(null);
    if (calibrationStartedMonitoring.current) monitor.stop();
    calibrationStartedMonitoring.current = false;
  };

  const announcement = monitor.error
    ?? (storageWarning
      ? t("storageError")
      : monitor.status === "starting"
        ? t("startingMonitoring")
        : monitor.status === "active"
          ? t("monitoringStarted")
          : monitor.status === "paused"
            ? t("paused")
            : t("monitoringStopped"));
  const currentClass = settings.classes.find((item) => item.id === settings.activeClassId);

  return (
    <main className="sanctuary scene-only sanctuary-hud">
      <div className="scene-art" aria-hidden="true">
        <ScenarioScene
          scenario={SCENARIO}
          noiseState={noiseState}
          progress={progress}
          animationsEnabled={settings.animationsEnabled}
        />
      </div>

      <div className="scene-top-left">
        <div className={`creator-badge${creatorOpen ? " is-open" : ""}`}>
          <button
            className="hud-button logo-button"
            type="button"
            aria-label={creatorOpen ? "Hide creator link" : "Show creator link"}
            aria-expanded={creatorOpen}
            aria-controls="creator-tooltip"
            onClick={() => setCreatorOpen((open) => !open)}
          >
            <img className="tulip-logo" src={pinkTulip} alt="" />
          </button>
          <a id="creator-tooltip" className="creator-tooltip" href="https://erkhea.github.io" target="_blank" rel="noopener noreferrer">
            Created by Erkhea
          </a>
        </div>
        <button className="hud-button class-button creator-page-button" type="button" aria-label={t("creatorTab")} aria-haspopup="dialog" aria-expanded={creatorClassOpen && creatorClassTab === "creator"} onClick={() => { setCreatorClassTab("creator"); setCreatorClassOpen(true); }}>
          <Icon name="creator" />
          <span>{t("creatorTab")}</span>
        </button>
        <button className="hud-button class-button" type="button" aria-label={`${t("class")}: ${currentClass?.name ?? t("defaultClass")}`} aria-haspopup="dialog" aria-expanded={creatorClassOpen && creatorClassTab === "class"} onClick={() => { setCreatorClassTab("class"); setCreatorClassOpen(true); }}>
          <Icon name="class" />
          <span>{t("class")}</span>
        </button>
      </div>

      {settings.showVolume && monitor.status === "active" && (
        <div className="hud-volume" aria-label={`${t("currentVolume")}: ${Math.round(monitor.volume)}`}>
          <span>{Math.round(monitor.volume)}</span>
          <div><i style={{ width: `${Math.min(100, monitor.volume)}%` }} /></div>
        </div>
      )}

      <div className="scene-bottom-center">
        <button className="pill-button" type="button" onClick={resetSession} aria-label="Reset session"><Icon name="reset" /><span>Reset</span></button>
        <button className={`pill-button${monitor.status === "active" ? " pause-button" : " resume-button"}`} type="button" onClick={() => void toggleMonitoring()} disabled={monitor.status === "starting"}>
          <Icon name={monitor.status === "active" ? "pause" : "play"} />
          <span>{monitor.status === "active" ? t("pause") : monitor.status === "paused" ? t("resume") : "Start"}</span>
        </button>
        <button className="pill-button" type="button" onClick={() => setSettingsOpen(true)}><Icon name="settings" /><span>{t("settings")}</span></button>
      </div>

      <div className="scene-bottom-left">
        <button className="hud-button" type="button" onClick={() => setScenarioOpen(true)} aria-label={t("chooseScenario")} title={t("chooseScenario")}><Icon name="landscape" /></button>
      </div>


      {monitor.error && <div className="hud-alert" role="alert">{monitor.error}</div>}
      {storageWarning && <div className="hud-alert storage-hud-alert" role="alert">{t("storageError")}</div>}
      <span className="sr-only" role="status" aria-live="polite">{announcement}</span>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          devices={monitor.devices}
          onPatch={(patch) => setSettings((previous) => ({ ...previous, ...patch }))}
          onCalibrate={() => void startCalibration()}
          onResetProgress={resetProgress}
          onClear={clearSavedData}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {creatorClassOpen && (
        <CreatorClassModal
          settings={settings}
          initialTab={creatorClassTab}
          onPatch={(patch) => setSettings((previous) => ({ ...previous, ...patch }))}
          onClose={() => setCreatorClassOpen(false)}
        />
      )}
      {scenarioOpen && (
        <ScenarioPicker
          selected={SCENARIO}
          language={settings.language}
          progress={settings.progressByScenario}
          onSelect={() => setScenarioOpen(false)}
          onClose={() => setScenarioOpen(false)}
        />
      )}
      {reportOpen && (
        <SessionReport
          scenario={SCENARIO}
          language={settings.language}
          elapsedSeconds={elapsedSeconds}
          withinTargetSeconds={withinTargetSeconds}
          milestones={MILESTONE_AT.filter((milestone) => progressSeconds >= milestone).length}
          progressSeconds={progressSeconds}
          onClose={() => setReportOpen(false)}
        />
      )}
      {calibrationStage && (
        <CalibrationDialog
          stage={calibrationStage}
          remaining={calibrationRemaining}
          recommended={calibrationRecommendation}
          language={settings.language}
          onCancel={() => finishCalibration(false)}
          onAccept={() => finishCalibration(true)}
          onRetry={() => void startCalibration()}
        />
      )}
    </main>
  );
}
