import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import LZString from "lz-string";
import { buildCatalog, resolveEntry, searchCatalog } from "../src/lists/catalog.ts";
import {
  addItem,
  applyDrop,
  copyList,
  entryFromToken,
  removeItem,
  sectionsFromSource,
  stripMarkers,
} from "../src/lists/model.ts";
import { decodeList, encodeList } from "../src/lists/share.ts";
import type { PresetSource, ProgressList, Token } from "../src/lists/types.ts";

const data = new URL("../../data/", import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, data), "utf8"));
const catalog = buildCatalog(read("generated/item-catalog.json"));

function sample(): ProgressList {
  return {
    id: "l",
    name: "Sample",
    sections: sectionsFromSource(
      [
        { name: "One", groups: [["A", "B", "C"], ["D"]] },
        { name: "Two", groups: [["E"]] },
        { name: "Three", groups: [] },
      ],
      "s",
    ),
  };
}

const names = (list: ProgressList) =>
  list.sections.map((s) => `${s.name}:${s.groups.map((g) => g.items.map((i) => i.name).join("")).join("|")}`);

test("moves items within and between groups", () => {
  const list = sample();
  const move = (id: string, groupId: string, index: number) =>
    names(applyDrop(list, id, { kind: "item", groupId, index }))[0];
  assert.equal(move("s:0:0:0", "s:0:0", 3), "One:BCA|D");
  assert.equal(move("s:0:0:2", "s:0:0", 0), "One:CAB|D");
  assert.equal(move("s:0:0:1", "s:0:0", 2), "One:ABC|D");
  assert.equal(move("s:0:0:0", "s:0:1", 1), "One:BC|DA");
  assert.equal(move("s:0:1:0", "s:0:0", 1), "One:ADBC");
});

test("moves an item into a new group in any section", () => {
  const list = applyDrop(sample(), "s:0:1:0", { kind: "new-group", sectionId: "s:2", index: 0 });
  assert.deepEqual(names(list), ["One:ABC", "Two:E", "Three:D"]);
  const same = applyDrop(sample(), "s:0:1:0", { kind: "new-group", sectionId: "s:0", index: 0 });
  assert.equal(names(same)[0], "One:D|ABC");
});

test("moves groups and sections", () => {
  const list = sample();
  assert.deepEqual(
    names(applyDrop(list, "s:0:0", { kind: "group", sectionId: "s:1", index: 1 })),
    ["One:D", "Two:E|ABC", "Three:"],
  );
  assert.equal(
    names(applyDrop(list, "s:0:0", { kind: "group", sectionId: "s:0", index: 2 }))[0],
    "One:D|ABC",
  );
  assert.deepEqual(names(applyDrop(list, "s:0", { kind: "section", index: 3 })), [
    "Two:E",
    "Three:",
    "One:ABC|D",
  ]);
  assert.deepEqual(names(applyDrop(list, "s:2", { kind: "section", index: 0 })), [
    "Three:",
    "One:ABC|D",
    "Two:E",
  ]);
});

test("ignores unknown drop targets and returns the same list for no-op moves", () => {
  const list = sample();
  assert.equal(applyDrop(list, "s:0:0:0", { kind: "item", groupId: "gone", index: 0 }), list);
  assert.equal(applyDrop(list, "s:0:0:0", { kind: "item", groupId: "s:0:0", index: 1 }), list);
  assert.equal(applyDrop(list, "s:1", { kind: "section", index: 1 }), list);
});

test("removing the last item removes its group", () => {
  assert.equal(names(removeItem(sample(), "s:0:1:0"))[0], "One:ABC");
});

test("copies use fresh ids", () => {
  const list = sample();
  const copy = copyList(list, "Copy", "Sample");
  assert.deepEqual(names(copy), names(list));
  assert.equal(copy.basedOn, "Sample");
  assert.notEqual(copy.sections[0].groups[0].items[0].id, list.sections[0].groups[0].items[0].id);
});

test("share links round-trip names, icons, labels and sections", () => {
  let list = sample();
  list.sections[1].collapsed = true;
  list.basedOn = "Ladlor";
  list = addItem(list, "s:1:0", { id: "x", name: "Quest é", icon: "misc/Quest_point_icon.png", label: "Q" });
  list = addItem(list, "s:1:0", { id: "y", name: "Whip", icon: 4152 });
  const params = new URLSearchParams(`?list=${encodeList(list)}`);
  const decoded = decodeList(params.get("list")!);
  assert.ok(decoded);
  assert.deepEqual(names(decoded), names(list));
  assert.equal(decoded.basedOn, "Ladlor");
  assert.equal(decoded.sections[1].collapsed, true);
  assert.deepEqual(
    decoded.sections[1].groups[0].items.map(({ icon, label }) => [icon, label]),
    [[undefined, undefined], ["misc/Quest_point_icon.png", "Q"], [4152, undefined]],
  );
});

test("share links reject damaged data and outside icons", () => {
  assert.equal(decodeList("nonsense"), null);
  assert.equal(decodeList(encodeList(sample()).slice(0, 20)), null);
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value));
  assert.equal(decodeList(pack({ v: 1, n: "x", s: "bad" })), null);
  assert.equal(decodeList(pack({ v: 1, n: "x", s: [["a", [[5]]]] })), null);
  for (const icon of ["https://evil.example/x.png", "misc/../x.png", "misc/a/b.png"]) {
    const list = decodeList(pack({ v: 1, n: "x", s: [["a", [[["Item", icon]]]]] }));
    assert.equal(list?.sections[0].groups[0].items[0].icon, undefined);
  }
});

test("resolves items, levels, prayers and custom goals", () => {
  const resolve = (name: string) => resolveEntry({ name }, catalog);
  assert.match(resolve("abyssal whip").src, /\/images\/item_icons\/4151\.png$/);
  assert.match(resolve("Cake").src, /^https:\/\/static\.runelite\.net\/cache\/item\/icon\/\d+\.png$/);
  assert.match(resolve("Ultor ring").src, /28307\.png$/);
  assert.deepEqual(
    [resolve("70 ranged").label, resolve("70 ranged").src],
    ["70", "/images/skill_icons/Ranged_icon.webp"],
  );
  assert.match(resolve("Piety").src, /prayer_icons\/Piety\.webp$/);
  assert.equal(resolve("Monkey Madness I").known, false);
  assert.equal(resolve("Monkey Madness I").label, "MM1");
});

test("search ranks exact names first and offers levels", () => {
  assert.equal(searchCatalog(catalog, "abyssal whip")[0].name, "Abyssal whip");
  assert.equal(searchCatalog(catalog, "70 ranged")[0].name, "70 Ranged");
  assert.ok(searchCatalog(catalog, "piety").some(({ kind }) => kind === "Prayer"));
  assert.deepEqual(searchCatalog(catalog, "   "), []);
});

test("every preset entry resolves to a known icon", () => {
  const directory = new URL("presets/", data);
  const files = existsSync(directory) ? readdirSync(directory) : [];
  const presets: PresetSource[] = files.map((file) => read(`presets/${file}`));
  const groups: Token[][] = [
    ...stripMarkers(read("logic/milestone-sequence-main.json")),
    ...stripMarkers(read("logic/milestone-sequence-retirement.json")),
    ...stripMarkers(read("generated/milestone-sequence-barebones.json")),
    ...presets.flatMap((preset) => preset.sections.flatMap((section) => section.groups)),
  ];
  const unknown = groups
    .flat()
    .filter((token) => !resolveEntry(entryFromToken(token, "x"), catalog).known);
  assert.deepEqual(unknown, []);
});
