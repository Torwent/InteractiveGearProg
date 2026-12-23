import LZString from "lz-string";
import { sectionsFromSource, tokenFromEntry } from "./model.ts";
import type { IconRef, ProgressList, SectionSource, Token } from "./types.ts";

const VERSION = 1;
const MAX_ENCODED_LENGTH = 200_000;
const MAX_ITEMS = 5000;
const MAX_SECTIONS = 200;
const MAX_TEXT = 120;
const STATIC_ICON = /^(skill|prayer|spell|slayer|misc)\/[^/\\]+\.(png|webp)$/;

type Payload = {
  v: number;
  n: string;
  b?: string;
  s: [string, Token[][], 1?][];
};

export function encodeList(list: ProgressList): string {
  const payload: Payload = {
    v: VERSION,
    n: list.name,
    ...(list.basedOn ? { b: list.basedOn } : {}),
    s: list.sections.map((section) => {
      const groups = section.groups.map((group) => group.items.map(tokenFromEntry));
      return section.collapsed ? [section.name, groups, 1] : [section.name, groups];
    }),
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(payload));
}

function text(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected text.");
  return value.trim().slice(0, MAX_TEXT);
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error("Expected a list.");
  return value;
}

function iconRef(value: unknown): IconRef | null {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value === "string" && STATIC_ICON.test(value)) return value;
  return null;
}

function token(value: unknown): Token {
  if (typeof value === "string") return text(value);
  const [name, icon, label] = array(value);
  return label ? [text(name), iconRef(icon), text(label)] : [text(name), iconRef(icon)];
}

export function decodeList(encoded: string): ProgressList | null {
  if (encoded.length > MAX_ENCODED_LENGTH) return null;
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    const payload = JSON.parse(json ?? "") as Payload;
    if (payload?.v !== VERSION) return null;

    const sources: SectionSource[] = array(payload.s).map((value) => {
      const [name, groups, collapsed] = array(value);
      return {
        name: text(name),
        collapsed: collapsed === 1,
        groups: array(groups)
          .map((group) => array(group).map(token))
          .filter((group) => group.length > 0),
      };
    });
    const count = sources.flatMap((source) => source.groups.flat()).length;
    if (sources.length > MAX_SECTIONS || count > MAX_ITEMS) return null;

    return {
      id: "shared",
      name: text(payload.n) || "Shared list",
      ...(payload.b ? { basedOn: text(payload.b) } : {}),
      sections: sectionsFromSource(sources, "shared"),
    };
  } catch {
    return null;
  }
}
