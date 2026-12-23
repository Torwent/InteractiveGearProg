import React from "react";
import type { SearchResult } from "./catalog";
import EntryIcon from "./EntryIcon";
import ItemEditor from "./ItemEditor";
import ItemSearch from "./ItemSearch";
import Modal from "./Modal";
import {
  addGroup,
  addItem,
  addSection,
  applyDrop,
  moveSection,
  newId,
  removeGroup,
  removeItem,
  removeSection,
  updateItem,
  updateSection,
} from "./model";
import type { Entry, ProgressList } from "./types";
import { useDrag } from "./useDrag";

type ListEditorProps = {
  list: ProgressList;
  onChange: (list: ProgressList) => void;
};

type Picker = { sectionId: string; groupId: string; added: number };

type NameInputProps = {
  value: string;
  label: string;
  onCommit: (value: string) => void;
};

export function NameInput({ value, label, onCommit }: NameInputProps) {
  return (
    <input
      key={value}
      className="name-input"
      defaultValue={value}
      aria-label={label}
      maxLength={120}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (!next) event.target.value = value;
        else if (next !== value) onCommit(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

export default function ListEditor({ list, onChange }: ListEditorProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [picker, setPicker] = React.useState<Picker | null>(null);
  const [editing, setEditing] = React.useState<Entry | null>(null);
  const indicator = useDrag(rootRef, (id, target) => onChange(applyDrop(list, id, target)));

  function handlePick(result: SearchResult) {
    if (!picker) return;
    const item: Entry = {
      id: newId(),
      name: result.name,
      ...(result.icon === undefined ? {} : { icon: result.icon }),
    };
    const exists = list.sections.some((section) =>
      section.groups.some((group) => group.id === picker.groupId),
    );
    onChange(
      exists
        ? addItem(list, picker.groupId, item)
        : addGroup(list, picker.sectionId, { id: picker.groupId, items: [item] }),
    );
    setPicker({ ...picker, added: picker.added + 1 });
  }

  return (
    <div ref={rootRef} className="list-editor">
      <p className="editor-hint">
        Drag items, groups or sections to move them. On a phone, hold first. Click an item to edit
        it.
      </p>
      {list.sections.map((section, index) => (
        <section
          key={section.id}
          className="editor-section"
          data-kind="section"
          data-id={section.id}
        >
          <header data-preview>
            <span className="drag-handle" data-drag-handle title="Drag to move this section">
              ⠿
            </span>
            <NameInput
              value={section.name}
              label="Section name"
              onCommit={(name) => onChange(updateSection(list, section.id, { name }))}
            />
            <button
              type="button"
              aria-label={`Move ${section.name} up`}
              disabled={index === 0}
              onClick={() => onChange(moveSection(list, section.id, index - 1))}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Move ${section.name} down`}
              disabled={index === list.sections.length - 1}
              onClick={() => onChange(moveSection(list, section.id, index + 2))}
            >
              ↓
            </button>
            <button
              type="button"
              aria-expanded={!section.collapsed}
              onClick={() =>
                onChange(updateSection(list, section.id, { collapsed: !section.collapsed }))
              }
            >
              {section.collapsed ? "Expand" : "Collapse"}
            </button>
            <button
              type="button"
              className="danger"
              aria-label={`Delete section ${section.name}`}
              onClick={() => onChange(removeSection(list, section.id))}
            >
              Delete
            </button>
          </header>
          {!section.collapsed && (
            <div className="editor-groups" data-groups>
              {section.groups.map((group) => (
                <div key={group.id} className="editor-group" data-kind="group" data-id={group.id}>
                  <span className="drag-handle" data-drag-handle title="Drag to move this group">
                    ⠿
                  </span>
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="node"
                      title={item.name}
                      aria-label={`Edit ${item.name}`}
                      data-kind="item"
                      data-id={item.id}
                      data-drag-handle
                      onClick={() => setEditing(item)}
                    >
                      <EntryIcon entry={item} />
                    </button>
                  ))}
                  <button
                    type="button"
                    className="node add-node"
                    title="Add an item to this group"
                    aria-label="Add an item to this group"
                    onClick={() => setPicker({ sectionId: section.id, groupId: group.id, added: 0 })}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="remove-group"
                    title="Delete this group"
                    aria-label="Delete this group"
                    onClick={() => onChange(removeGroup(list, group.id))}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="add-group"
                onClick={() => setPicker({ sectionId: section.id, groupId: newId(), added: 0 })}
              >
                + Add group
              </button>
            </div>
          )}
        </section>
      ))}
      <button
        type="button"
        className="add-section"
        onClick={() => onChange(addSection(list, `Section ${list.sections.length + 1}`))}
      >
        + Add section
      </button>

      {indicator && <div className="drop-indicator" style={indicator} />}

      {picker && (
        <Modal title="Add items" onClose={() => setPicker(null)}>
          <ItemSearch
            placeholder="Search items, prayers, spells or “70 ranged”"
            allowCustom
            onPick={handlePick}
          />
          <p role="status">{picker.added > 0 && `Added ${picker.added} to this group`}</p>
        </Modal>
      )}
      {editing && (
        <ItemEditor
          item={editing}
          onSave={(item) => {
            onChange(updateItem(list, item));
            setEditing(null);
          }}
          onRemove={() => {
            onChange(removeItem(list, editing.id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
