import { useRef, useState, type FormEvent } from "react";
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

type ColorField = Exclude<keyof AvatarAppearance, "hairStyle" | "height">;
type ConfirmAction = { type: "remove-character"; id: string; name: string } | { type: "delete-class" };

const colorGroups: { title: TranslationKey; fields: { field: ColorField; label: TranslationKey; colors: readonly string[] }[] }[] = [
  {
    title: "appearanceGroup",
    fields: [
      { field: "hairColor", label: "hairColor", colors: ["#4b342d", "#2d2524", "#a66c3b", "#d0a15e", "#7a5269"] },
      { field: "eyeColor", label: "eyeColor", colors: ["#455d69", "#3a755a", "#4e83a6", "#80584b", "#4f374d"] },
      { field: "skinColor", label: "skinColor", colors: ["#f2c9a5", "#e8b88e", "#c98c63", "#9c654b", "#734938"] },
    ],
  },
  {
    title: "clothing",
    fields: [
      { field: "shirtColor", label: "shirtColor", colors: ["#b8312c", "#d97646", "#e1b74e", "#77966a", "#5380a3", "#865f8c"] },
      { field: "trousersColor", label: "trousersColor", colors: ["#3269a6", "#526d83", "#637248", "#594c6f", "#c0784b"] },
      { field: "shoesColor", label: "shoesColor", colors: ["#28282a", "#54443c", "#e9e3d6", "#405f72"] },
    ],
  },
];

