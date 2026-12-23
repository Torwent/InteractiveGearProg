import React from "react";
import { iconAlternatives, iconUrl, type Catalog } from "./catalog";
import { useCatalog } from "./CatalogContext";
import EntryIcon, { SafeImage } from "./EntryIcon";
import ItemSearch from "./ItemSearch";
import Modal from "./Modal";
import type { Entry } from "./types";

type ItemEditorProps = {
  item: Entry;
  onSave: (item: Entry) => void;
  onRemove: () => void;
  onClose: () => void;
};

export default function ItemEditor({ item, onSave, onRemove, onClose }: ItemEditorProps) {
  const catalog = useCatalog();
  const [draft, setDraft] = React.useState(item);
  const [searching, setSearching] = React.useState(false);
  const alternatives = catalog ? iconAlternatives(draft.name, catalog) : [];
  const name = draft.name.trim();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name) return;
    const label = draft.label?.trim();
    onSave({ id: draft.id, name, icon: draft.icon, ...(label ? { label } : {}) });
  }

  return (
    <Modal title="Edit item" onClose={onClose}>
      <form className="item-form" onSubmit={handleSubmit}>
        <div className="node item-preview">
          <EntryIcon entry={draft} />
        </div>
        <label>
          Name
          <input
            value={draft.name}
            maxLength={120}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </label>
        <label>
          Text under the icon (optional)
          <input
            value={draft.label ?? ""}
            maxLength={8}
            onChange={(event) => setDraft({ ...draft, label: event.target.value })}
          />
        </label>
        {alternatives.length > 1 && (
          <fieldset>
            <legend>Icons with this name</legend>
            <div className="icon-options">
              {alternatives.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="node"
                  title={`Item ${id}`}
                  aria-label={`Use icon of item ${id}`}
                  aria-pressed={(draft.icon ?? alternatives[0]) === id}
                  onClick={() => setDraft({ ...draft, icon: id })}
                >
                  <SafeImage src={iconUrl(id, catalog)} />
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <div className="button-row">
          <button type="button" onClick={() => setSearching(!searching)}>
            {searching ? "Hide icon search" : "Use another item's icon"}
          </button>
          {draft.icon !== undefined && (
            <button type="button" onClick={() => setDraft({ ...draft, icon: undefined })}>
              Reset icon
            </button>
          )}
        </div>
        <div className="button-row">
          <button type="submit" disabled={!name}>
            Save
          </button>
          <button type="button" className="danger" onClick={onRemove}>
            Remove from list
          </button>
        </div>
      </form>
      {searching && (
        <ItemSearch
          placeholder="Search for an icon"
          onPick={(result) => {
            const icon = result.icon ?? defaultIcon(result.name, catalog);
            if (icon !== undefined) setDraft({ ...draft, icon });
          }}
        />
      )}
    </Modal>
  );
}

function defaultIcon(name: string, catalog: Catalog | null) {
  const lower = name.toLowerCase();
  return catalog?.byName.get(lower)?.icon ?? catalog?.skills.get(lower.replace(/^\d+ /, ""))?.icon;
}
