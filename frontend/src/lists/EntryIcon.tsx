import React from "react";
import { FALLBACK_ICON, iconUrl, resolveEntry } from "./catalog";
import { useCatalog } from "./CatalogContext";
import type { Entry } from "./types";

export function SafeImage({ src, alt = "" }: { src: string; alt?: string }) {
  const [failed, setFailed] = React.useState<string | null>(null);
  return (
    <img
      src={failed === src ? iconUrl(FALLBACK_ICON, null) : src}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(src)}
    />
  );
}

type EntryIconProps = {
  entry: Pick<Entry, "name" | "icon" | "label">;
};

export default function EntryIcon({ entry }: EntryIconProps) {
  const catalog = useCatalog();
  if (!catalog && entry.icon === undefined) return null;
  const { src, label } = resolveEntry(entry, catalog);
  if (!label) return <SafeImage src={src} />;
  return (
    <span className="skill">
      <SafeImage src={src} />
      <span>{label}</span>
    </span>
  );
}
