import bareBones from "@data/generated/milestone-sequence-barebones.json";
import main from "@data/logic/milestone-sequence-main.json";
import retirement from "@data/logic/milestone-sequence-retirement.json";
import { sectionsFromSource, stripMarkers } from "./model";
import type { Preset, PresetSource } from "./types";

const LADLOR = { author: "Ladlor and the Ironscape community", url: "https://ladlorchart.com" };

const community = Object.values(
  import.meta.glob<PresetSource>("@data/presets/*.json", { eager: true, import: "default" }),
);

const sources: PresetSource[] = [
  {
    ...LADLOR,
    id: "ladlor",
    order: 1,
    name: "Ladlor's Progression",
    sections: [
      { name: "Main progression", groups: stripMarkers(main) },
      { name: "Retirement home", groups: stripMarkers(retirement), collapsed: true },
    ],
  },
  {
    ...LADLOR,
    id: "ladlor-bare-bones",
    order: 2,
    name: "Ladlor's Bare Bones",
    sections: [{ name: "Bare bones", groups: stripMarkers(bareBones) }],
  },
  ...community,
];

export const PRESETS: Preset[] = sources
  .sort((a, b) => a.order - b.order)
  .map((source) => ({
    ...source,
    list: {
      id: `preset:${source.id}`,
      name: source.name,
      sections: sectionsFromSource(source.sections, `preset:${source.id}`),
    },
  }));
