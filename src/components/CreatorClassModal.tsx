import { useState, type FormEvent } from "react";
import { AVATAR_HAIR_STYLES, exportAvatarCode, importAvatarCode, type AvatarAppearance } from "../avatar";
import { generateClassCode, isClassCloudConfigured, loadClassFromCloud, normalizeClassCode, saveClassToCloud } from "../classCloud";
import { translate, type TranslationKey } from "../i18n";
import type { AppSettings, SavedCharacter } from "../types";
import { AvatarPreview } from "./AvatarPreview";

interface CreatorClassModalProps {
  settings: AppSettings;
  onPatch: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

const appearanceFields = [
  ["hairColor", "hairColor"],
  ["eyeColor", "eyeColor"],
  ["skinColor", "skinColor"],
  ["shirtColor", "shirtColor"],
  ["trousersColor", "trousersColor"],
  ["shoesColor", "shoesColor"],
] as const;

const colorOptions: Record<Exclude<keyof AvatarAppearance, "hairStyle" | "height">, readonly string[]> = {
  hairColor: ["#4b342d", "#2d2524", "#a66c3b", "#d0a15e", "#7a5269"],
  eyeColor: ["#455d69", "#3a755a", "#4e83a6", "#80584b", "#4f374d"],
  skinColor: ["#f2c9a5", "#e8b88e", "#c98c63", "#9c654b", "#734938"],
  shirtColor: ["#b8312c", "#d97646", "#e1b74e", "#77966a", "#5380a3", "#865f8c"],
  trousersColor: ["#3269a6", "#526d83", "#637248", "#594c6f", "#c0784b"],
  shoesColor: ["#28282a", "#54443c", "#e9e3d6", "#405f72"],
};

export function CreatorClassModal({ settings, onPatch, onClose }: CreatorClassModalProps) {
  const [activeTab, setActiveTab] = useState<"creator" | "class">("creator");
  const [importCode, setImportCode] = useState("");
  const [notice, setNotice] = useState("");
  const [classCode, setClassCode] = useState("");
  const [classNotice, setClassNotice] = useState("");
  const [classBusy, setClassBusy] = useState(false);
  const t = (key: TranslationKey) => translate(settings.language, key);
  const code = exportAvatarCode(settings.avatar);

  const updateAvatar = (patch: Partial<AvatarAppearance>) => {
    onPatch({ avatar: { ...settings.avatar, ...patch } });
    setNotice("");
  };

  const cycleHairStyle = (direction: -1 | 1) => {
    const index = AVATAR_HAIR_STYLES.indexOf(settings.avatar.hairStyle);
    const next = (index + direction + AVATAR_HAIR_STYLES.length) % AVATAR_HAIR_STYLES.length;
    updateAvatar({ hairStyle: AVATAR_HAIR_STYLES[next] });
  };

  const cycleColor = (field: Exclude<keyof AvatarAppearance, "hairStyle" | "height">, direction: -1 | 1) => {
    const options = colorOptions[field];
    const choices = options.includes(settings.avatar[field]) ? options : [...options, settings.avatar[field]];
    const index = choices.indexOf(settings.avatar[field]);
    const next = (index + direction + choices.length) % choices.length;
    updateAvatar({ [field]: choices[next] });
  };

  const nameCharacter = () => {
    const name = window.prompt(t("characterNamePrompt"), settings.avatarName);
    if (name === null) return;
    onPatch({ avatarName: name.trim() });
    setNotice("");
  };

  const saveCharacter = () => {
    const name = settings.avatarName.trim();
    if (!name) {
      setNotice(t("characterNameRequired"));
      return;
    }
    const character: SavedCharacter = {
      id: crypto.randomUUID(),
      name,
      avatar: { ...settings.avatar },
    };
    onPatch({ savedCharacters: [character, ...settings.savedCharacters] });
    setNotice(t("characterSaved"));
  };

  const saveClass = async () => {
    if (!settings.savedCharacters.length) {
      setClassNotice(t("classEmpty"));
      return;
    }
    if (!isClassCloudConfigured()) {
      setClassNotice(t("classCloudNotConfigured"));
      return;
    }
    const code = classCode.trim() ? normalizeClassCode(classCode) : generateClassCode();
    if (!code) {
      setClassNotice(t("classCodeInvalid"));
      return;
    }

    setClassBusy(true);
    try {
      await saveClassToCloud(code, settings.savedCharacters);
      setClassCode(code);
      setClassNotice(`${t("classSavedStatus")} ${code}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setClassNotice(message.includes("already in use") ? t("classCodeInUse") : message || t("classCloudError"));
    } finally {
      setClassBusy(false);
    }
  };

  const loadClass = async () => {
    const code = normalizeClassCode(classCode);
    if (!code) {
      setClassNotice(t("classCodeInvalid"));
      return;
    }
    if (!isClassCloudConfigured()) {
      setClassNotice(t("classCloudNotConfigured"));
      return;
    }

    setClassBusy(true);
    try {
      const imported = await loadClassFromCloud(code);
      const existingIds = new Set(settings.savedCharacters.map((character) => character.id));
      const newCharacters = imported.filter((character) => !existingIds.has(character.id));
      onPatch({ savedCharacters: [...newCharacters, ...settings.savedCharacters] });
      setClassCode(code);
      setClassNotice(`${t("classLoadedStatus")} ${newCharacters.length}`);
    } catch (error) {
      setClassNotice(error instanceof Error ? error.message : t("classCloudError"));
    } finally {
      setClassBusy(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(t("avatarCodeCopied"));
    } catch {
      setNotice(t("avatarCopyFailed"));
    }
  };

  const applyImport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const avatar = importAvatarCode(importCode.trim());
    if (!avatar) {
      setNotice(t("avatarCodeInvalid"));
      return;
    }
    onPatch({ avatar });
    setImportCode("");
    setNotice(t("avatarImported"));
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="creator-dialog" role="dialog" aria-modal="true" aria-labelledby="creator-dialog-title">
        <div className="creator-dialog-heading">
          <div className="creator-title-group">
            <span className="creator-sunmark" aria-hidden="true">✦</span>
            <div>
              <p className="dialog-kicker">{t("appName")}</p>
              <h2 id="creator-dialog-title">{t("creatorClassTitle")}</h2>
            </div>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label={t("close")}>×</button>
        </div>

        <div className="creator-tabs" role="tablist" aria-label={t("creatorClassTitle")}>
          <button className={`creator-tab${activeTab === "creator" ? " is-active" : ""}`} type="button" role="tab" aria-selected={activeTab === "creator"} onClick={() => setActiveTab("creator")}>{t("creatorTab")}</button>
          <button className={`creator-tab${activeTab === "class" ? " is-active" : ""}`} type="button" role="tab" aria-selected={activeTab === "class"} onClick={() => setActiveTab("class")}>{t("class")}</button>
        </div>

        {activeTab === "creator" ? (
          <div className="creator-editor" role="tabpanel">
            <section className="avatar-options" aria-labelledby="avatar-appearance-title">
              <div className="creator-section-title">
                <span aria-hidden="true">✿</span>
                <h3 id="avatar-appearance-title">{t("avatarAppearance")}</h3>
              </div>
              <label className="avatar-style-field">
                <span>{t("avatarHairStyle")}</span>
                <span className="avatar-choice">
                  <button type="button" aria-label={`${t("previous")} ${t("avatarHairStyle")}`} onClick={() => cycleHairStyle(-1)}>‹</button>
                  <strong>{t(`hairStyle${settings.avatar.hairStyle[0].toUpperCase()}${settings.avatar.hairStyle.slice(1)}` as TranslationKey)}</strong>
                  <button type="button" aria-label={`${t("next")} ${t("avatarHairStyle")}`} onClick={() => cycleHairStyle(1)}>›</button>
                </span>
              </label>
              <label className="avatar-height-field">
                <span><span>{t("avatarHeight")}</span><strong>{settings.avatar.height} cm</strong></span>
                <input type="range" min="140" max="200" step="1" value={settings.avatar.height} onChange={(event) => updateAvatar({ height: Number(event.target.value) })} />
              </label>
              {appearanceFields.map(([field, label]) => (
                <label className="avatar-color-field" key={field}>
                  <span>{t(label)}</span>
                  <span className="avatar-choice">
                    <button type="button" aria-label={`${t("previous")} ${t(label)}`} onClick={() => cycleColor(field, -1)}>‹</button>
                    <span className="avatar-swatch" style={{ backgroundColor: settings.avatar[field] }} aria-label={settings.avatar[field]} />
                    <button type="button" aria-label={`${t("next")} ${t(label)}`} onClick={() => cycleColor(field, 1)}>›</button>
                  </span>
                </label>
              ))}
            </section>

            <div className="avatar-preview-wrap">
              <div className="avatar-preview-sky" aria-hidden="true"><span className="avatar-preview-sun" /></div>
              <AvatarPreview avatar={settings.avatar} />
              <div className="avatar-preview-actions">
                <button className="creator-action-button" type="button" onClick={saveCharacter}>{t("saveCharacter")}</button>
                <button className="creator-action-button is-secondary" type="button" onClick={nameCharacter}>{t("nameCharacter")}</button>
              </div>
              <p className="avatar-notice" role="status" aria-live="polite">{notice || " "}</p>
            </div>

            <section className="avatar-sharing">
              <div className="creator-section-title">
                <span aria-hidden="true">✧</span>
                <h3>{t("avatarSharing")}</h3>
              </div>
              <label className="avatar-code-field">
                <span>{t("avatarExport")}</span>
                <textarea value={code} readOnly aria-label={t("avatarExport")} />
              </label>
              <button className="creator-action-button" type="button" onClick={() => void copyCode()}>{t("avatarCopyCode")}</button>
              <form className="avatar-import-form" onSubmit={applyImport}>
                <label className="avatar-code-field">
                  <span>{t("avatarImport")}</span>
                  <input value={importCode} onChange={(event) => setImportCode(event.target.value)} placeholder={t("avatarCodePlaceholder")} />
                </label>
                <button className="creator-action-button is-secondary" type="submit">{t("avatarImportButton")}</button>
              </form>
            </section>
          </div>
        ) : (
          <div className="class-profile-panel" role="tabpanel" aria-label={t("class")}>
            <div className="creator-section-title">
              <span aria-hidden="true">✿</span>
              <h3>{t("classRosterTitle")}</h3>
            </div>
            {settings.savedCharacters.length ? (
              <div
                className="class-character-strip"
                role="list"
                aria-label={t("classRosterTitle")}
                onWheel={(event) => {
                  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
                    event.preventDefault();
                    event.currentTarget.scrollLeft += event.deltaY;
                  }
                }}
              >
                {settings.savedCharacters.map((character) => (
                  <article className="class-character-card" role="listitem" key={character.id}>
                    <AvatarPreview avatar={character.avatar} />
                    <span>{character.name}</span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="class-roster-empty">{t("classRosterEmpty")}</p>
            )}
            <div className="class-share-controls">
              <label className="avatar-code-field">
                <span>{t("classCodeLabel")}</span>
                <input
                  value={classCode}
                  maxLength={7}
                  autoCapitalize="characters"
                  onChange={(event) => setClassCode(event.target.value.toUpperCase())}
                  placeholder={t("classCodePlaceholder")}
                  aria-describedby="class-share-help"
                />
              </label>
              <p id="class-share-help" className="class-share-help">{t("classShareHelp")}</p>
              <div className="class-share-actions">
                <button className="creator-action-button" type="button" onClick={() => void saveClass()} disabled={classBusy}>{t("saveClassOnline")}</button>
                <button className="creator-action-button is-secondary" type="button" onClick={() => void loadClass()} disabled={classBusy}>{t("loadClassOnline")}</button>
              </div>
              <p className="avatar-notice" role="status" aria-live="polite">{classNotice || " "}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

