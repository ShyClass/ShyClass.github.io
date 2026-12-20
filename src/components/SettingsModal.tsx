import { useEffect, useState } from "react";
import { NOISE_MODES } from "../data";
import { translate, type TranslationKey } from "../i18n";
import type { AppSettings, AudioInputDevice } from "../types";

interface SettingsModalProps {
  settings: AppSettings;
  devices: AudioInputDevice[];
  onPatch: (patch: Partial<AppSettings>) => void;
  onCalibrate: () => void;
  onResetProgress: () => void;
  onClear: () => void;
  onClose: () => void;
}

export function SettingsModal({ settings, devices, onPatch, onCalibrate, onResetProgress, onClear, onClose }: SettingsModalProps) {
  const t = (key: TranslationKey) => translate(settings.language, key);
  const currentClass = settings.classes.find((item) => item.id === settings.activeClassId);
  const presetDurations = [15, 30, 40, 50, 60];
  const [customDuration, setCustomDuration] = useState(() => !presetDurations.includes(settings.durationMinutes));
  useEffect(() => setCustomDuration(!presetDurations.includes(settings.durationMinutes)), [settings.durationMinutes]);

  function addClass() {
    const name = window.prompt(t("classNamePrompt"));
    if (!name?.trim()) return;
    const id = `class-${Date.now()}`;
    onPatch({
      classes: [...settings.classes, { id, name: name.trim(), mode: settings.mode, target: settings.customTarget, durationMinutes: settings.durationMinutes }],
      activeClassId: id,
    });
  }

  function renameClass() {
    if (!currentClass) return;
    const name = window.prompt(t("classNamePrompt"), currentClass.name);
    if (!name?.trim()) return;
    onPatch({ classes: settings.classes.map((item) => item.id === currentClass.id ? { ...item, name: name.trim() } : item) });
  }

  function deleteClass() {
    if (!currentClass || settings.classes.length < 2 || !window.confirm(t("confirmDelete"))) return;
    const remaining = settings.classes.filter((item) => item.id !== currentClass.id);
    const next = remaining[0];
    onPatch({
      classes: remaining,
      activeClassId: next.id,
      mode: next.mode,
      customTarget: next.target,
      durationMinutes: next.durationMinutes,
    });
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="dialog-heading">
          <div>
            <p className="dialog-kicker">{t("appName")}</p>
            <h2 id="settings-title">{t("settings")}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label={t("close")}>×</button>
        </div>

        <div className="settings-scroll">
          <section className="settings-group">
            <h3>{t("audio")}</h3>
            <label className="field">
              <span>{t("microphone")}</span>
              <select value={settings.selectedDeviceId} onChange={(event) => onPatch({ selectedDeviceId: event.target.value })}>
                <option value="">{t("defaultMicrophone")}</option>
                {devices.map((device, index) => <option value={device.deviceId} key={device.deviceId || index}>{device.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t("mode")}</span>
              <select value={settings.mode} onChange={(event) => onPatch({ mode: event.target.value as AppSettings["mode"] })}>
                {NOISE_MODES.map((mode) => <option value={mode.id} key={mode.id}>{t(mode.id as TranslationKey)}</option>)}
              </select>
            </label>
            {settings.mode === "custom" && (
              <label className="range-field">
                <span>{t("customTarget")} <strong>{settings.customTarget}</strong></span>
                <input type="range" min="5" max="90" value={settings.customTarget} onChange={(event) => onPatch({ customTarget: Number(event.target.value) })}/>
                <small>{t("targetHelp")}</small>
              </label>
            )}
            <label className="range-field">
              <span>{t("sensitivity")} <strong>{settings.sensitivity.toFixed(1)}×</strong></span>
              <input type="range" min="0.5" max="2" step="0.1" value={settings.sensitivity} onChange={(event) => onPatch({ sensitivity: Number(event.target.value) })}/>
            </label>
            <label className="field">
              <span>{t("calibrate")}</span>
              <button className="secondary-button" type="button" onClick={onCalibrate}>{t("beginCalibration")}</button>
            </label>
          </section>

          <section className="settings-group">
            <h3>{t("session")}</h3>
            <label className="field">
              <span>{t("duration")}</span>
              <select
                value={customDuration ? "custom" : settings.durationMinutes}
                onChange={(event) => {
                  if (event.target.value === "custom") {
                    setCustomDuration(true);
                    onPatch({ durationMinutes: presetDurations.includes(settings.durationMinutes) ? 45 : settings.durationMinutes });
                  } else {
                    setCustomDuration(false);
                    onPatch({ durationMinutes: Number(event.target.value) });
                  }
                }}
              >
                {presetDurations.map((minutes) => <option value={minutes} key={minutes}>{minutes} {t("minutes")}</option>)}
                <option value="custom">{t("custom")}</option>
              </select>
            </label>
            {customDuration && (
              <label className="field">
                <span>{t("customMinutes")}</span>
                <input type="number" min="1" max="180" value={settings.durationMinutes} onChange={(event) => onPatch({ durationMinutes: Math.max(1, Math.min(180, Number(event.target.value) || 1)) })}/>
              </label>
            )}
            <Toggle label={t("progression")} checked={settings.progressionEnabled} onChange={(value) => onPatch({ progressionEnabled: value })}/>
            <Toggle label={t("milestones")} checked={settings.milestoneNotifications} onChange={(value) => onPatch({ milestoneNotifications: value })}/>
            <Toggle label={t("liveIndicator")} checked={settings.showVolume} onChange={(value) => onPatch({ showVolume: value })}/>
          </section>

          <section className="settings-group">
            <h3>{t("display")}</h3>
            <Toggle label={t("animations")} checked={settings.animationsEnabled} onChange={(value) => onPatch({ animationsEnabled: value })}/>
            <Toggle label={t("fullscreen")} checked={settings.fullscreenOnStart} onChange={(value) => onPatch({ fullscreenOnStart: value })}/>
            <label className="field">
              <span>{t("language")}</span>
              <select value={settings.language} onChange={(event) => onPatch({ language: event.target.value as AppSettings["language"] })}>
                <option value="en">English</option><option value="pl">Polski</option><option value="es">Español</option><option value="fr">Français</option>
              </select>
            </label>
          </section>

          <section className="settings-group">
            <h3>{t("classes")}</h3>
            <div className="class-actions">
              <span>{currentClass?.name ?? t("defaultClass")}</span>
              <button type="button" className="text-button" onClick={addClass}>{t("add")}</button>
              <button type="button" className="text-button" onClick={renameClass}>{t("rename")}</button>
              <button type="button" className="text-button danger-text" onClick={deleteClass} disabled={settings.classes.length < 2}>{t("delete")}</button>
            </div>
          </section>

          <section className="settings-group privacy-group">
            <h3>{t("privacyHeading")}</h3>
            <p>{t("privacy")}</p>
          </section>
        </div>

        <div className="settings-footer">
          <button className="text-button danger-text" type="button" onClick={onResetProgress}>{t("reset")}</button>
          <button className="text-button danger-text" type="button" onClick={onClear}>{t("clearData")}</button>
          <button className="primary-button compact" type="button" onClick={onClose}>{t("save")}</button>
        </div>
      </section>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)}/>
      <span className="toggle-visual" aria-hidden="true"/>
    </label>
  );
}
