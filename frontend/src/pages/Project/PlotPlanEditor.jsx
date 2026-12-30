import React, { useEffect, useRef, useState } from 'react';
import { MousePointer2, Pentagon, Undo2, RotateCcw, Move, ZoomIn, ZoomOut, Road, Trees, Waves, Dumbbell, CarFront, Building2, Upload, Eye, EyeOff, Lock, Unlock, Download, Hand, Maximize } from 'lucide-react';
import './PlotPlanEditor.css';
import { getAuthHeaders, API, API_ORIGIN } from '../../services/api';
import { track } from '../../services/loading';


const round = value => Math.round(value * 10) / 10;

export default function PlotPlanEditor({ projectShape, totalFloats, floatAreas, boundary, blocks, layoutFloats, layoutRoads, layoutAmenities, layoutImage, onChange }) {
  const svgRef = useRef(null);
  const [tool, setTool] = useState('select');
  const [points, setPoints] = useState(boundary || defaultBoundary(projectShape));
  const [zoom, setZoom] = useState(1);
  const [selectedFloat, setSelectedFloat] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [numberDraft, setNumberDraft] = useState('');
  const [selectedObject, setSelectedObject] = useState(null);
  const [objectName, setObjectName] = useState('');
  const [snapping, setSnapping] = useState(true);
  const [boundaryPreset, setBoundaryPreset] = useState(projectShape === 'SQUARE' ? 'square' : projectShape === 'IRREGULAR' ? 'irregular' : 'rectangle');
  const [roads, setRoads] = useState(Array.isArray(layoutRoads) ? layoutRoads : [{ id: 'main-road', name: 'Main Access Road', type: 'ROAD', points: [{x:0,y:890},{x:1000,y:890},{x:1000,y:1000},{x:0,y:1000}] }]);
  const [amenities, setAmenities] = useState(Array.isArray(layoutAmenities) ? layoutAmenities : []);
  const [planImage, setPlanImage] = useState(layoutImage || null);
  const [imageOpacity, setImageOpacity] = useState(Number(layoutImage?.opacity ?? 55));
  const [imageScale, setImageScale] = useState(Number(layoutImage?.scale ?? 100));
  const [imageOffsetX, setImageOffsetX] = useState(Number(layoutImage?.offsetX ?? 0));
  const [imageOffsetY, setImageOffsetY] = useState(Number(layoutImage?.offsetY ?? 0));
  const [imageRotation, setImageRotation] = useState(Number(layoutImage?.rotation ?? 0));
  const [imageLocked, setImageLocked] = useState(Boolean(layoutImage));
  const [uploadingImage, setUploadingImage] = useState(false);
  const [tracePoints, setTracePoints] = useState([]);
  const [traceDraftNumber, setTraceDraftNumber] = useState('');
  const [traceDraftArea, setTraceDraftArea] = useState('');
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);

  function defaultBoundary(shape) {
    if (shape === 'SQUARE') return [{x:100,y:100},{x:900,y:100},{x:900,y:900},{x:100,y:900}];
    if (shape === 'IRREGULAR') return [{x:80,y:130},{x:360,y:70},{x:900,y:170},{x:840,y:850},{x:460,y:920},{x:100,y:760}];
    return [{x:60,y:120},{x:940,y:120},{x:940,y:880},{x:60,y:880}];
  }

  const floatCount = Math.min(Math.max(Number(totalFloats) || 0, 0), 1000);
  const cols = floatCount <= 12 ? 3 : floatCount <= 40 ? 6 : floatCount <= 100 ? 10 : 12;
  const rows = Math.ceil(floatCount / cols);

  const generatedFloats = (blocks?.length ? blocks : [{ id: 1, name: 'Block A', points }]).flatMap((block, blockIndex) => {
    if (blockIndex > 0) return [];
    const left = 120, top = 180, right = 880, bottom = 820;
    const width = (right - left) / cols;
    const height = (bottom - top) / rows;
    return Array.from({ length: floatCount }, (_, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const inset = 4;
      return {
        id: index + 1,
        number: index + 1,
        block: block.name,
        area: Number(floatAreas?.[index] || 0),
        points: [
          {x: round(left + col * width + inset), y: round(top + row * height + inset)},
          {x: round(left + (col + 1) * width - inset), y: round(top + row * height + inset)},
          {x: round(left + (col + 1) * width - inset), y: round(top + (row + 1) * height - inset)},
          {x: round(left + col * width + inset), y: round(top + (row + 1) * height - inset)}
        ]
      };
    });
  });

  const [customFloats, setCustomFloats] = useState(Array.isArray(layoutFloats) && layoutFloats.length ? layoutFloats : (layoutImage ? [] : generatedFloats));

  useEffect(() => {
    if (!Array.isArray(layoutFloats) || !layoutFloats.length) {
      setCustomFloats(planImage ? [] : generatedFloats);
    }
  }, [totalFloats, floatAreas, planImage]);

  const pointString = values => values.map(point => `${point.x},${point.y}`).join(' ');

  function svgPoint(event) {
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: round(((event.clientX - rect.left) / rect.width) * 1000),
      y: round(((event.clientY - rect.top) / rect.height) * 1000)
    };
  }

  function handleCanvasClick(event) {
    const point = svgPoint(event);

    if (tool === 'FLOAT') {
      const snapped = snapping
        ? { x: round(Math.round(point.x / 5) * 5), y: round(Math.round(point.y / 5) * 5) }
        : point;
      setTracePoints(previous => [...previous, snapped]);
      return;
    }

    if (tool === 'boundary') return;

    const amenityTypes = ['PARK', 'POOL', 'GYM', 'CLUBHOUSE', 'PARKING'];
    if (amenityTypes.includes(tool)) {
      const width = tool === 'POOL' ? 180 : 220;
      const height = tool === 'ROAD' ? 70 : 150;
      const names = { PARK: 'Garden', POOL: 'Swimming Pool', GYM: 'Gymnasium', CLUBHOUSE: 'Clubhouse', PARKING: 'Parking' };
      const item = {
        id: `${tool.toLowerCase()}-${Date.now()}`,
        type: tool,
        name: names[tool],
        points: [
          { x: round(point.x - width / 2), y: round(point.y - height / 2) },
          { x: round(point.x + width / 2), y: round(point.y - height / 2) },
          { x: round(point.x + width / 2), y: round(point.y + height / 2) },
          { x: round(point.x - width / 2), y: round(point.y + height / 2) }
        ]
      };
      const next = [...amenities, item];
      setAmenities(next);
      publishLayout(customFloats, points, roads, next);
      setTool('select');
      return;
    }

    if (tool === 'ROAD') {
      const width = 180;
      const item = {
        id: `road-${Date.now()}`,
        name: 'Internal Road',
        type: 'ROAD',
        points: [
          { x: round(point.x - width / 2), y: round(point.y - 35) },
          { x: round(point.x + width / 2), y: round(point.y - 35) },
          { x: round(point.x + width / 2), y: round(point.y + 35) },
          { x: round(point.x - width / 2), y: round(point.y + 35) }
        ]
      };
      const next = [...roads, item];
      setRoads(next);
      publishLayout(customFloats, points, next, amenities);
      setTool('select');
    }
  }

  function undoBoundary() {
    setPoints(previous => {
      if (previous.length <= 3) return previous;
      const next = previous.slice(0, -1);
      publishLayout(customFloats, next, roads, amenities);
      return next;
    });
  }

  function startBoundaryDrag(event, index) {
    event.stopPropagation();
    pushHistory();
    setTool('boundary');
    setDragging({ kind: 'boundary', index });
  }

  function moveBoundaryPoint(event) {
    if (!dragging || dragging.kind !== 'boundary') return;
    const point = svgPoint(event);
    const snapped = snapping
      ? { x: round(Math.round(point.x / 10) * 10), y: round(Math.round(point.y / 10) * 10) }
      : point;

    const next = points.map((current, index) => index === dragging.index
      ? { x: round(Math.min(960, Math.max(40, snapped.x))), y: round(Math.min(960, Math.max(40, snapped.y))) }
      : current);
    setPoints(next);
    publishLayout(customFloats, next, roads, amenities);
  }

  function applyBoundaryPreset(preset) {
    setBoundaryPreset(preset);
    setTool('select');

    const presets = {
      rectangle: [{x:60,y:120},{x:940,y:120},{x:940,y:880},{x:60,y:880}],
      square: [{x:100,y:100},{x:900,y:100},{x:900,y:900},{x:100,y:900}],
      irregular: [{x:80,y:130},{x:360,y:70},{x:900,y:170},{x:840,y:850},{x:460,y:920},{x:100,y:760}]
    };

    const next = presets[preset];
    setPoints(next);
    setCustomFloats(planImage ? [] : generatedFloats);
    onChange?.({ boundary: next, floats: planImage ? [] : generatedFloats, tool: 'select' });
  }

  function resetBoundary() {
    const preset = projectShape === 'SQUARE' ? 'square' : projectShape === 'IRREGULAR' ? 'irregular' : 'rectangle';
    applyBoundaryPreset(preset);
    setCustomFloats(planImage ? [] : generatedFloats);
    setSelectedFloat(null);
    setNumberDraft('');
  }

  function selectFloat(float) {
    setSelectedFloat(float);
    setNumberDraft(String(float.number));
  }

  async function uploadPlanImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await track(fetch(`${API}/projects/layout-image`, { method: 'POST', headers: getAuthHeaders(), body: formData }), true);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to upload project plan image.');

      const nextImage = {
        url: data.url,
        name: data.name,
        opacity: imageOpacity,
        scale: imageScale,
        offsetX: imageOffsetX,
        offsetY: imageOffsetY,
        rotation: imageRotation
      };
      setPlanImage(nextImage);
      setImageLocked(false);
      setCustomFloats([]);
      setTracePoints([]);
      publishLayout([], points, roads, amenities, nextImage);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setUploadingImage(false);
    }
  }

  function updateImageAlignment(field, value) {
    const next = {
      ...(planImage || { url: '', name: '' }),
      opacity: field === 'opacity' ? value : imageOpacity,
      scale: field === 'scale' ? value : imageScale,
      offsetX: field === 'offsetX' ? value : imageOffsetX,
      offsetY: field === 'offsetY' ? value : imageOffsetY,
      rotation: field === 'rotation' ? value : imageRotation
    };

    if (field === 'opacity') setImageOpacity(value);
    if (field === 'scale') setImageScale(value);
    if (field === 'offsetX') setImageOffsetX(value);
    if (field === 'offsetY') setImageOffsetY(value);
    if (field === 'rotation') setImageRotation(value);
    setPlanImage(next.url ? next : planImage);
    if (next.url) publishLayout(customFloats, points, roads, amenities, next);
  }

  function removePlanImage() {
    setPlanImage(null);
    publishLayout(customFloats, points, roads, amenities, null);
  }

  function snapshotLayout() {
    return JSON.stringify({ points, customFloats, roads, amenities, planImage });
  }

  function pushHistory() {
    const snapshot = snapshotLayout();
    setHistory(previous => [...previous.slice(-49), snapshot]);
    setFuture([]);
  }

  function undo() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setFuture(current => [snapshotLayout(), ...current].slice(0, 50));
    setHistory(current => current.slice(0, -1));
    restoreSnapshot(previous);
  }

  function redo() {
    if (!future.length) return;
    const next = future[0];
    setHistory(current => [...current, snapshotLayout()].slice(-50));
    setFuture(current => current.slice(1));
    restoreSnapshot(next);
  }

  function restoreSnapshot(snapshot) {
    try {
      const value = JSON.parse(snapshot);
      setPoints(value.points || []);
      setCustomFloats(value.customFloats || []);
      setRoads(value.roads || []);
      setAmenities(value.amenities || []);
      setPlanImage(value.planImage || null);
      onChange?.({ boundary: value.points || [], floats: value.customFloats || [], roads: value.roads || [], amenities: value.amenities || [], image: value.planImage || null, tool });
    } catch {}
  }

  function publishLayout(nextFloats, nextBoundary = points, nextRoads = roads, nextAmenities = amenities, nextImage = planImage) {
    setCustomFloats(nextFloats);
    onChange?.({ boundary: nextBoundary, floats: nextFloats, roads: nextRoads, amenities: nextAmenities, image: nextImage, tool });
  }

  function publish(nextFloats, nextBoundary = points) {
    publishLayout(nextFloats, nextBoundary, roads, amenities);
  }

  function startDrag(event, float) {
    if (tool !== 'move') return;
    event.stopPropagation();
    const current = svgPoint(event);
    const center = {
      x: float.points.reduce((sum, point) => sum + point.x, 0) / float.points.length,
      y: float.points.reduce((sum, point) => sum + point.y, 0) / float.points.length
    };
    setSelectedFloat(float);
    setNumberDraft(String(float.number));
    setDragging({ id: float.id, offsetX: current.x - center.x, offsetY: current.y - center.y });
  }

  function startFloatPointDrag(event, float, index) {
    event.stopPropagation();
    pushHistory();
    setSelectedFloat(float);
    setDragging({ kind: 'floatPoint', id: float.id, index });
  }

  function moveDrag(event) {
    if (!dragging) return;

    if (dragging.kind === 'floatPoint') {
      const cursor = svgPoint(event);
      const snapped = snapping
        ? { x: round(Math.round(cursor.x / 5) * 5), y: round(Math.round(cursor.y / 5) * 5) }
        : cursor;
      const next = customFloats.map(float => float.id === dragging.id
        ? { ...float, points: float.points.map((point, index) => index === dragging.index
          ? { x: round(Math.min(980, Math.max(20, snapped.x))), y: round(Math.min(980, Math.max(20, snapped.y))) }
          : point) }
        : float);
      setCustomFloats(next);
      publishLayout(next);
      return;
    }

    if (dragging.kind === 'boundary') {
      moveBoundaryPoint(event);
      return;
    }

    const cursor = svgPoint(event);

    if (dragging.kind === 'amenity' || dragging.kind === 'road') {
      const collection = dragging.kind === 'amenity' ? amenities : roads;
      const source = collection.find(item => item.id === dragging.id);
      if (!source) return;
      const center = {
        x: source.points.reduce((sum, point) => sum + point.x, 0) / source.points.length,
        y: source.points.reduce((sum, point) => sum + point.y, 0) / source.points.length
      };
      const dx = round(cursor.x - dragging.offsetX - center.x);
      const dy = round(cursor.y - dragging.offsetY - center.y);
      const moved = collection.map(item => item.id === dragging.id
        ? { ...item, points: item.points.map(point => ({ x: round(point.x + dx), y: round(point.y + dy) })) }
        : item);
      if (dragging.kind === 'amenity') {
        setAmenities(moved);
        publishLayout(customFloats, points, roads, moved);
      } else {
        setRoads(moved);
        publishLayout(customFloats, points, moved, amenities);
      }
      return;
    }

    const source = customFloats.find(float => float.id === dragging.id);
    if (!source) return;
    const center = {
      x: source.points.reduce((sum, point) => sum + point.x, 0) / source.points.length,
      y: source.points.reduce((sum, point) => sum + point.y, 0) / source.points.length
    };
    const dx = round(cursor.x - dragging.offsetX - center.x);
    const dy = round(cursor.y - dragging.offsetY - center.y);

    const next = customFloats.map(float => {
      if (float.id !== dragging.id) return float;
      const moved = {
        ...float,
        points: float.points.map(point => ({
          x: round(Math.min(980, Math.max(20, point.x + dx))),
          y: round(Math.min(980, Math.max(20, point.y + dy)))
        }))
      };
      setSelectedFloat(moved);
      return moved;
    });
    publish(next);
  }

  function startObjectDrag(event, kind, item) {
    event.stopPropagation();
    const cursor = svgPoint(event);
    const center = {
      x: item.points.reduce((sum, point) => sum + point.x, 0) / item.points.length,
      y: item.points.reduce((sum, point) => sum + point.y, 0) / item.points.length
    };
    setSelectedObject({ kind, id: item.id });
    setObjectName(item.name || '');
    setDragging({ kind, id: item.id, offsetX: cursor.x - center.x, offsetY: cursor.y - center.y });
  }

  function updateObjectName() {
    const name = objectName.trim();
    if (!selectedObject || !name) return;
    if (selectedObject.kind === 'amenity') {
      const next = amenities.map(item => item.id === selectedObject.id ? { ...item, name } : item);
      setAmenities(next);
      publishLayout(customFloats, points, roads, next);
    } else {
      const next = roads.map(item => item.id === selectedObject.id ? { ...item, name } : item);
      setRoads(next);
      publishLayout(customFloats, points, next, amenities);
    }
  }

  function deleteSelectedObject() {
    if (!selectedObject) return;
    if (selectedObject.kind === 'amenity') {
      const next = amenities.filter(item => item.id !== selectedObject.id);
      setAmenities(next);
      publishLayout(customFloats, points, roads, next);
    } else {
      const next = roads.filter(item => item.id !== selectedObject.id);
      setRoads(next);
      publishLayout(customFloats, points, next, amenities);
    }
    setSelectedObject(null);
    setObjectName('');
  }

  function bounds(pointsToCheck) {
    const xs = pointsToCheck.map(point => point.x);
    const ys = pointsToCheck.map(point => point.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  }

  function boxesOverlap(firstPoints, secondPoints) {
    const first = bounds(firstPoints);
    const second = bounds(secondPoints);
    return first.minX < second.maxX && first.maxX > second.minX && first.minY < second.maxY && first.maxY > second.minY;
  }

  function finishFloatTrace() {
    if (tracePoints.length < 3) {
      window.alert('Trace at least 3 corners for one float.');
      return;
    }

    const number = Number(traceDraftNumber);
    const area = Number(traceDraftArea);
    if (!Number.isInteger(number) || number < 1) {
      window.alert('Enter a valid float number.');
      return;
    }
    if (!Number.isFinite(area) || area <= 0) {
      window.alert('Enter a valid square-yard value.');
      return;
    }

    if (customFloats.some(float => boxesOverlap(float.points, tracePoints))) {
      window.alert('This traced float overlaps an existing float. Adjust the points first.');
      return;
    }

    const sameNumber = customFloats.find(float => float.number === number);
    if (sameNumber) {
      window.alert(`Float ${number} already exists. Choose a unique float number.`);
      return;
    }

    const next = [...customFloats, {
      id: `float-${number}-${Date.now()}`,
      number,
      block: 'Traced float',
      area,
      points: tracePoints
    }];
    setCustomFloats(next);
    publishLayout(next);
    setTracePoints([]);
    setTraceDraftNumber('');
    setTraceDraftArea('');
  }

  function renumberSelected() {
    if (!selectedFloat) return;
    const nextNumber = Number(numberDraft);
    if (!Number.isInteger(nextNumber) || nextNumber < 1 || nextNumber > floatCount) return;

    const next = customFloats.map(float => {
      if (float.id === selectedFloat.id) return { ...float, number: nextNumber };
      if (float.number === nextNumber) return { ...float, number: selectedFloat.number };
      return float;
    });
    const updated = next.find(float => float.id === selectedFloat.id);
    setSelectedFloat(updated);
    publish(next);
  }

  return (
    <div className="plan-editor full">
      <div className="plan-editor-header">
        <div>
          <h3>Custom plot plan</h3>
          <p>Choose a shape, then drag its corner handles. Every position snaps to the grid.</p>
        </div>
        <div className="plan-tools" aria-label="Plan tools">
          <button type="button" className={tool === 'select' ? 'active' : ''} onClick={() => setTool('select')} title="Select"><MousePointer2 size={16}/></button>
          <button type="button" className={tool === 'pan' ? 'active' : ''} onClick={() => setTool('pan')} title="Pan canvas"><Hand size={16}/></button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} title="Fit canvas"><Maximize size={16}/></button>
          <button type="button" className={tool === 'move' ? 'active' : ''} onClick={() => setTool('move')} title="Drag float"><Move size={16}/></button>
          {planImage && <button type="button" className={tool === 'FLOAT' ? 'active' : ''} onClick={() => { setTool('FLOAT'); setTracePoints([]); }} title="Trace float"><Pentagon size={16}/></button>}
          <button type="button" className={tool === 'boundary' ? 'active' : ''} onClick={() => setTool('boundary')} title="Drag boundary corners"><Pentagon size={16}/></button>
          <button type="button" className={snapping ? 'active' : ''} onClick={() => setSnapping(value => !value)} title="Toggle 10-unit grid snap"><span className="snap-icon">10</span></button>
          <label className="plan-upload-button" title="Upload project plan image">
            <Upload size={16}/>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPlanImage} />
          </label>
          <a className="sample-plan-button" href="/sample-plans/sample-project-plan.svg" target="_blank" rel="noreferrer" title="Open sample project plan">
            <Download size={16}/>
          </a>
          <button type="button" className={tool === 'ROAD' ? 'active' : ''} onClick={() => setTool('ROAD')} title="Add road"><Road size={16}/></button>
          <button type="button" className={tool === 'PARK' ? 'active' : ''} onClick={() => setTool('PARK')} title="Add park"><Trees size={16}/></button>
          <button type="button" className={tool === 'POOL' ? 'active' : ''} onClick={() => setTool('POOL')} title="Add swimming pool"><Waves size={16}/></button>
          <button type="button" className={tool === 'GYM' ? 'active' : ''} onClick={() => setTool('GYM')} title="Add gym"><Dumbbell size={16}/></button>
          <button type="button" className={tool === 'CLUBHOUSE' ? 'active' : ''} onClick={() => setTool('CLUBHOUSE')} title="Add clubhouse"><Building2 size={16}/></button>
          <button type="button" className={tool === 'PARKING' ? 'active' : ''} onClick={() => setTool('PARKING')} title="Add parking"><CarFront size={16}/></button>
          <button type="button" onClick={undo} disabled={!history.length} title="Undo"><Undo2 size={16}/></button>
          <button type="button" onClick={redo} disabled={!future.length} title="Redo"><RotateCcw size={16}/></button>
        </div>
      </div>

      <div className="plan-workspace">
        <aside className="plan-layers">
          <span>LAYERS</span>
          <label><i className="layer-boundary"/>Project boundary</label>
          <label><i className="layer-road"/>Main road</label>
          <label><i className="layer-plot"/>Float plots</label>

          <div className="layout-amenity-list">
            <small>Plan elements</small>
            {roads.map(road => (
              <button type="button" key={road.id} onClick={() => { setSelectedObject({ kind: 'road', id: road.id }); setObjectName(road.name || ''); }}>
                <Road size={12} /><span>{road.name || 'Road'}</span>
              </button>
            ))}
            {amenities.map(amenity => (
              <button type="button" key={amenity.id} onClick={() => { setSelectedObject({ kind: 'amenity', id: amenity.id }); setObjectName(amenity.name || ''); }}>
                <span className={`amenity-list-dot amenity-list-${String(amenity.type).toLowerCase()}`} /><span>{amenity.name || amenity.type}</span>
              </button>
            ))}
          </div>

          {tool === 'FLOAT' && <div className="trace-float-control">
            <small>Trace float</small>
            <span>{tracePoints.length} corners placed</span>
            <label>Float number</label>
            <input type="number" min="1" max={floatCount} value={traceDraftNumber} onChange={event => setTraceDraftNumber(event.target.value)} />
            <label>Square yards</label>
            <input type="number" min=".01" step=".01" value={traceDraftArea} onChange={event => setTraceDraftArea(event.target.value)} />
            <button type="button" onClick={finishFloatTrace}>Finish float</button>
            <button type="button" className="clear" onClick={() => setTracePoints([])}>Clear points</button>
          </div>}

          {selectedObject && <div className="selected-object-control">
            <label>Name</label>
            <input value={objectName} onChange={event => setObjectName(event.target.value)} />
            <div>
              <button type="button" onClick={updateObjectName}>Apply</button>
              <button type="button" className="delete" onClick={deleteSelectedObject}>Delete</button>
            </div>
          </div>}

          {planImage && <div className="plan-image-panel">
            <div className="plan-image-name">
              {imageLocked ? <Lock size={11}/> : <Eye size={11}/>}
              <span>{planImage.name}</span>
            </div>
            <label>Opacity <input type="range" min="10" max="100" value={imageOpacity} onChange={event => updateImageAlignment('opacity', Number(event.target.value))}/><b>{imageOpacity}%</b></label>
            <label>Scale <input type="range" min="50" max="150" value={imageScale} onChange={event => updateImageAlignment('scale', Number(event.target.value))}/><b>{imageScale}%</b></label>
            <label>Offset X <input type="range" min="-200" max="200" value={imageOffsetX} onChange={event => updateImageAlignment('offsetX', Number(event.target.value))}/><b>{imageOffsetX}</b></label>
            <label>Offset Y <input type="range" min="-200" max="200" value={imageOffsetY} onChange={event => updateImageAlignment('offsetY', Number(event.target.value))}/><b>{imageOffsetY}</b></label>
            <label>Rotation <input type="range" min="-180" max="180" value={imageRotation} onChange={event => updateImageAlignment('rotation', Number(event.target.value))}/><b>{imageRotation}°</b></label>
            <button type="button" className="remove-plan-image" onClick={removePlanImage}><EyeOff size={12}/> Remove image</button>
          </div>}

          <div className="boundary-presets">
            <small>Quick boundary</small>
            <button type="button" className={boundaryPreset === 'rectangle' ? 'active' : ''} onClick={() => applyBoundaryPreset('rectangle')}>
              <span className="shape-icon rectangle" />Rectangle
            </button>
            <button type="button" className={boundaryPreset === 'square' ? 'active' : ''} onClick={() => applyBoundaryPreset('square')}>
              <span className="shape-icon square" />Square
            </button>
            <button type="button" className={boundaryPreset === 'irregular' ? 'active' : ''} onClick={() => applyBoundaryPreset('irregular')}>
              <span className="shape-icon irregular" />Irregular
            </button>
          </div>

          <div className="coordinate-readout">
            <small>Selected float</small>
            <strong>{selectedFloat ? `Float ${selectedFloat.number}` : 'None'}</strong>
            {selectedFloat && <>
              <span>{selectedFloat.area || 0} sq. yards</span>
              <div className="float-number-control">
                <label>Float number</label>
                <input type="number" min="1" max={floatCount} value={numberDraft} onChange={event => setNumberDraft(event.target.value)} />
                <button type="button" onClick={renumberSelected}>Apply</button>
              </div>
            </>}
          </div>
        </aside>

        <div className="plan-canvas-wrap">
          <div className="plan-canvas" style={{ transform: `scale(${zoom})` }}>
            <svg ref={svgRef} viewBox="0 0 1000 1000" onClick={handleCanvasClick} onPointerMove={moveDrag} onPointerUp={()=>setDragging(null)} onPointerLeave={()=>setDragging(null)}>
              <defs>
                <pattern id="minorGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#d9e1dc" strokeWidth="1"/>
                </pattern>
                <pattern id="majorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
                  <rect width="100" height="100" fill="url(#minorGrid)"/>
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#cbd7d0" strokeWidth="1.5"/>
                </pattern>
              </defs>
              <rect width="1000" height="1000" fill="url(#majorGrid)"/>
              {planImage?.url && (
                <image
                  href={planImage.url.startsWith('http') ? planImage.url : `${API_ORIGIN}${planImage.url}`}
                  x="0"
                  y="0"
                  width="1000"
                  height="1000"
                  preserveAspectRatio="xMidYMid meet"
                  opacity={(imageOpacity / 100)}
                  transform={`translate(${500 + imageOffsetX} ${500 + imageOffsetY}) rotate(${imageRotation}) scale(${imageScale / 100}) translate(-500 -500)`}
                  pointerEvents={imageLocked ? 'none' : 'auto'}
                />
              )}
              {points.length >= 3 && <polygon className="boundary-polygon" points={pointString(points)} />}
              {points.map((point, index) => (
                <circle
                  key={index}
                  className="boundary-point"
                  cx={point.x}
                  cy={point.y}
                  r="12"
                  onPointerDown={event => startBoundaryDrag(event, index)}
                />
              ))}

              {roads.map(road => (
                <g key={road.id || road.name}>
                  <polygon className="main-road" points={pointString(road.points || [])} onPointerDown={event => startObjectDrag(event, 'road', road)} />
                  {road.name && <text className="road-label" textAnchor="middle" x={(road.points || []).reduce((sum, point) => sum + point.x, 0) / Math.max(1, (road.points || []).length)} y={(road.points || []).reduce((sum, point) => sum + point.y, 0) / Math.max(1, (road.points || []).length)}>{road.name.toUpperCase()}</text>}
                </g>
              ))}

              {tracePoints.length >= 2 && <polyline className="trace-polyline" points={pointString([...tracePoints, tracePoints[0]])}/>} 
              {tracePoints.map((point, index) => <circle key={`trace-${index}`} className="trace-point" cx={point.x} cy={point.y} r="10" />)}

              {amenities.map(amenity => {
                const center = {
                  x: (amenity.points || []).reduce((sum, point) => sum + point.x, 0) / Math.max(1, (amenity.points || []).length),
                  y: (amenity.points || []).reduce((sum, point) => sum + point.y, 0) / Math.max(1, (amenity.points || []).length)
                };
                return (
                  <g key={amenity.id}>
                    <polygon className={`amenity-shape amenity-${String(amenity.type).toLowerCase()}`} points={pointString(amenity.points || [])} onPointerDown={event => startObjectDrag(event, 'amenity', amenity)} />
                    <text className="amenity-label" x={center.x} y={center.y} textAnchor="middle">{amenity.name}</text>
                  </g>
                );
              })}

              {customFloats.map(float => (
                <g key={float.id} onClick={event => {event.stopPropagation(); selectFloat(float);}}>
                  <polygon
                    className={`plan-float ${selectedFloat?.id === float.id ? 'selected' : ''}`}
                    points={pointString(float.points)}
                    onPointerDown={event => startDrag(event, float)}
                  />
                  <text
                    className="float-label"
                    x={(float.points[0].x + float.points[2].x) / 2}
                    y={(float.points[0].y + float.points[2].y) / 2 - 2}
                    textAnchor="middle"
                  >FLOAT {float.number}</text>
                  {floatCount <= 60 && <text
                    className="area-label"
                    x={(float.points[0].x + float.points[2].x) / 2}
                    y={(float.points[0].y + float.points[2].y) / 2 + 24}
                    textAnchor="middle"
                  >{Number(float.area || 0).toLocaleString('en-IN')} SQ.YD</text>}                  {selectedFloat?.id === float.id && float.points.map((point, index) => (
                    <circle
                      key={`float-point-${float.id}-${index}`}
                      className="float-point"
                      cx={point.x}
                      cy={point.y}
                      r="10"
                      onPointerDown={event => startFloatPointDrag(event, float, index)}
                    />
                  ))}                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>

      <div className="plan-editor-footer">
        <div className="plan-status"><span className="ready-dot"/>Normalized coordinates <b>{points.length} boundary points</b></div>
        <div className="zoom-controls">
          <button type="button" onClick={() => setZoom(value => Math.max(.7, value - .1))}><ZoomOut size={15}/></button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom(value => Math.min(1.5, value + .1))}><ZoomIn size={15}/></button>
        </div>
      </div>
    </div>
  );
}
