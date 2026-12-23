export type IconRef = number | string;

export type Token = string | [string, IconRef | null] | [string, IconRef | null, string];

export type Entry = {
  id: string;
  name: string;
  icon?: IconRef;
  label?: string;
};

export type Group = { id: string; items: Entry[] };

export type Section = {
  id: string;
  name: string;
  collapsed?: boolean;
  groups: Group[];
};

export type ProgressList = {
  id: string;
  name: string;
  basedOn?: string;
  sections: Section[];
};

export type SectionSource = {
  name: string;
  collapsed?: boolean;
  groups: Token[][];
};

export type PresetSource = {
  id: string;
  order: number;
  name: string;
  author: string;
  url: string;
  license?: string;
  sections: SectionSource[];
};

export type Preset = PresetSource & { list: ProgressList };

export type DragKind = "section" | "group" | "item";

export type DropTarget =
  | { kind: "section"; index: number }
  | { kind: "group"; sectionId: string; index: number }
  | { kind: "item"; groupId: string; index: number }
  | { kind: "new-group"; sectionId: string; index: number };
