import type {
  DropTarget,
  Entry,
  Group,
  ProgressList,
  Section,
  SectionSource,
  Token,
} from "./types.ts";

let counter = 0;

export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function progressKey(name: string): string {
  return name.trim().toLowerCase();
}

export function stripMarkers(sequence: string[][]): string[][] {
  return sequence.map((group) => group.map((name) => name.replace(/^\*/, "")));
}

export function entryFromToken(token: Token, id: string): Entry {
  if (typeof token === "string") return { id, name: token };
  const [name, icon, label] = token;
  return {
    id,
    name,
    ...(icon === null ? {} : { icon }),
    ...(label ? { label } : {}),
  };
}

export function tokenFromEntry({ name, icon, label }: Entry): Token {
  if (label) return [name, icon ?? null, label];
  return icon === undefined ? name : [name, icon];
}

export function sectionsFromSource(sources: SectionSource[], prefix: string): Section[] {
  return sources.map((source, s) => ({
    id: `${prefix}:${s}`,
    name: source.name,
    ...(source.collapsed ? { collapsed: true } : {}),
    groups: source.groups.map((tokens, g) => ({
      id: `${prefix}:${s}:${g}`,
      items: tokens.map((token, i) => entryFromToken(token, `${prefix}:${s}:${g}:${i}`)),
    })),
  }));
}

export function emptyList(name: string): ProgressList {
  return { id: newId(), name, sections: [{ id: newId(), name: "Section 1", groups: [] }] };
}

export function copyList(list: ProgressList, name: string, basedOn = list.basedOn): ProgressList {
  return {
    id: newId(),
    name,
    ...(basedOn ? { basedOn } : {}),
    sections: list.sections.map((section) => ({
      ...section,
      id: newId(),
      groups: section.groups.map((group) => ({
        id: newId(),
        items: group.items.map((item) => ({ ...item, id: newId() })),
      })),
    })),
  };
}

export function sectionItems(section: Section): Entry[] {
  return section.groups.flatMap((group) => group.items);
}

function mapGroups(list: ProgressList, update: (group: Group) => Group): ProgressList {
  return {
    ...list,
    sections: list.sections.map((section) => ({
      ...section,
      groups: section.groups.map(update).filter((group) => group.items.length > 0),
    })),
  };
}

function insertAt<T>(values: T[], index: number, value: T): T[] {
  return [...values.slice(0, index), value, ...values.slice(index)];
}

export function addSection(list: ProgressList, name: string): ProgressList {
  return { ...list, sections: [...list.sections, { id: newId(), name, groups: [] }] };
}

export function updateSection(
  list: ProgressList,
  sectionId: string,
  changes: Partial<Omit<Section, "id">>,
): ProgressList {
  return {
    ...list,
    sections: list.sections.map((section) =>
      section.id === sectionId ? { ...section, ...changes } : section,
    ),
  };
}

export function removeSection(list: ProgressList, sectionId: string): ProgressList {
  return { ...list, sections: list.sections.filter((section) => section.id !== sectionId) };
}

export function addGroup(list: ProgressList, sectionId: string, group: Group): ProgressList {
  return {
    ...list,
    sections: list.sections.map((section) =>
      section.id === sectionId ? { ...section, groups: [...section.groups, group] } : section,
    ),
  };
}

export function removeGroup(list: ProgressList, groupId: string): ProgressList {
  return mapGroups(list, (group) => (group.id === groupId ? { ...group, items: [] } : group));
}

export function addItem(list: ProgressList, groupId: string, item: Entry): ProgressList {
  return mapGroups(list, (group) =>
    group.id === groupId ? { ...group, items: [...group.items, item] } : group,
  );
}

export function updateItem(list: ProgressList, item: Entry): ProgressList {
  return mapGroups(list, (group) => ({
    ...group,
    items: group.items.map((existing) => (existing.id === item.id ? item : existing)),
  }));
}

export function removeItem(list: ProgressList, itemId: string): ProgressList {
  return mapGroups(list, (group) => ({
    ...group,
    items: group.items.filter((item) => item.id !== itemId),
  }));
}

export function moveSection(list: ProgressList, sectionId: string, index: number): ProgressList {
  const from = list.sections.findIndex((section) => section.id === sectionId);
  if (from < 0) return list;
  const rest = list.sections.filter((section) => section.id !== sectionId);
  const to = Math.max(0, Math.min(rest.length, index > from ? index - 1 : index));
  if (to === from) return list;
  return { ...list, sections: insertAt(rest, to, list.sections[from]) };
}

export function moveGroup(
  list: ProgressList,
  groupId: string,
  sectionId: string,
  index: number,
): ProgressList {
  const source = list.sections.find((section) => section.groups.some((g) => g.id === groupId));
  if (!source || !list.sections.some((section) => section.id === sectionId)) return list;
  const from = source.groups.findIndex((group) => group.id === groupId);
  const to = source.id === sectionId && index > from ? index - 1 : index;
  if (source.id === sectionId && to === from) return list;
  return {
    ...list,
    sections: list.sections.map((section) => {
      const groups = section.groups.filter((group) => group.id !== groupId);
      return section.id === sectionId
        ? { ...section, groups: insertAt(groups, to, source.groups[from]) }
        : { ...section, groups };
    }),
  };
}

export function moveItem(
  list: ProgressList,
  itemId: string,
  groupId: string,
  index: number,
): ProgressList {
  const groups = list.sections.flatMap((section) => section.groups);
  const source = groups.find((group) => group.items.some((item) => item.id === itemId));
  if (!source || !groups.some((group) => group.id === groupId)) return list;
  const from = source.items.findIndex((item) => item.id === itemId);
  const to = source.id === groupId && index > from ? index - 1 : index;
  if (source.id === groupId && to === from) return list;
  return mapGroups(list, (group) => {
    const items = group.items.filter((item) => item.id !== itemId);
    return group.id === groupId
      ? { ...group, items: insertAt(items, to, source.items[from]) }
      : { ...group, items };
  });
}

export function moveItemToNewGroup(
  list: ProgressList,
  itemId: string,
  sectionId: string,
  index: number,
): ProgressList {
  const item = list.sections.flatMap(sectionItems).find((entry) => entry.id === itemId);
  if (!item || !list.sections.some((section) => section.id === sectionId)) return list;
  const group: Group = { id: newId(), items: [{ ...item, id: newId() }] };
  const inserted = {
    ...list,
    sections: list.sections.map((section) =>
      section.id === sectionId
        ? { ...section, groups: insertAt(section.groups, index, group) }
        : section,
    ),
  };
  return removeItem(inserted, itemId);
}

export function applyDrop(list: ProgressList, id: string, target: DropTarget): ProgressList {
  switch (target.kind) {
    case "section":
      return moveSection(list, id, target.index);
    case "group":
      return moveGroup(list, id, target.sectionId, target.index);
    case "item":
      return moveItem(list, id, target.groupId, target.index);
    case "new-group":
      return moveItemToNewGroup(list, id, target.sectionId, target.index);
  }
}
