import './MainMap.css'; 
import React, { useEffect, useMemo, useRef, useState } from 'react';
import leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { OSM_SOURCES, addWayTag, buildRailwayLayer, deleteWayTag, fetchWay, getOsmFiles, updateWayTag } from './osmLayer';
import LineEditorPanel from './LineEditorPanel';

delete leaflet.Icon.Default.prototype._getIconUrl;
leaflet.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

const MainMap = () => {

  const [mapLoaded, setMapLoaded] = useState(false);
  const [isSelectorOpen, setIsSelectorOpen] = useState(true);
  const [showNonMatching, setShowNonMatching] = useState(false);
  const [activeFeature, setActiveFeature] = useState(null);
  const [editorPosition, setEditorPosition] = useState(null);
  const [editorLatLng, setEditorLatLng] = useState(null);
  
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const loadIdRef = useRef(0);
  const activeLayerRef = useRef(null);
  const featureMapRef = useRef(new Map());
  const prevSelectionRef = useRef('');
  const prevShowNonMatchingRef = useRef(false);

  const INITIAL_VIEW = {
    center: [35.8617, 104.1954],
    zoom: 5,
  }

  const allKeys = useMemo(() => OSM_SOURCES.map((source) => source.key), []);
  const [selectedKeys, setSelectedKeys] = useState([]);

  useEffect(() => {
    initializeMap();
    return () => {
      cleanupMap();
    }
  }, []);

  const initializeMap = () => {
    try{
      const mapContainer = document.getElementById('leaflet-map');
      if(!mapContainer) {
        console.error('Map container not found');
        return;
      }

      if(mapContainer.offsetHeight === 0) {
        mapContainer.style.height = '100%';
        console.log('Set map container height to 100%');
      }
      if(mapContainer.offsetWidth === 0) {
        mapContainer.style.width = '100%';
        console.log('Set map container width to 100%');
      }

      const map = leaflet.map('leaflet-map', {
        attributionControl: false,
        zoomControl: false,
      }).setView(INITIAL_VIEW.center, INITIAL_VIEW.zoom);
      mapRef.current = map;

      const baseLayer = leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
        minZoom: 1,
        tileSize: 256,
        zoomOffset: 0
      });
      baseLayer.addTo(map);

      leaflet.control.zoom({
        position: 'topright',
        zoomInText: '+',
        zoomOutText: '-',
      }).addTo(map);

      setTimeout(() => {
        map.invalidateSize();
        console.log('Map size invalidated');
      }, 100);

      refreshRailwayLayer(selectedKeys, showNonMatching);
    }
    catch{
      console.error('Error initializing map');
      setMapLoaded(false);
    }
  };

  const refreshRailwayLayer = async (keys, includeNonMatching, options = {}) => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const loadId = loadIdRef.current + 1;
    loadIdRef.current = loadId;
    setMapLoaded(true);

    closeEditor();
    if (layerGroupRef.current) {
      layerGroupRef.current.remove();
      layerGroupRef.current = null;
    }

    const files = getOsmFiles(keys);
    if (files.length === 0) {
      setMapLoaded(false);
      return;
    }

    try{
      const { layerGroup, bounds, hasLine, features } = await buildRailwayLayer({
        files,
        style: {
          color: '#2563eb',
          weight: 2,
          opacity: 0.9,
        },
        includeNonMatching,
      });

      if (loadId !== loadIdRef.current) {
        return;
      }

      if (hasLine) {
        const featureMap = new Map();
        features.forEach((feature) => {
          featureMap.set(feature.wayId, feature);
          feature.layer.on('click', (event) => {
            const currentFeature = featureMapRef.current.get(feature.wayId) || feature;
            handleLineClick(currentFeature, event.latlng);
          });
        });
        featureMapRef.current = featureMap;
        layerGroup.addTo(map);
        if (bounds && options.fitBounds !== false) {
          map.fitBounds(bounds, { padding: [24, 24] });
        }
        layerGroupRef.current = layerGroup;
      } else {
        featureMapRef.current = new Map();
      }
    } finally {
      if (loadId === loadIdRef.current) {
        setMapLoaded(false);
      }
    }
  };

  useEffect(() => {
    const signature = selectedKeys.join('|');
    const selectedChanged = prevSelectionRef.current !== signature;
    const showChanged = prevShowNonMatchingRef.current !== showNonMatching;
    if (selectedChanged || showChanged) {
      refreshRailwayLayer(selectedKeys, showNonMatching, { fitBounds: selectedChanged });
    }
    prevSelectionRef.current = signature;
    prevShowNonMatchingRef.current = showNonMatching;
  }, [selectedKeys, showNonMatching]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !editorLatLng) {
      return;
    }
    const updatePosition = () => {
      const point = map.latLngToContainerPoint(editorLatLng);
      setEditorPosition({ x: point.x + 12, y: point.y + 12 });
    };
    updatePosition();
    map.on('move', updatePosition);
    map.on('zoom', updatePosition);
    return () => {
      map.off('move', updatePosition);
      map.off('zoom', updatePosition);
    };
  }, [editorLatLng]);

  const toggleProvince = (key) => {
    setSelectedKeys((prev) => (
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    ));
  };

  const selectAll = () => {
    setSelectedKeys(allKeys);
  };

  const clearAll = () => {
    setSelectedKeys([]);
  };

  const handleLineClick = (feature, latlng) => {
    if (activeLayerRef.current && activeFeature?.style) {
      activeLayerRef.current.setStyle(activeFeature.style);
    }
    activeLayerRef.current = feature.layer;
    const highlightWeight = Math.max((feature.style?.weight || 2) + 2, 3);
    feature.layer.setStyle({
      color: '#22c55e',
      weight: highlightWeight,
      opacity: 1,
    });
    setActiveFeature(feature);
    setEditorLatLng(latlng);
  };

  const updateSingleWay = async (file, wayId) => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    try{
      const layerGroup = layerGroupRef.current;
      const featureMap = featureMapRef.current;
      const way = await fetchWay(file, wayId, showNonMatching);
      if (!way) {
        const existing = featureMap.get(wayId);
        if (existing) {
          layerGroup?.removeLayer(existing.layer);
          featureMap.delete(wayId);
        }
        if (activeFeature?.wayId === wayId) {
          closeEditor();
        }
        return;
      }

      let feature = featureMap.get(wayId);
      if (!feature) {
        const line = leaflet.polyline(way.coords, way.style);
        const newFeature = {
          layer: line,
          wayId: way.id,
          file,
          tags: way.tags,
          railwayType: way.meta?.railwayType,
          maxspeed: way.meta?.maxspeed,
          color: way.meta?.color,
          matchEligible: way.meta?.matchEligible,
          style: way.style,
        };
        line.on('click', (event) => handleLineClick(newFeature, event.latlng));
        layerGroup?.addLayer(line);
        featureMap.set(wayId, newFeature);
        feature = newFeature;
      } else {
        feature.tags = way.tags;
        feature.railwayType = way.meta?.railwayType;
        feature.maxspeed = way.meta?.maxspeed;
        feature.color = way.meta?.color;
        feature.matchEligible = way.meta?.matchEligible;
        feature.style = way.style;
        feature.layer.setStyle(way.style);
      }

      if (activeFeature?.wayId === wayId) {
        setActiveFeature({ ...feature });
        if (activeLayerRef.current === feature.layer) {
          const highlightWeight = Math.max((feature.style?.weight || 2) + 2, 3);
          feature.layer.setStyle({
            color: '#22c55e',
            weight: highlightWeight,
            opacity: 1,
          });
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  const closeEditor = () => {
    if (activeLayerRef.current && activeFeature?.style) {
      activeLayerRef.current.setStyle(activeFeature.style);
    }
    activeLayerRef.current = null;
    setActiveFeature(null);
    setEditorLatLng(null);
    setEditorPosition(null);
  };

  const handleSaveTag = async ({ file, wayId, prevKey, nextKey, nextValue }) => {
    try{
      await updateWayTag(file, wayId, prevKey, nextKey, nextValue);
      await updateSingleWay(file, wayId);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteTag = async ({ file, wayId, key }) => {
    try{
      await deleteWayTag(file, wayId, key);
      await updateSingleWay(file, wayId);
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddTag = async ({ file, wayId, key, value }) => {
    try{
      await addWayTag(file, wayId, key, value);
      await updateSingleWay(file, wayId);
    } catch (error) {
      console.error(error);
    }
  };

  const cleanupMap = () => {
    if(mapRef.current) {
      try{
        closeEditor();
        if (layerGroupRef.current) {
          layerGroupRef.current.remove();
          layerGroupRef.current = null;
        }
        mapRef.current.eachLayer((layer) => {
          mapRef.current.removeLayer(layer);
        });
        mapRef.current.remove();
        mapRef.current = null;
        console.log('Map cleaned up');
      } 
      catch{
        console.error('Error cleaning up map');
      }
    }
  };
  return (
    <div className="main-map-container">
      <div className="map-header">
        <h1 className="map-title">中国铁路地图</h1>
      </div> 
      <div className="map-body">
        <div
          id="leaflet-map"
          className="leaflet-map-container"
        />
        <div className="map-toolbar">
          <button
            type="button"
            className="toolbar-toggle"
            onClick={() => setIsSelectorOpen((prev) => !prev)}
          >
            {isSelectorOpen ? '折叠省份' : '展开省份'}
          </button>
          {isSelectorOpen && (
            <div className="toolbar-panel">
              <div className="toolbar-actions">
                <button type="button" className="toolbar-action" onClick={selectAll}>
                  全选
                </button>
                <button type="button" className="toolbar-action" onClick={clearAll}>
                  清空
                </button>
              </div>
              <label className="toolbar-toggle-row">
                <input
                  type="checkbox"
                  checked={showNonMatching}
                  onChange={(event) => setShowNonMatching(event.target.checked)}
                />
                <span>显示不符合条件线路</span>
              </label>
              <div className="toolbar-list">
                {OSM_SOURCES.map((source) => (
                  <label key={source.key} className="toolbar-item">
                    <input
                      type="checkbox"
                      checked={selectedKeys.includes(source.key)}
                      onChange={() => toggleProvince(source.key)}
                    />
                    <span>{source.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
        <LineEditorPanel
          feature={activeFeature}
          position={editorPosition}
          onClose={closeEditor}
          onSaveTag={handleSaveTag}
          onDeleteTag={handleDeleteTag}
          onAddTag={handleAddTag}
        />
        {mapLoaded && (
          <div className="map-loading">
            <div className="loading-spinner"></div>
            <p>Loading map...</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default MainMap;
