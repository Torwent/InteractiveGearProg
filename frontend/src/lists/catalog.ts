import { questNameInitials } from "../utils/questNameInitials.js";
import type { Entry, IconRef } from "./types.ts";

export type IconKind = "skill" | "prayer" | "spell" | "slayer" | "misc";

export type CatalogSource = {
  items: (string | number)[][];
  bundled: number[];
  icons: Record<IconKind, string[]>;
};

export type SearchResult = { name: string; icon?: IconRef; kind: string };

export type ResolvedEntry = {
  src: string;
  label?: string;
  wikiUrl: string;
  known: boolean;
};

type Named = { name: string; lower: string; icon: IconRef; kind: string };

export type Catalog = {
  entries: Named[];
  byName: Map<string, Named>;
  alternatives: Map<string, number[]>;
  bundled: Set<number>;
  skills: Map<string, { name: string; icon: string }>;
};

const BASE_URL = import.meta.env?.BASE_URL ?? "/";
const REMOTE_ICONS = "https://static.runelite.net/cache/item/icon";
const WIKI_SEARCH = "https://oldschool.runescape.wiki/?search=";
const LEVEL_PATTERN = /^(\d{1,3})\s+([a-z]+)$/i;
export const FALLBACK_ICON = "misc/Quest_point_icon.png";

function nameFromFile(file: string): string {
  return file.replace(/\.(png|webp)$/, "").replace(/_/g, " ");
}

export function buildCatalog(source: CatalogSource): Catalog {
  const entries: Named[] = [];
  const byName = new Map<string, Named>();
  const alternatives = new Map<string, number[]>();

  for (const [rawName, ...ids] of source.items) {
    const name = String(rawName);
    const lower = name.toLowerCase();
    const named = { name, lower, icon: Number(ids[0]), kind: "Item" };
    entries.push(named);
    byName.set(lower, named);
    alternatives.set(lower, ids.map(Number));
  }

  for (const kind of ["prayer", "spell", "slayer"] as const) {
    for (const file of source.icons[kind]) {
      const name = nameFromFile(file);
      const lower = name.toLowerCase();
      const named = {
        name,
        lower,
        icon: `${kind}/${file}`,
        kind: kind[0].toUpperCase() + kind.slice(1),
      };
      entries.push(named);
      if (!byName.has(lower)) byName.set(lower, named);
    }
  }

  const skills = new Map(
    source.icons.skill.map((file) => {
      const name = nameFromFile(file).replace(/ icon$/, "");
      return [name.toLowerCase(), { name, icon: `skill/${file}` }];
    }),
  );

  return { entries, byName, alternatives, skills, bundled: new Set(source.bundled) };
}

export function iconUrl(icon: IconRef, catalog: Catalog | null): string {
  if (typeof icon === "number") {
    return catalog?.bundled.has(icon)
      ? `${BASE_URL}images/item_icons/${icon}.png`
      : `${REMOTE_ICONS}/${icon}.png`;
  }
  const [kind, file] = icon.split("/");
  return `${BASE_URL}images/${kind}_icons/${encodeURIComponent(file)}`;
}

export function resolveEntry(
  entry: Pick<Entry, "name" | "icon" | "label">,
  catalog: Catalog | null,
): ResolvedEntry {
  const name = entry.name.trim();
  const level = name.match(LEVEL_PATTERN);
  const skill = level && catalog?.skills.get(level[2].toLowerCase());
  const named = catalog?.byName.get(name.toLowerCase());
  const wikiUrl = WIKI_SEARCH + encodeURIComponent(skill ? skill.name : name);
  const label = entry.label || undefined;

  if (entry.icon !== undefined) {
    return {
      src: iconUrl(entry.icon, catalog),
      label: label ?? (skill ? level[1] : undefined),
      wikiUrl,
      known: true,
    };
  }
  if (skill) {
    return { src: iconUrl(skill.icon, catalog), label: label ?? level[1], wikiUrl, known: true };
  }
  if (named) {
    return { src: iconUrl(named.icon, catalog), label, wikiUrl, known: true };
  }
  return {
    src: iconUrl(FALLBACK_ICON, catalog),
    label: label ?? questNameInitials(name).slice(0, 5),
    wikiUrl,
    known: false,
  };
}

function matchScore(lower: string, query: string, words: string[]): number {
  if (lower === query) return 0;
  if (lower.startsWith(query)) return 1;
  if (lower.includes(` ${query}`)) return 2;
  if (lower.includes(query)) return 3;
  if (words.every((word) => lower.includes(word))) return 4;
  return -1;
}

export function searchCatalog(catalog: Catalog, rawQuery: string, limit = 60): SearchResult[] {
  const query = rawQuery.trim().toLowerCase().replace(/\s+/g, " ");
  if (!query) return [];
  const words = query.split(" ");

  const [, level = "99", skillQuery = query] = query.match(/^(\d{1,3})\s+(.+)$/) ?? [];
  const skills = [...catalog.skills.entries()]
    .filter(([key]) => key.startsWith(skillQuery))
    .map(([, skill]) => ({ name: `${Number(level)} ${skill.name}`, kind: "Level" }));

  const scored: { score: number; named: Named }[] = [];
  for (const named of catalog.entries) {
    const score = matchScore(named.lower, query, words);
    if (score >= 0) scored.push({ score, named });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.named.lower.length - b.named.lower.length ||
      a.named.lower.localeCompare(b.named.lower),
  );

  const matches = scored.slice(0, limit).map(({ named }) => {
    const isDefault = catalog.byName.get(named.lower) === named;
    return {
      name: named.name,
      kind: named.kind,
      ...(isDefault ? {} : { icon: named.icon }),
    };
  });
  return [...skills, ...matches].slice(0, limit);
}

export function iconAlternatives(name: string, catalog: Catalog): number[] {
  return catalog.alternatives.get(name.trim().toLowerCase()) ?? [];
}

let pending: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  pending ??= import("@data/generated/item-catalog.json").then((module) =>
    buildCatalog(module.default as unknown as CatalogSource),
  );
  pending.catch(() => {
    pending = null;
  });
  return pending;
}
