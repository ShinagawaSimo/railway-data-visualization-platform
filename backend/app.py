from __future__ import annotations

from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS

from osm_service import add_tag, delete_tag, get_way, list_ways, update_tag


app = Flask(__name__)
CORS(app)

PROJECT_ROOT = Path(__file__).resolve().parents[1]


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


@app.get("/api/osm/ways")
def api_list_ways():
    file = request.args.get("file")
    if not file:
        return jsonify({"error": "file is required"}), 400
    include_non_matching = request.args.get("includeNonMatching") in {"1", "true", "True"}
    ways = list_ways(PROJECT_ROOT, file, include_non_matching, {"color": "#2563eb", "weight": 2, "opacity": 0.9})
    return jsonify({"ways": ways})


@app.get("/api/osm/way")
def api_get_way():
    file = request.args.get("file")
    way_id = request.args.get("wayId")
    if not file or not way_id:
        return jsonify({"error": "file and wayId are required"}), 400
    include_non_matching = request.args.get("includeNonMatching") in {"1", "true", "True"}
    way = get_way(PROJECT_ROOT, file, way_id, include_non_matching, {"color": "#2563eb", "weight": 2, "opacity": 0.9})
    return jsonify({"way": way})


@app.post("/api/osm/tags/update")
def api_update_tag():
    payload = request.get_json(silent=True) or {}
    file = payload.get("file")
    way_id = payload.get("wayId")
    prev_key = payload.get("prevKey")
    if not file or not way_id or not prev_key:
        return jsonify({"error": "file, wayId, prevKey are required"}), 400
    update_tag(PROJECT_ROOT, file, way_id, prev_key, payload.get("nextKey"), payload.get("nextValue"))
    return jsonify({"ok": True})


@app.post("/api/osm/tags/delete")
def api_delete_tag():
    payload = request.get_json(silent=True) or {}
    file = payload.get("file")
    way_id = payload.get("wayId")
    key = payload.get("key")
    if not file or not way_id or not key:
        return jsonify({"error": "file, wayId, key are required"}), 400
    delete_tag(PROJECT_ROOT, file, way_id, key)
    return jsonify({"ok": True})


@app.post("/api/osm/tags/add")
def api_add_tag():
    payload = request.get_json(silent=True) or {}
    file = payload.get("file")
    way_id = payload.get("wayId")
    key = payload.get("key")
    if not file or not way_id or not key:
        return jsonify({"error": "file, wayId, key are required"}), 400
    add_tag(PROJECT_ROOT, file, way_id, key, payload.get("value"))
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=4000, debug=False)
