import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { AVATAR_HAIR_STYLES, type AvatarAppearance, type AvatarHairStyle } from "../avatar";
import { generateClassCode, isClassCloudConfigured, loadClassFromCloud, normalizeClassCode, saveClassToCloud } from "../classCloud";
import { translate, type TranslationKey } from "../i18n";
import type { AppSettings, SavedCharacter } from "../types";
import { AvatarPreview, type AvatarPart } from "./AvatarPreview";

interface CreatorClassModalProps {
  settings: AppSettings;
  onPatch: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
  initialTab: "creator" | "class";
}

type ColorField = Exclude<keyof AvatarAppearance, "hairStyle" | "height">;

const PART_LABELS: Record<AvatarPart, TranslationKey> = {
  hair: "avatarPartHair",
  face: "avatarPartFace",
  eyes: "avatarPartEyes",
  shirt: "avatarPartShirt",
  arms: "avatarPartArms",
  trousers: "avatarPartTrousers",
  shoes: "avatarPartShoes",
};

const COLOR_FIELDS: Record<AvatarPart, ColorField> = {
  hair: "hairColor",
  face: "skinColor",
  eyes: "eyeColor",
  shirt: "shirtColor",
  arms: "skinColor",
  trousers: "trousersColor",
  shoes: "shoesColor",
};

const COLOR_LABELS: Record<ColorField, TranslationKey> = {
  hairColor: "hairColor",
  eyeColor: "eyeColor",
  skinColor: "skinColor",
  shirtColor: "shirtColor",
  trousersColor: "trousersColor",
  shoesColor: "shoesColor",
};

const COLOR_PALETTES: Record<ColorField, readonly string[]> = {
  hairColor: ["#4b342d", "#2d2524", "#a66c3b", "#d0a15e", "#7a5269"],
  eyeColor: ["#455d69", "#3a755a", "#4e83a6", "#80584b", "#4f374d"],
  skinColor: ["#f2c9a5", "#e8b88e", "#c98c63", "#9c654b", "#734938"],
  shirtColor: ["#b8312c", "#d97646", "#e1b74e", "#77966a", "#5380a3", "#865f8c"],
  trousersColor: ["#3269a6", "#526d83", "#637248", "#594c6f", "#c0784b"],
  shoesColor: ["#28282a", "#54443c", "#e9e3d6", "#405f72"],
};

const HAIR_STYLE_LABELS: Record<AvatarHairStyle, TranslationKey> = {
  buzz: "hairStyleBuzz",
  short: "hairStyleShort",
  quiff: "hairStyleQuiff",
  fringe: "hairStyleFringe",
  sidePart: "hairStyleSidePart",
  undercut: "hairStyleUndercut",
  messy: "hairStyleMessy",
  curly: "hairStyleCurly",
  wavy: "hairStyleWavy",
  long: "hairStyleLong",
  layered: "hairStyleLayered",
  bob: "hairStyleBob",
  ponytail: "hairStylePonytail",
  bun: "hairStyleBun",
  dreads: "hairStyleDreads",
  mohawk: "hairStyleMohawk",
  hijab: "hairStyleHijab",
};