export function CreatorClassModal({ settings, onPatch, onClose }: CreatorClassModalProps) {
  const [activeTab, setActiveTab] = useState<"creator" | "class">("creator");
  const [importCode, setImportCode] = useState("");
  const [notice, setNotice] = useState("");
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
  const [classCode, setClassCode] = useState("");
  const [savedClassCode, setSavedClassCode] = useState("");
  const [loadCode, setLoadCode] = useState("");
  const [classNotice, setClassNotice] = useState("");
  const [classNoticeError, setClassNoticeError] = useState(false);
  const [classBusy, setClassBusy] = useState<"save" | "load" | null>(null);
  const [sortOrder, setSortOrder] = useState<"saved" | "name">("saved");
  const [editingClassName, setEditingClassName] = useState(false);
  const [classNameDraft, setClassNameDraft] = useState("");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const cloudRequestInFlight = useRef(false);
  const t = (key: TranslationKey) => translate(settings.language, key);
  const code = exportAvatarCode(settings.avatar);
  const currentClass = settings.classes.find((item) => item.id === settings.activeClassId) ?? settings.classes[0];
  const cloudConfigured = isClassCloudConfigured();
  const sortedCharacters = sortOrder === "name"
    ? [...settings.savedCharacters].sort((a, b) => a.name.localeCompare(b.name))
    : settings.savedCharacters;

  const updateAvatar = (patch: Partial<AvatarAppearance>) => {
    onPatch({ avatar: { ...settings.avatar, ...patch } });
    setNotice("");
  };

  const updateColor = (field: ColorField, color: string) => updateAvatar({ [field]: color });

  const beginNewCharacter = () => {
    setEditingCharacterId(null);
    onPatch({ avatarName: "" });
    setNotice("");
    setActiveTab("creator");
  };

  const editCharacter = (character: SavedCharacter) => {
    setEditingCharacterId(character.id);
    onPatch({ avatar: { ...character.avatar }, avatarName: character.name });
    setNotice("");
    setActiveTab("creator");
  };

  const saveCharacter = () => {
    const name = settings.avatarName.trim();
    if (!name) {
      setNotice(t("characterNameRequired"));
      return;
    }

    if (editingCharacterId) {
      const savedCharacters = settings.savedCharacters.map((character) => (
        character.id === editingCharacterId
          ? { ...character, name, avatar: { ...settings.avatar } }
          : character
      ));
      onPatch({ savedCharacters, avatarName: "" });
      setNotice(t("characterUpdated"));
    } else {
      const character: SavedCharacter = {
        id: crypto.randomUUID(),
        name,
        avatar: { ...settings.avatar },
      };
      onPatch({ savedCharacters: [character, ...settings.savedCharacters], avatarName: "" });
      setNotice(t("characterSaved"));
    }
    setEditingCharacterId(null);
  };

  const removeCharacter = (id: string) => {
    const savedCharacters = settings.savedCharacters.filter((character) => character.id !== id);
    onPatch({ savedCharacters });
    if (editingCharacterId === id) setEditingCharacterId(null);
    setConfirmAction(null);
    setClassNotice(t("characterRemoved"));
    setClassNoticeError(false);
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

  const copyText = async (value: string, successMessage: string, failureMessage: string, report: (message: string) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      report(successMessage);
    } catch {
      report(failureMessage);
    }
  };

  const saveClass = async () => {
    if (cloudRequestInFlight.current) return;
    if (!settings.savedCharacters.length) {
      setClassNotice(t("classEmpty"));
      setClassNoticeError(true);
      return;
    }
    if (!cloudConfigured) {
      setClassNotice(t("classCloudNotConfigured"));
      setClassNoticeError(true);
      return;
    }
    const requestedCode = classCode.trim() ? normalizeClassCode(classCode) : generateClassCode();
    if (!requestedCode) {
      setClassNotice(t("classCodeInvalid"));
      setClassNoticeError(true);
      return;
    }

    cloudRequestInFlight.current = true;
    setClassBusy("save");
    setClassNotice("");
    try {
      await saveClassToCloud(requestedCode, settings.savedCharacters);
      setClassCode(requestedCode);
      setSavedClassCode(requestedCode);
      setClassNotice(`${t("classSavedStatus")} ${requestedCode}`);
      setClassNoticeError(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setClassNotice(message.includes("already in use") ? t("classCodeInUse") : message || t("classCloudError"));
      setClassNoticeError(true);
    } finally {
      cloudRequestInFlight.current = false;
      setClassBusy(null);
    }
  };

  const loadClass = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cloudRequestInFlight.current) return;
    const normalizedCode = normalizeClassCode(loadCode);
    if (!normalizedCode) {
      setClassNotice(t("classCodeInvalid"));
      setClassNoticeError(true);
      return;
    }
    if (!cloudConfigured) {
      setClassNotice(t("classCloudNotConfigured"));
      setClassNoticeError(true);
      return;
    }

    cloudRequestInFlight.current = true;
    setClassBusy("load");
    setClassNotice("");
    try {
      const imported = await loadClassFromCloud(normalizedCode);
      const existingIds = new Set(settings.savedCharacters.map((character) => character.id));
      const newCharacters = imported.filter((character) => !existingIds.has(character.id));
      onPatch({ savedCharacters: [...newCharacters, ...settings.savedCharacters] });
      setLoadCode(normalizedCode);
      setClassNotice(`${t("classLoadedStatus")} ${newCharacters.length}`);
      setClassNoticeError(false);
    } catch (error) {
      setClassNotice(error instanceof Error ? error.message : t("classCloudError"));
      setClassNoticeError(true);
    } finally {
      cloudRequestInFlight.current = false;
      setClassBusy(null);
    }
  };

  const createClass = () => {
    const id = `class-${Date.now()}`;
    const name = `${t("newClass")} ${settings.classes.length + 1}`;
    onPatch({
      classes: [...settings.classes, { id, name, mode: settings.mode, target: settings.customTarget, durationMinutes: settings.durationMinutes }],
      activeClassId: id,
    });
    setEditingClassName(false);
    setClassNotice(t("classCreated"));
    setClassNoticeError(false);
  };

  const saveClassName = () => {
    const name = classNameDraft.trim();
    if (!currentClass || !name) return;
    onPatch({ classes: settings.classes.map((item) => item.id === currentClass.id ? { ...item, name } : item) });
    setEditingClassName(false);
  };

  const deleteClass = () => {
    if (!currentClass || settings.classes.length < 2) return;
    const remaining = settings.classes.filter((item) => item.id !== currentClass.id);
    const next = remaining[0];
    onPatch({
      classes: remaining,
      activeClassId: next.id,
      mode: next.mode,
      customTarget: next.target,
      durationMinutes: next.durationMinutes,
    });
    setConfirmAction(null);
    setClassNotice(t("classDeleted"));
    setClassNoticeError(false);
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
          <button id="creator-tab" className={`creator-tab${activeTab === "creator" ? " is-active" : ""}`} type="button" role="tab" aria-controls="creator-panel" aria-selected={activeTab === "creator"} onClick={() => setActiveTab("creator")}>{t("creatorTab")}</button>
          <button id="class-tab" className={`creator-tab${activeTab === "class" ? " is-active" : ""}`} type="button" role="tab" aria-controls="class-panel" aria-selected={activeTab === "class"} onClick={() => setActiveTab("class")}>{t("class")}</button>
        </div>

        {activeTab === "creator" ? (
          <div className="creator-editor" id="creator-panel" role="tabpanel" aria-labelledby="creator-tab">
            <section className="avatar-options" aria-label={t("avatarAppearance")}>
              <div className="creator-panel-heading">
                <span className="creator-panel-icon" aria-hidden="true">✦</span>
                <div>
                  <h3>{t("avatarAppearance")}</h3>
                  <p>{t("creatorOptionsHint")}</p>
                </div>
              </div>
              <fieldset className="hair-style-group">
                <legend>{t("avatarHairStyle")}</legend>
                <div className="hair-style-grid">
                  {AVATAR_HAIR_STYLES.map((hairStyle) => {
                    const label = t(`hairStyle${hairStyle[0].toUpperCase()}${hairStyle.slice(1)}` as TranslationKey);
                    return (
                      <button
                        className={`hair-style-button${settings.avatar.hairStyle === hairStyle ? " is-selected" : ""}`}
                        key={hairStyle}
                        type="button"
                        aria-pressed={settings.avatar.hairStyle === hairStyle}
                        onClick={() => updateAvatar({ hairStyle })}
                      >
                        <span className="hair-style-mark" aria-hidden="true">●</span>
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {colorGroups.map((group) => (
                <fieldset className="avatar-color-group" key={group.title}>
                  <legend>{t(group.title)}</legend>
                  {group.fields.map(({ field, label, colors }) => {
                    const options = colors.includes(settings.avatar[field]) ? colors : [...colors, settings.avatar[field]];
                    return (
                      <div className="avatar-color-row" key={field}>
                        <span>{t(label)}</span>
                        <div className="avatar-swatch-list" role="group" aria-label={t(label)}>
                          {options.map((color) => (
                            <button
                              className={`avatar-swatch-button${settings.avatar[field] === color ? " is-selected" : ""}`}
                              key={color}
                              type="button"
                              style={{ backgroundColor: color }}
                              aria-label={`${t(label)} ${color}`}
                              aria-pressed={settings.avatar[field] === color}
                              title={color}
                              onClick={() => updateColor(field, color)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </fieldset>
              ))}
              <fieldset className="avatar-proportions-group">
                <legend>{t("proportions")}</legend>
                <label className="avatar-height-field">
                  <span><span>{t("avatarHeight")}</span><strong>{settings.avatar.height} cm</strong></span>
                  <input type="range" min="140" max="200" step="1" value={settings.avatar.height} onChange={(event) => updateAvatar({ height: Number(event.target.value) })} />
                </label>
              </fieldset>
            </section>

            <section className="avatar-preview-wrap" aria-label={t("characterPreview")}>
              <span className="avatar-preview-sun" aria-hidden="true" />
              <AvatarPreview avatar={settings.avatar} />
              <label className="avatar-name-field">
                <span className="sr-only">{t("characterName")}</span>
                <input value={settings.avatarName} maxLength={40} onChange={(event) => { onPatch({ avatarName: event.target.value }); setNotice(""); }} placeholder={t("characterNamePlaceholder")} />
              </label>
              <div className="avatar-preview-actions">
                <button className="creator-action-button" type="button" onClick={saveCharacter}>{editingCharacterId ? t("updateCharacter") : t("saveCharacter")}</button>
                <button className="creator-action-button is-secondary" type="button" onClick={beginNewCharacter}>{editingCharacterId ? t("cancelEdit") : t("newCharacter")}</button>
              </div>
              <p className={`avatar-notice${notice ? " is-visible" : ""}`} role="status" aria-live="polite">{notice || " "}</p>
            </section>

            <aside className="creator-side-column">
              <section className="creator-side-card avatar-sharing">
                <div className="creator-panel-heading">
                  <span className="creator-panel-icon" aria-hidden="true">⌘</span>
                  <div><h3>{t("avatarSharing")}</h3><p>{t("appearanceCodeHint")}</p></div>
                </div>
                <label className="avatar-code-field">
                  <span>{t("avatarExport")}</span>
                  <textarea value={code} readOnly aria-label={t("avatarExport")} onFocus={(event) => event.currentTarget.select()} />
                </label>
                <button className="creator-action-button creator-full-button" type="button" onClick={() => void copyText(code, t("avatarCodeCopied"), t("avatarCopyFailed"), setNotice)}>{t("avatarCopyCode")}</button>
                <form className="avatar-import-form" onSubmit={applyImport}>
                  <label className="avatar-code-field">
                    <span>{t("avatarImport")}</span>
                    <input value={importCode} onChange={(event) => setImportCode(event.target.value)} placeholder={t("avatarCodePlaceholder")} />
                  </label>
                  <button className="creator-action-button is-secondary" type="submit">{t("avatarImportButton")}</button>
                </form>
              </section>

              <section className="creator-side-card cloud-intro-card">
                <div className="creator-panel-heading">
                  <span className="creator-panel-icon" aria-hidden="true">☁</span>
                  <div><h3>{t("cloudClassSharing")}</h3><p>{t("cloudClassIntro")}</p></div>
                </div>
                <button className="creator-action-button creator-full-button is-secondary" type="button" onClick={() => setActiveTab("class")}>{t("openClassSharing")}</button>
              </section>
            </aside>
          </div>
        ) : (
          <div className="class-layout" id="class-panel" role="tabpanel" aria-labelledby="class-tab">
            <section className="class-roster-panel">
              <div className="class-toolbar">
                <div className="class-name-area">
                  {editingClassName ? (
                    <form className="class-name-form" onSubmit={(event) => { event.preventDefault(); saveClassName(); }}>
                      <input autoFocus value={classNameDraft} maxLength={40} aria-label={t("className")} onChange={(event) => setClassNameDraft(event.target.value)} />
                      <button className="text-icon-button" type="submit" aria-label={t("save")}>✓</button>
                      <button className="text-icon-button" type="button" aria-label={t("cancel")} onClick={() => setEditingClassName(false)}>×</button>
                    </form>
                  ) : (
                    <div className="class-name-title">
                      <div><p>{t("classRosterTitle")}</p><h3>{currentClass?.name ?? t("defaultClass")}</h3></div>
                      <button className="text-icon-button" type="button" aria-label={t("renameClass")} title={t("renameClass")} onClick={() => { setClassNameDraft(currentClass?.name ?? ""); setEditingClassName(true); }}>✎</button>
                    </div>
                  )}
                  <span className="class-member-count">{settings.savedCharacters.length} {t("members")}</span>
                </div>
                <div className="class-toolbar-actions">
                  <label className="class-sort-control">
                    <span>{t("sortBy")}</span>
                    <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as "saved" | "name")}>
                      <option value="saved">{t("savedOrder")}</option>
                      <option value="name">{t("sortName")}</option>
                    </select>
                  </label>
                  <button className="creator-action-button" type="button" onClick={beginNewCharacter}>＋ {t("addPerson")}</button>
                  <button className="creator-action-button is-danger" type="button" disabled={settings.classes.length < 2} onClick={() => setConfirmAction({ type: "delete-class" })}>{t("deleteClass")}</button>
                  <button className="creator-action-button is-secondary class-add-button" type="button" onClick={createClass}>＋ {t("addClass")}</button>
                </div>
              </div>
              {settings.savedCharacters.length ? (
                <div className="class-character-grid" role="list" aria-label={t("classRosterTitle")}>
                  {sortedCharacters.map((character) => (
                    <article className="class-character-card" role="listitem" key={character.id}>
                      <div className="class-character-art"><AvatarPreview avatar={character.avatar} /></div>
                      <strong title={character.name}>{character.name}</strong>
                      <div className="class-character-actions">
                        <button className="character-card-button" type="button" onClick={() => editCharacter(character)}>✎ <span>{t("edit")}</span></button>
                        <button className="character-card-button is-remove" type="button" onClick={() => setConfirmAction({ type: "remove-character", id: character.id, name: character.name })}>× <span>{t("remove")}</span></button>
                      </div>
                    </article>
                  ))}
                  <button className="class-add-person-card" type="button" onClick={beginNewCharacter}>
                    <span aria-hidden="true">＋</span><strong>{t("addPerson")}</strong><small>{t("createCharacterHint")}</small>
                  </button>
                </div>
              ) : (
                <button className="class-empty-state" type="button" onClick={beginNewCharacter}>
                  <span aria-hidden="true">＋</span><strong>{t("classRosterEmpty")}</strong><small>{t("createCharacterHint")}</small>
                </button>
              )}
            </section>

            <aside className="class-cloud-panel">
              <section className="class-cloud-card">
                <div className="cloud-card-heading">
                  <div><span className="creator-panel-icon" aria-hidden="true">☁</span><h3>{t("cloudClassSharing")}</h3></div>
                  <span className={`cloud-status${classBusy ? " is-busy" : classNoticeError ? " is-error" : savedClassCode ? " is-saved" : cloudConfigured ? " is-ready" : " is-offline"}`}>
                    <i aria-hidden="true" />{classBusy === "save" ? t("saving") : classBusy === "load" ? t("loading") : classNoticeError ? t("cloudErrorStatus") : savedClassCode ? t("cloudSavedStatus") : cloudConfigured ? t("cloudReadyStatus") : t("cloudNotConfiguredStatus")}
                  </span>
                </div>
                <p className="cloud-card-copy">{t("cloudClassHelp")}</p>
                {savedClassCode && (
                  <div className="saved-class-code">
                    <span>{t("yourClassCode")}</span>
                    <strong>{savedClassCode}</strong>
                    <p>{t("classCodePrivacy")}</p>
                    <button className="creator-action-button" type="button" onClick={() => void copyText(savedClassCode, t("classCodeCopied"), t("avatarCopyFailed"), (message) => { setClassNotice(message); setClassNoticeError(message !== t("classCodeCopied")); })}>{t("copyClassCode")}</button>
                  </div>
                )}
                <label className="avatar-code-field class-code-entry">
                  <span>{t("saveCodeLabel")}</span>
                  <input value={classCode} maxLength={7} autoCapitalize="characters" onChange={(event) => setClassCode(event.target.value.toUpperCase())} placeholder={t("classCodePlaceholder")} aria-describedby="class-share-help" />
                </label>
                <p id="class-share-help" className="class-share-help">{t("classShareHelp")}</p>
                <button className="creator-action-button creator-full-button" type="button" onClick={() => void saveClass()} disabled={classBusy !== null}>{classBusy === "save" ? t("saving") : t("saveChangesToCloud")}</button>
              </section>

              <section className="class-cloud-card class-load-card">
                <div className="cloud-card-heading"><div><span className="creator-panel-icon" aria-hidden="true">⇩</span><h3>{t("importAnotherClass")}</h3></div></div>
                <p className="cloud-card-copy">{t("importClassHelp")}</p>
                <form className="class-load-form" onSubmit={(event) => void loadClass(event)}>
                  <label className="avatar-code-field">
                    <span>{t("classCodeLabel")}</span>
                    <input value={loadCode} maxLength={7} autoCapitalize="characters" onChange={(event) => setLoadCode(event.target.value.toUpperCase())} placeholder={t("classCodePlaceholder")} />
                  </label>
                  <button className="creator-action-button is-secondary" type="submit" disabled={classBusy !== null}>{classBusy === "load" ? t("loading") : t("loadClassOnline")}</button>
                </form>
              </section>
              <p className={`class-feedback${classNotice ? " is-visible" : ""}${classNoticeError ? " is-error" : ""}`} role={classNoticeError ? "alert" : "status"} aria-live="polite">{classNotice || " "}</p>
            </aside>
          </div>
        )}
      </section>
      {confirmAction && (
        <div className="creator-confirm-backdrop">
          <section className="creator-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="creator-confirm-title">
            <h3 id="creator-confirm-title">{confirmAction.type === "delete-class" ? t("deleteClass") : t("removeCharacter")}</h3>
            <p>{confirmAction.type === "delete-class" ? t("deleteClassConfirmation") : `${t("removeCharacterConfirmation")} “${confirmAction.name}”?`}</p>
            <div>
              <button className="creator-action-button is-secondary" type="button" onClick={() => setConfirmAction(null)}>{t("cancel")}</button>
              <button className="creator-action-button is-danger" type="button" onClick={() => confirmAction.type === "delete-class" ? deleteClass() : removeCharacter(confirmAction.id)}>{confirmAction.type === "delete-class" ? t("delete") : t("remove")}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
