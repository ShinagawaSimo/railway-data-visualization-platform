from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
import xml.etree.ElementTree as ET


ALLOWED_RAILWAY_TYPES = {"rail", "subway", "monorail", "tram", "lightrail", "light_rail"}


@dataclass
class WayMeta:
    railway_type: str | None
    has_name: bool
    maxspeed: int | None
    color: str | None
    match_eligible: bool


def get_data_dir(project_root: Path) -> Path:
    return project_root / "backend" / "data" / "osm"


def ensure_data_file(project_root: Path, filename: str) -> Path:
    data_dir = get_data_dir(project_root)
    data_dir.mkdir(parents=True, exist_ok=True)
    data_path = data_dir / filename
    if not data_path.exists():
        raise FileNotFoundError(f"OSM file not found: {data_path}")
    return data_path


def parse_maxspeed(value: str) -> int | None:
    match = re.search(r"\d+", value or "")
    if not match:
        return None
    return int(match.group(0))


def normalize_color(color: str | None) -> str | None:
    if not color:
        return None
    if color.startswith("#") or color.startswith("rgb") or color.startswith("hsl"):
        return color
    return f"#{color}"


def get_rail_color(maxspeed: int | None) -> str:
    if maxspeed is None:
        return "#111111"
    if maxspeed > 350:
        return "#7f0f0f"
    if maxspeed > 300:
        return "#c81e1e"
    if maxspeed > 250:
        return "#f97316"
    if maxspeed > 200:
        return "#facc15"
    if maxspeed > 160:
        return "#8b5a2b"
    return "#111111"


def get_rail_weight(maxspeed: int | None) -> float:
    if maxspeed is None:
        return 1.0
    if maxspeed > 350:
        return 4.5
    if maxspeed > 300:
        return 4.0
    if maxspeed > 250:
        return 3.5
    if maxspeed > 200:
        return 3.0
    if maxspeed > 160:
        return 2.2
    return 1.2


def derive_way_meta(tags: list[dict[str, str]]) -> WayMeta:
    railway_type = None
    has_name = False
    maxspeed_value = None
    custom_color = None
    for tag in tags:
        key = tag.get("k", "")
        value = tag.get("v", "")
        if key == "railway":
            railway_type = value
        if key == "name" and value.strip():
            has_name = True
        if key == "maxspeed" and value:
            maxspeed_value = parse_maxspeed(value)
        if key in {"colour", "color"} and value.strip():
            custom_color = value.strip()
    match_eligible = bool(railway_type and railway_type in ALLOWED_RAILWAY_TYPES and has_name)
    return WayMeta(
        railway_type=railway_type,
        has_name=has_name,
        maxspeed=maxspeed_value,
        color=custom_color,
        match_eligible=match_eligible,
    )


def build_way_style(meta: WayMeta, base_style: dict, include_non_matching: bool) -> dict:
    if not meta.match_eligible and include_non_matching:
        return {"color": "#9ca3af", "weight": 1, "opacity": 0.6}
    if meta.railway_type == "rail":
        return {
            "color": get_rail_color(meta.maxspeed),
            "weight": get_rail_weight(meta.maxspeed),
            "opacity": base_style.get("opacity", 0.9),
        }
    return {
        "color": normalize_color(meta.color) or "#111111",
        "weight": base_style.get("weight", 2),
        "opacity": base_style.get("opacity", 0.9),
    }


def read_osm(project_root: Path, filename: str) -> tuple[ET.ElementTree, Path]:
    file_path = ensure_data_file(project_root, filename)
    tree = ET.parse(file_path)
    return tree, file_path


def get_node_map(root: ET.Element) -> dict[str, list[float]]:
    node_map: dict[str, list[float]] = {}
    for node in root.findall("node"):
        node_id = node.get("id")
        lat = node.get("lat")
        lon = node.get("lon")
        if node_id and lat and lon:
            try:
                node_map[node_id] = [float(lat), float(lon)]
            except ValueError:
                continue
    return node_map


def get_way_by_id(root: ET.Element, way_id: str) -> ET.Element | None:
    for way in root.findall("way"):
        if way.get("id") == str(way_id):
            return way
    return None


def extract_tags(way: ET.Element) -> list[dict[str, str]]:
    tags = []
    for tag in way.findall("tag"):
        tags.append({"k": tag.get("k", ""), "v": tag.get("v", "")})
    return tags


def build_way_payload(
    way: ET.Element,
    node_map: dict[str, list[float]],
    include_non_matching: bool,
    base_style: dict,
) -> dict | None:
    tags = extract_tags(way)
    meta = derive_way_meta(tags)
    if not meta.railway_type:
        return None
    if not meta.match_eligible and not include_non_matching:
        return None
    coords = []
    for nd in way.findall("nd"):
        ref = nd.get("ref")
        if ref and ref in node_map:
            coords.append(node_map[ref])
    if len(coords) < 2:
        return None
    style = build_way_style(meta, base_style, include_non_matching)
    return {
        "id": way.get("id"),
        "coords": coords,
        "tags": tags,
        "meta": {
            "railwayType": meta.railway_type,
            "hasName": meta.has_name,
            "maxspeed": meta.maxspeed,
            "color": meta.color,
            "matchEligible": meta.match_eligible,
        },
        "style": style,
    }


def list_ways(project_root: Path, filename: str, include_non_matching: bool, base_style: dict) -> list[dict]:
    tree, _ = read_osm(project_root, filename)
    root = tree.getroot()
    node_map = get_node_map(root)
    ways = []
    for way in root.findall("way"):
        payload = build_way_payload(way, node_map, include_non_matching, base_style)
        if payload:
            ways.append(payload)
    return ways


def get_way(project_root: Path, filename: str, way_id: str, include_non_matching: bool, base_style: dict) -> dict | None:
    tree, _ = read_osm(project_root, filename)
    root = tree.getroot()
    node_map = get_node_map(root)
    way = get_way_by_id(root, way_id)
    if way is None:
        return None
    return build_way_payload(way, node_map, include_non_matching, base_style)


def update_tag(project_root: Path, filename: str, way_id: str, prev_key: str, next_key: str | None, next_value: str | None) -> None:
    tree, file_path = read_osm(project_root, filename)
    root = tree.getroot()
    way = get_way_by_id(root, way_id)
    if way is None:
        raise ValueError("Way not found")
    for tag in way.findall("tag"):
        if tag.get("k") == prev_key:
            tag.set("k", next_key or prev_key)
            tag.set("v", next_value or "")
            tree.write(file_path, encoding="utf-8", xml_declaration=True)
            return
    raise ValueError("Tag not found")


def delete_tag(project_root: Path, filename: str, way_id: str, key: str) -> None:
    tree, file_path = read_osm(project_root, filename)
    root = tree.getroot()
    way = get_way_by_id(root, way_id)
    if way is None:
        raise ValueError("Way not found")
    for tag in list(way.findall("tag")):
        if tag.get("k") == key:
            way.remove(tag)
    tree.write(file_path, encoding="utf-8", xml_declaration=True)


def add_tag(project_root: Path, filename: str, way_id: str, key: str, value: str | None) -> None:
    tree, file_path = read_osm(project_root, filename)
    root = tree.getroot()
    way = get_way_by_id(root, way_id)
    if way is None:
        raise ValueError("Way not found")
    tag = ET.Element("tag")
    tag.set("k", key)
    tag.set("v", value or "")
    way.append(tag)
    tree.write(file_path, encoding="utf-8", xml_declaration=True)
