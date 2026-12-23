import ContextMenu from "@/components/ContextMenu";
import React from "react";
import { resolveEntry } from "./catalog";
import { useCatalog } from "./CatalogContext";
import EntryIcon from "./EntryIcon";
import { progressKey, sectionItems } from "./model";
import type { Entry, ProgressList } from "./types";

type ListViewProps = {
  list: ProgressList;
  completed: Set<string>;
  onToggle: (name: string) => void;
  toggledSections: Set<string>;
  onToggleSection: (id: string) => void;
};

export default function ListView({
  list,
  completed,
  onToggle,
  toggledSections,
  onToggleSection,
}: ListViewProps) {
  const catalog = useCatalog();
  const [menu, setMenu] = React.useState<{ entry: Entry; x: number; y: number } | null>(null);

  React.useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menu]);

  if (list.sections.every((section) => section.groups.length === 0)) {
    return <p>This list is empty. Choose Edit to start adding items.</p>;
  }

  return (
    <>
      {list.sections.map((section) => {
        const names = new Set(sectionItems(section).map((item) => progressKey(item.name)));
        const done = [...names].filter((name) => completed.has(name)).length;
        const collapsed = Boolean(section.collapsed) !== toggledSections.has(section.id);
        return (
          <section key={section.id} className="list-section">
            <h2>
              <button
                type="button"
                className="section-toggle"
                aria-expanded={!collapsed}
                onClick={() => onToggleSection(section.id)}
              >
                <span aria-hidden="true">{collapsed ? "▸" : "▾"}</span> {section.name || "Untitled"}
                <span className="section-count">
                  {done}/{names.size}
                </span>
              </button>
            </h2>
            {!collapsed && (
              <div className="chart">
                {section.groups.map((group, index) => (
                  <React.Fragment key={group.id}>
                    {index > 0 && <div className="arrow">→</div>}
                    <div className="node-group">
                      {group.items.map((item) => {
                        const complete = completed.has(progressKey(item.name));
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`node ${complete ? "complete" : ""}`}
                            title={item.name}
                            aria-label={item.name}
                            aria-pressed={complete}
                            onClick={() => onToggle(item.name)}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              setMenu({ entry: item, x: event.pageX, y: event.pageY });
                            }}
                          >
                            <EntryIcon entry={item} />
                          </button>
                        );
                      })}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            )}
          </section>
        );
      })}
      {menu && (
        <ContextMenu
          milestone={menu.entry.name}
          milestoneMetadata={{
            [menu.entry.name]: {
              imgUrl: "",
              wikiUrl: resolveEntry(menu.entry, catalog).wikiUrl,
            },
          }}
          onClose={() => setMenu(null)}
          x={menu.x}
          y={menu.y}
        />
      )}
    </>
  );
}