export function CreatorClassModal({ settings, onPatch, onClose, initialTab }: CreatorClassModalProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedPart, setSelectedPart] = useState<AvatarPart>("hair");
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [classCode, setClassCode] = useState("");
  const [savedClassCode, setSavedClassCode] = useState("");
  const [loadCode, setLoadCode] = useState("");
  const [classNotice, setClassNotice] = useState("");
  const [classNoticeError, setClassNoticeError] = useState(false);
  const [classBusy, setClassBusy] = useState<"save" | "load" | null>(null);
  const cloudRequestInFlight = useRef(false);
  const t = (key: TranslationKey) => translate(settings.language, key);
  const colorField = COLOR_FIELDS[selectedPart];
  const currentClass = settings.classes.find((item) => item.id === settings.activeClassId) ?? settings.classes[0];
  const cloudConfigured = isClassCloudConfigured();
  const partLabels: Record<AvatarPart, string> = {
    hair: t("avatarPartHair"),
    face: t("avatarPartFace"),
    eyes: t("avatarPartEyes"),
    shirt: t("avatarPartShirt"),
    arms: t("avatarPartArms"),
    trousers: t("avatarPartTrousers"),
    shoes: t("avatarPartShoes"),
  };

  const updateAvatar = <K extends keyof AvatarAppearance>(field: K, value: AvatarAppearance[K]) => {
    onPatch({ avatar: { ...settings.avatar, [field]: value } });
  };

  const changeHairStyle = (value: string) => {
    const hairStyle = AVATAR_HAIR_STYLES.find((style) => style === value);
    if (hairStyle) updateAvatar("hairStyle", hairStyle);
  };

  const beginNewCharacter = () => {
    setEditingCharacterId(null);
    onPatch({ avatarName: "" });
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
      onPatch({
        savedCharacters: settings.savedCharacters.map((character) => (
          character.id === editingCharacterId
            ? { ...character, name, avatar: { ...settings.avatar } }
            : character
        )),
        avatarName: "",
      });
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

  const editCharacter = (character: SavedCharacter) => {
    setEditingCharacterId(character.id);
    onPatch({ avatar: { ...character.avatar }, avatarName: character.name });
    setNotice("");
    setActiveTab("creator");
  };

  const removeCharacter = (character: SavedCharacter) => {
    if (!window.confirm(`${t("removeCharacterConfirmation")} “${character.name}”?`)) return;
    onPatch({ savedCharacters: settings.savedCharacters.filter((item) => item.id !== character.id) });
  };

  const selectClass = (classId: string) => {
    const selectedClass = settings.classes.find((item) => item.id === classId);
    if (!selectedClass) return;
    onPatch({
      activeClassId: selectedClass.id,
      mode: selectedClass.mode,
      customTarget: selectedClass.target,
      durationMinutes: selectedClass.durationMinutes,
    });
  };

  const addClass = () => {
    const createdClass = {
      id: `class-${Date.now()}`,
      name: `${t("newClass")} ${settings.classes.length + 1}`,
      mode: settings.mode,
      target: settings.customTarget,
      durationMinutes: settings.durationMinutes,
    };
    onPatch({ classes: [...settings.classes, createdClass], activeClassId: createdClass.id });
  };

  const renameClass = () => {
    if (!currentClass) return;
    const name = window.prompt(t("classNamePrompt"), currentClass.name)?.trim();
    if (!name) return;
    onPatch({ classes: settings.classes.map((item) => item.id === currentClass.id ? { ...item, name } : item) });
  };

  const deleteClass = () => {
    if (!currentClass || settings.classes.length < 2 || !window.confirm(t("confirmDelete"))) return;
    const remaining = settings.classes.filter((item) => item.id !== currentClass.id);
    const nextClass = remaining[0];
    onPatch({
      classes: remaining,
      activeClassId: nextClass.id,
      mode: nextClass.mode,
      customTarget: nextClass.target,
      durationMinutes: nextClass.durationMinutes,
    });
  };

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setClassNotice(t("classCodeCopied"));
      setClassNoticeError(false);
    } catch {
      setClassNotice(t("avatarCopyFailed"));
      setClassNoticeError(true);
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

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="creator-dialog creator-character-dialog" role="dialog" aria-modal="true" aria-labelledby="creator-character-dialog-title">
        <h2 className="sr-only" id="creator-character-dialog-title">{t("creatorClassTitle")}</h2>
        <button className="icon-button creator-character-close" type="button" onClick={onClose} aria-label={t("close")}>×</button>
        <div className="creator-tabs" role="tablist" aria-label={t("creatorClassTitle")}>
          <button id="creator-tab" className={`creator-tab${activeTab === "creator" ? " is-active" : ""}`} type="button" role="tab" aria-controls="creator-panel" aria-selected={activeTab === "creator"} onClick={() => setActiveTab("creator")}>{t("creatorTab")}</button>
          <button id="class-tab" className={`creator-tab${activeTab === "class" ? " is-active" : ""}`} type="button" role="tab" aria-controls="class-panel" aria-selected={activeTab === "class"} onClick={() => setActiveTab("class")}>{t("class")}</button>
        </div>
        {activeTab === "creator" ? (
          <>
            <div className="creator-character-display" id="creator-panel" role="tabpanel" aria-labelledby="creator-tab">
              <AvatarPreview
                avatar={settings.avatar}
                selectedPart={selectedPart}
                partLabels={partLabels}
                onSelectPart={setSelectedPart}
              />
            </div>
            <div className="creator-character-editor">
              <header>
                <h2>{t("characterPreview")}</h2>
                <p>{t("creatorClickPart")}</p>
              </header>
              <section className="creator-part-controls" aria-live="polite">
                <h3>{t(PART_LABELS[selectedPart])}</h3>
                {selectedPart === "hair" && (
                  <label className="creator-hair-style">
                    <span>{t("avatarHairStyle")}</span>
                    <select value={settings.avatar.hairStyle} onChange={(event) => changeHairStyle(event.currentTarget.value)}>
                      {AVATAR_HAIR_STYLES.map((style) => <option key={style} value={style}>{t(HAIR_STYLE_LABELS[style])}</option>)}
                    </select>
                  </label>
                )}
                <div className="creator-color-options">
                  <span>{t(COLOR_LABELS[colorField])}</span>
                  <div className="creator-color-swatches">
                    {COLOR_PALETTES[colorField].map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`creator-color-swatch${settings.avatar[colorField] === color ? " is-selected" : ""}`}
                        style={{ "--swatch-color": color } as CSSProperties}
                        aria-label={`${t(COLOR_LABELS[colorField])} ${color}`}
                        aria-pressed={settings.avatar[colorField] === color}
                        onClick={() => updateAvatar(colorField, color)}
                      />
                    ))}
                  </div>
                </div>
              </section>
              <div className="creator-character-fields">
                <label className="creator-height-control">
                  <span>{t("avatarHeight")} <strong>{settings.avatar.height} cm</strong></span>
                  <input
                    type="range"
                    min="140"
                    max="200"
                    value={settings.avatar.height}
                    onChange={(event) => updateAvatar("height", Number(event.currentTarget.value))}
                  />
                </label>
                <label className="creator-character-name">
                  <span>{t("characterName")}</span>
                  <input
                    value={settings.avatarName}
                    maxLength={40}
                    placeholder={t("characterNamePlaceholder")}
                    onChange={(event) => {
                      onPatch({ avatarName: event.currentTarget.value });
                      setNotice("");
                    }}
                  />
                </label>
                <div className="creator-character-actions">
                  <button className="creator-action-button" type="button" onClick={saveCharacter}>{editingCharacterId ? t("updateCharacter") : t("saveCharacter")}</button>
                  <button className="creator-action-button is-secondary" type="button" onClick={beginNewCharacter}>{editingCharacterId ? t("cancelEdit") : t("newCharacter")}</button>
                </div>
                {notice && <p className="creator-character-notice" role="status" aria-live="polite">{notice}</p>}
              </div>
            </div>
          </>
        ) : (
          <section className="creator-class-page" id="class-panel" role="tabpanel" aria-labelledby="class-tab">
            <header className="creator-class-header">
              <h2>{currentClass?.name ?? t("defaultClass")}</h2>
              <div className="creator-class-toolbar">
                <select aria-label={t("className")} value={currentClass?.id ?? ""} onChange={(event) => selectClass(event.currentTarget.value)}>
                  {settings.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <button className="creator-action-button is-secondary" type="button" onClick={addClass}>{t("addClass")}</button>
                <button className="creator-action-button is-secondary" type="button" onClick={renameClass} disabled={!currentClass}>{t("renameClass")}</button>
                <button className="creator-action-button is-danger" type="button" onClick={deleteClass} disabled={settings.classes.length < 2}>{t("deleteClass")}</button>
              </div>
            </header>
            <div className="creator-class-roster-panel">
              <div className="creator-class-roster-heading">
                <h3>{t("classRosterTitle")}</h3>
                <span>{settings.savedCharacters.length} {t("members")}</span>
                <button className="creator-action-button creator-class-add-person" type="button" onClick={beginNewCharacter}>＋ {t("addPerson")}</button>
              </div>
              {settings.savedCharacters.length ? (
                <div className="creator-class-roster" role="list" aria-label={t("classRosterTitle")}>
                  {settings.savedCharacters.map((character) => (
                    <article className="creator-class-character" role="listitem" key={character.id}>
                      <AvatarPreview avatar={character.avatar} />
                      <strong title={character.name}>{character.name}</strong>
                      <div>
                        <button className="character-card-button" type="button" onClick={() => editCharacter(character)}>{t("edit")}</button>
                        <button className="character-card-button is-remove" type="button" onClick={() => removeCharacter(character)}>{t("remove")}</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <button className="creator-class-empty" type="button" onClick={beginNewCharacter}>
                  <strong>{t("classRosterEmpty")}</strong>
                  <span>{t("createCharacterHint")}</span>
                </button>
              )}
            </div>
            <div className="creator-class-sharing">
              <section className="creator-class-share-card">
                <h3>{t("cloudClassSharing")}</h3>
                {savedClassCode && (
                  <div className="creator-saved-class-code">
                    <span>{t("yourClassCode")}</span>
                    <strong>{savedClassCode}</strong>
                    <button className="creator-action-button is-secondary" type="button" onClick={() => void copyText(savedClassCode)}>{t("copyClassCode")}</button>
                  </div>
                )}
                <label className="avatar-code-field">
                  <span>{t("saveCodeLabel")}</span>
                  <input value={classCode} maxLength={7} autoCapitalize="characters" onChange={(event) => setClassCode(event.currentTarget.value.toUpperCase())} placeholder={t("classCodePlaceholder")} />
                </label>
                <button className="creator-action-button" type="button" onClick={() => void saveClass()} disabled={classBusy !== null}>
                  {classBusy === "save" ? t("saving") : t("saveChangesToCloud")}
                </button>
              </section>
              <section className="creator-class-share-card">
                <h3>{t("importAnotherClass")}</h3>
                <form onSubmit={(event) => void loadClass(event)}>
                  <label className="avatar-code-field">
                    <span>{t("classCodeLabel")}</span>
                    <input value={loadCode} maxLength={7} autoCapitalize="characters" onChange={(event) => setLoadCode(event.currentTarget.value.toUpperCase())} placeholder={t("classCodePlaceholder")} />
                  </label>
                  <button className="creator-action-button is-secondary" type="submit" disabled={classBusy !== null}>
                    {classBusy === "load" ? t("loading") : t("loadClassOnline")}
                  </button>
                </form>
              </section>
            </div>
            <p className={`creator-class-notice${classNoticeError ? " is-error" : ""}`} role={classNoticeError ? "alert" : "status"} aria-live="polite">{classNotice || " "}</p>
          </section>
        )}
      </section>
    </div>
  );
}
