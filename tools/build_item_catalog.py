
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from shared.paths import (
    IMAGES_DIR,
    MILESTONE_METADATA_PATH,
    NAMES_PATH,
    NOTES_PATH,
    ROOT_DIR,
)

CATALOG_PATH = ROOT_DIR / "data/generated/item-catalog.json"
MAX_ALTERNATIVES = 24
ICON_KINDS = ("skill", "prayer", "spell", "slayer", "misc")
ICON_SUFFIXES = {".png", ".webp"}


def curated_ids() -> dict[str, int]:
    metadata = json.loads(MILESTONE_METADATA_PATH.read_text())
    curated = {}
    for name, record in metadata.items():
        stem = Path(record["imgUrl"]).stem
        if stem.isdigit():
            curated[name.lower()] = int(stem)
    return curated


def build_items() -> list[list]:
    names = json.loads(NAMES_PATH.read_text())
    noted = set(json.loads(NOTES_PATH.read_text()))
    grouped: dict[str, tuple[str, list[int]]] = {}
    for item_id, name in names.items():
        name = name.strip()
        if item_id in noted or not name or name.lower() == "null" or "<" in name:
            continue
        grouped.setdefault(name.lower(), (name, []))[1].append(int(item_id))

    curated = curated_ids()
    rows = []
    for key, (name, ids) in sorted(grouped.items()):
        default = curated.get(key, ids[0])
        others = [item_id for item_id in ids if item_id != default]
        rows.append([name, default, *others[:MAX_ALTERNATIVES]])
    return rows


def icon_files(kind: str) -> list[str]:
    directory = IMAGES_DIR / f"images/{kind}_icons"
    return sorted(p.name for p in directory.iterdir() if p.suffix in ICON_SUFFIXES)


def main() -> None:
    items_dir = IMAGES_DIR / "images/item_icons"
    catalog = {
        "items": build_items(),
        "bundled": sorted(int(p.stem) for p in items_dir.glob("*.png")),
        "icons": {kind: icon_files(kind) for kind in ICON_KINDS},
    }
    CATALOG_PATH.write_text(
        json.dumps(catalog, separators=(",", ":"), ensure_ascii=False) + "\n"
    )
    print(f"Wrote {len(catalog['items'])} items to {CATALOG_PATH.name}")


if __name__ == "__main__":
    main()
