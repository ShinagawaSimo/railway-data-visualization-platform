import leaflet from 'leaflet';

export const OSM_SOURCES = [
  { key: 'anhui', label: '安徽', file: 'anhui.osm' },
  { key: 'beijing', label: '北京', file: 'beijing.osm' },
  { key: 'chongqing', label: '重庆', file: 'chongqing.osm' },
  { key: 'fujian', label: '福建', file: 'fujian.osm' },
  { key: 'gansu', label: '甘肃', file: 'gansu.osm' },
  { key: 'guangdong', label: '广东', file: 'guangdong.osm' },
  { key: 'guangxi', label: '广西', file: 'guangxi.osm' },
  { key: 'guizhou', label: '贵州', file: 'guizhou.osm' },
  { key: 'hainan', label: '海南', file: 'hainan.osm' },
  { key: 'hebei', label: '河北', file: 'hebei.osm' },
  { key: 'heilongjiang', label: '黑龙江', file: 'heilongjiang.osm' },
  { key: 'henan', label: '河南', file: 'henan.osm' },
  { key: 'hubei', label: '湖北', file: 'hubei.osm' },
  { key: 'hunan', label: '湖南', file: 'hunan.osm' },
  { key: 'innermongolia', label: '内蒙古', file: 'innermongolia.osm' },
  { key: 'jiangsu', label: '江苏', file: 'jiangsu.osm' },
  { key: 'jiangxi', label: '江西', file: 'jiangxi.osm' },
  { key: 'jilin', label: '吉林', file: 'jilin.osm' },
  { key: 'liaoning', label: '辽宁', file: 'liaoning.osm' },
  { key: 'ningxia', label: '宁夏', file: 'ningxia.osm' },
  { key: 'qinghai', label: '青海', file: 'qinghai.osm' },
  { key: 'shaanxi', label: '陕西', file: 'shaanxi.osm' },
  { key: 'shandong', label: '山东', file: 'shandong.osm' },
  { key: 'shanghai', label: '上海', file: 'shanghai.osm' },
  { key: 'shanxi', label: '山西', file: 'shanxi.osm' },
  { key: 'sichuan', label: '四川', file: 'sichuan.osm' },
  { key: 'tianjin', label: '天津', file: 'tianjin.osm' },
  { key: 'tibet', label: '西藏', file: 'tibet.osm' },
  { key: 'xinjiang', label: '新疆', file: 'xinjiang.osm' },
  { key: 'yunnan', label: '云南', file: 'yunnan.osm' },
  { key: 'zhejiang', label: '浙江', file: 'zhejiang.osm' }
];

export const getOsmFiles = (keys) => {
  const keySet = new Set(keys);
  return OSM_SOURCES.filter((source) => keySet.has(source.key)).map((source) => source.file);
};

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:4000';

const requestJson = async (url, options) => {
  const response = await fetch(url, options);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || 'Request failed');
  }
  return response.json();
};

export const updateWayTag = async (file, wayId, prevKey, nextKey, nextValue) => (
  requestJson(`${API_BASE}/api/osm/tags/update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file, wayId, prevKey, nextKey, nextValue }),
  })
);

export const deleteWayTag = async (file, wayId, key) => (
  requestJson(`${API_BASE}/api/osm/tags/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file, wayId, key }),
  })
);

export const addWayTag = async (file, wayId, key, value) => (
  requestJson(`${API_BASE}/api/osm/tags/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file, wayId, key, value }),
  })
);

export const fetchWay = async (file, wayId, includeNonMatching) => {
  const data = await requestJson(
    `${API_BASE}/api/osm/way?file=${encodeURIComponent(file)}&wayId=${encodeURIComponent(wayId)}&includeNonMatching=${includeNonMatching ? '1' : '0'}`
  );
  return data.way;
};

export const buildRailwayLayer = async ({ files, style, includeNonMatching }) => {
  const layerGroup = leaflet.layerGroup();
  const bounds = leaflet.latLngBounds();
  let hasLine = false;
  const features = [];

  for (const fileName of files) {
    try{
      const data = await requestJson(
        `${API_BASE}/api/osm/ways?file=${encodeURIComponent(fileName)}&includeNonMatching=${includeNonMatching ? '1' : '0'}`
      );
      data.ways.forEach((way) => {
        const line = leaflet.polyline(way.coords, {
          ...style,
          ...way.style,
        });
        layerGroup.addLayer(line);
        way.coords.forEach((coord) => bounds.extend(coord));
        hasLine = true;
        features.push({
          layer: line,
          wayId: way.id,
          file: fileName,
          tags: way.tags,
          railwayType: way.meta?.railwayType,
          maxspeed: way.meta?.maxspeed,
          color: way.meta?.color,
          matchEligible: way.meta?.matchEligible,
          style: way.style,
        });
      });
    } 
    catch {
      console.error(`Error loading ${fileName}`);
    }
  }

  return { layerGroup, bounds: hasLine ? bounds : null, hasLine, features };
};
