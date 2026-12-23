import React from "react";
import { searchCatalog, type SearchResult } from "./catalog";
import { useCatalog } from "./CatalogContext";
import EntryIcon from "./EntryIcon";

type ItemSearchProps = {
  placeholder: string;
  onPick: (result: SearchResult) => void;
  allowCustom?: boolean;
};

export default function ItemSearch({
  placeholder,
  onPick,
  allowCustom = false,
}: ItemSearchProps) {
  const catalog = useCatalog();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const deferredQuery = React.useDeferredValue(query);
  const results = React.useMemo(
    () => (catalog ? searchCatalog(catalog, deferredQuery) : []),
    [catalog, deferredQuery],
  );
  const custom = query.trim().slice(0, 120);

  function pick(result: SearchResult) {
    onPick(result);
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!catalog || !custom) return;
    const [first] = searchCatalog(catalog, query, 1);
    if (first) pick(first);
    else if (allowCustom) pick({ name: custom, kind: "Custom" });
  }

  return (
    <div className="item-search">
      <form onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder={placeholder}
          aria-label={placeholder}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
      {!catalog && <p>Loading items…</p>}
      <ul className="item-results">
        {results.map((result) => (
          <li key={`${result.kind}:${result.name}`}>
            <button type="button" onClick={() => pick(result)}>
              <span className="result-icon">
                <EntryIcon entry={result} />
              </span>
              <span>{result.name}</span>
              <span className="result-kind">{result.kind}</span>
            </button>
          </li>
        ))}
        {allowCustom && catalog && custom && (
          <li>
            <button type="button" onClick={() => pick({ name: custom, kind: "Custom" })}>
              <span className="result-icon">+</span>
              <span>Add “{custom}” as a custom goal</span>
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
