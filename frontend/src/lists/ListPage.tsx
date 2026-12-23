import {
  applyThemePreference,
  getSavedThemePreference,
  THEME_PREFERENCE_KEY,
} from "@/utils/themePreference";
import { useLocalStorageSet, useLocalStorageState } from "@/utils/useLocalStorageState";
import React from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { loadCatalog, type Catalog } from "./catalog";
import { CatalogContext } from "./CatalogContext";
import ListEditor, { NameInput } from "./ListEditor";
import ListView from "./ListView";
import "./lists.css";
import { copyList, emptyList, progressKey } from "./model";
import { PRESETS } from "./presets";
import { decodeList, encodeList } from "./share";
import type { ProgressList } from "./types";

const SHARED = "shared";
const MAX_UNDO = 100;
const THEMES = ["system", "light", "dark"];

function toggled(set: Set<string>, value: string): Set<string> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

export default function ListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [lists, setLists] = useLocalStorageState<ProgressList[]>("customLists", []);
  const [selected, setSelected] = useLocalStorageState("selectedList", PRESETS[0].list.id);
  const [completed, setCompleted] = useLocalStorageSet<string>("completedItems");
  const [toggledSections, setToggledSections] = useLocalStorageSet<string>("toggledSections");
  const [theme, setTheme] = useLocalStorageState<string>(
    THEME_PREFERENCE_KEY,
    getSavedThemePreference(),
  );
  const [catalog, setCatalog] = React.useState<Catalog | null>(null);
  const [catalogFailed, setCatalogFailed] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<ProgressList[]>([]);
  const [status, setStatus] = React.useState("");
  const [shareUrl, setShareUrl] = React.useState("");

  React.useEffect(() => {
    loadCatalog().then(setCatalog, () => setCatalogFailed(true));
  }, []);

  React.useEffect(() => {
    applyThemePreference(theme);
  }, [theme]);

  const sharedParam = new URLSearchParams(location.search).get("list");
  const shared = React.useMemo(
    () => (sharedParam ? decodeList(sharedParam) : null),
    [sharedParam],
  );
  const preset = shared
    ? undefined
    : (PRESETS.find(({ list }) => list.id === selected) ??
      (lists.some(({ id }) => id === selected) ? undefined : PRESETS[0]));
  const own = shared || preset ? undefined : lists.find(({ id }) => id === selected);
  const list = shared ?? preset?.list ?? own ?? PRESETS[0].list;
  const editing = own !== undefined && editingId === own.id;

  function select(id: string) {
    setSelected(id);
    setEditingId(null);
    setHistory([]);
    setStatus("");
    setShareUrl("");
    if (sharedParam) navigate("/", { replace: true });
  }

  function replaceList(next: ProgressList) {
    setLists((prev) => prev.map((existing) => (existing.id === next.id ? next : existing)));
  }

  function change(next: ProgressList) {
    if (!own || next === own) return;
    setHistory((prev) => [...prev.slice(1 - MAX_UNDO), own]);
    replaceList(next);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(history.slice(0, -1));
    replaceList(previous);
  }

  function create(next: ProgressList, edit: boolean) {
    setLists((prev) => [...prev, next]);
    select(next.id);
    if (edit) setEditingId(next.id);
  }

  function deleteList() {
    if (!own || !window.confirm(`Delete “${own.name}”? This cannot be undone.`)) return;
    setLists((prev) => prev.filter(({ id }) => id !== own.id));
    select(PRESETS[0].list.id);
  }

  async function share() {
    const { origin, pathname } = window.location;
    const url = `${origin}${pathname}#/?list=${encodeList(list)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareUrl("");
      setStatus("Link copied. It holds a copy of this list, without your progress.");
    } catch {
      setShareUrl(url);
      setStatus("Copy this link to share the list:");
    }
  }

  return (
    <main className="list-page">
      <h1>Ironman Progression Lists</h1>
      <div className="list-toolbar">
        <label>
          List
          <select
            value={shared ? SHARED : list.id}
            onChange={(event) => select(event.target.value)}
          >
            {shared && <option value={SHARED}>Shared: {shared.name}</option>}
            <optgroup label="Presets">
              {PRESETS.map(({ list: { id, name } }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </optgroup>
            {lists.length > 0 && (
              <optgroup label="My lists">
                {lists.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        {own && (
          <button type="button" onClick={() => setEditingId(editing ? null : own.id)}>
            {editing ? "Done" : "Edit"}
          </button>
        )}
        {editing && (
          <button type="button" disabled={history.length === 0} onClick={undo}>
            Undo
          </button>
        )}
        {shared && (
          <button type="button" onClick={() => create(copyList(shared, shared.name), false)}>
            Save to my lists
          </button>
        )}
        {preset && (
          <button
            type="button"
            onClick={() => create(copyList(preset.list, `${preset.name} (my copy)`, preset.name), true)}
          >
            Customize a copy
          </button>
        )}
        {own && (
          <button type="button" onClick={() => create(copyList(own, `${own.name} (copy)`), true)}>
            Duplicate
          </button>
        )}
        <button type="button" onClick={() => create(emptyList("My list"), true)}>
          New list
        </button>
        <button type="button" onClick={share}>
          Share
        </button>
        {own && (
          <button type="button" className="danger" onClick={deleteList}>
            Delete
          </button>
        )}
        <button
          type="button"
          onClick={() => setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length])}
        >
          Theme: {theme}
        </button>
      </div>

      <p role="status">{status}</p>
      {shareUrl && (
        <input
          className="share-url"
          readOnly
          value={shareUrl}
          aria-label="Share link"
          onFocus={(event) => event.target.select()}
        />
      )}
      {sharedParam && !shared && (
        <p className="list-error">That share link is incomplete or damaged, so it can’t be opened.</p>
      )}
      {catalogFailed && (
        <p className="list-error">The item list didn’t load. Reload the page to try again.</p>
      )}

      {preset && (
        <p className="list-credit">
          By{" "}
          <a href={preset.url} target="_blank" rel="noopener noreferrer">
            {preset.author}
          </a>
          {preset.license && `, ${preset.license}, adapted`}
        </p>
      )}
      {!preset && list.basedOn && !editing && (
        <p className="list-credit">Based on {list.basedOn}</p>
      )}

      <CatalogContext value={catalog}>
        {editing ? (
          <>
            <div className="list-name">
              <NameInput
                value={own.name}
                label="List name"
                onCommit={(name) => change({ ...own, name })}
              />
            </div>
            <ListEditor key={own.id} list={own} onChange={change} />
          </>
        ) : (
          <ListView
            key={list.id}
            list={list}
            completed={completed}
            onToggle={(name) => setCompleted((prev) => toggled(prev, progressKey(name)))}
            toggledSections={toggledSections}
            onToggleSection={(id) => setToggledSections((prev) => toggled(prev, id))}
          />
        )}
      </CatalogContext>

      <footer className="list-footer">
        <p>
          Based on{" "}
          <a href="https://github.com/Madssb/InteractiveGearProg">
            Ladlor’s Interactive Gear Progression Chart
          </a>{" "}
          | <Link to="/classic">Classic chart</Link>
        </p>
        <p>
          Icons come from{" "}
          <a href="https://github.com/runelite/static.runelite.net">RuneLite</a> and the{" "}
          <a href="https://oldschool.runescape.wiki/">Old School RuneScape Wiki</a> (
          <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>). Old
          School RuneScape is © Jagex Ltd.
        </p>
      </footer>
    </main>
  );
}
