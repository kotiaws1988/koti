
import React, { useEffect, useState, useCallback } from 'react';
import { request, say, API_ORIGIN } from '../../services/api';
import './PlotLayout.css';

export default function PlotLayout() {
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [floats, setFloats] = useState([]);
  const [mode, setMode] = useState('site');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadFloats = useCallback(async () => {
    if (!projectId) {
      setFloats([]);
      return;
    }
    setLoading(true);
    try {
      const data = await request(`/projects/${projectId}/floats`);
      setFloats(Array.isArray(data) ? data : []);
    } catch (e) {
      say(e.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    request('/projects')
      .then(data => {
        setProjects(data);
        if (data.length) setProjectId(String(data[0].id));
      })
      .catch(e => say(e.message));
  }, []);

  useEffect(() => {
    loadFloats();
  }, [loadFloats]);

  const available = floats.filter(f => f.status === 'AVAILABLE').length;
  const booked = floats.filter(f => f.status === 'BOOKED').length;
  const inactive = floats.length - available - booked;

  const selectedFloat = floats.find(f => f.id === selected);
  const selectedProject = projects.find(project => String(project.id) === String(projectId));
  const projectShape = String(selectedProject?.projectShape || 'RECTANGLE').toLowerCase();
  const hasSavedLayout =
    Array.isArray(selectedProject?.layout?.boundary) &&
    selectedProject.layout.boundary.length >= 3 &&
    floats.some(float => Array.isArray(float.polygon) && float.polygon.length >= 3);

  // Display actual database floats in sequential site-plan blocks.
  // Plot ordering is illustrative until real plot coordinates are stored.
  const blockSize = 6;
  const blocks = [];
  for (let i = 0; i < floats.length; i += blockSize) {
    blocks.push(floats.slice(i, i + blockSize));
  }

  const plotClass = f =>
    f.status === 'AVAILABLE' ? 'site-available' :
    f.status === 'BOOKED' ? 'site-booked' : 'site-inactive';

  const renderPlot = f => (
    <button
      key={f.id}
      className={`site-plot ${plotClass(f)} ${selected === f.id ? 'plot-selected' : ''}`}
      onClick={() => setSelected(f.id)}
    >
      <strong>{f.floatNumber}</strong>
      <span>{f.squareYards} Sq.Yds</span>
      <small>{f.status}</small>
    </button>
  );

  return (
    <section className="site-layout-page">

      <div className="section-head">
        <div>
          <h2>Plot Layout</h2>
          <p>Residential venture master plan</p>
        </div>
        <button className="site-refresh" onClick={loadFloats}>
          ↻ Refresh
        </button>
      </div>

      <div className="panel site-controls">
        <div className="field">
          <label>Select Project</label>
          <select value={projectId} onChange={e => {
            setProjectId(e.target.value);
            setSelected(null);
          }}>
            <option value="">Select project</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Layout View</label>
          <select value={mode} onChange={e => setMode(e.target.value)}>
            <option value="site">Master Site Plan</option>
            <option value="compact">Compact Site Plan</option>
          </select>
        </div>
      </div>

      <div className="site-statistics">
        <div><span>Total Plots</span><strong>{floats.length}</strong></div>
        <div className="stat-green"><span>Available</span><strong>{available}</strong></div>
        <div className="stat-red"><span>Booked</span><strong>{booked}</strong></div>
        <div className="stat-grey"><span>Inactive</span><strong>{inactive}</strong></div>
      </div>

      <div className="panel master-plan-panel">

        <div className="master-plan-header">
          <div>
            <h3>{selectedProject?.name || 'RESIDENTIAL PLOT DEVELOPMENT'}</h3>
            <p>{hasSavedLayout ? 'Saved project layout · Exact coordinate plan' : `${projectShape.toUpperCase()} layout · Legacy generated preview`} · Select a plot to view details</p>
          </div>
          <div className="master-legend">
            <span><i className="green-key" /> Available</span>
            <span><i className="red-key" /> Booked</span>
            <span><i className="grey-key" /> Inactive</span>
          </div>
        </div>

        {loading ? (
          <div className="site-empty">Loading site plan...</div>
        ) : floats.length === 0 ? (
          <div className="site-empty">No plots found for this project.</div>
        ) : (
          <div className={`venture-plan ${mode} shape-${projectShape}`}>

            {!hasSavedLayout && <div className="main-road">
              <span>MAIN ACCESS ROAD</span>
            </div>}

            {hasSavedLayout && (
              <svg className="saved-plan-canvas" viewBox="0 0 1000 1000" role="img" aria-label="Saved project plot layout">
                {selectedProject?.layout?.image?.url && (
                  <image
                    href={selectedProject.layout.image.url.startsWith('http') ? selectedProject.layout.image.url : `${API_ORIGIN}${selectedProject.layout.image.url}`}
                    x="0"
                    y="0"
                    width="1000"
                    height="1000"
                    preserveAspectRatio="xMidYMid meet"
                    opacity={Number(selectedProject.layout.image.opacity ?? 55) / 100}
                    transform={`translate(${500 + Number(selectedProject.layout.image.offsetX || 0)} ${500 + Number(selectedProject.layout.image.offsetY || 0)}) rotate(${Number(selectedProject.layout.image.rotation || 0)}) scale(${Number(selectedProject.layout.image.scale || 100) / 100}) translate(-500 -500)`}
                  />
                )}
                {selectedProject?.layout?.boundary?.length >= 3 && (
                  <polygon
                    className="saved-boundary"
                    points={selectedProject.layout.boundary.map(point => `${point.x},${point.y}`).join(' ')}
                  />
                )}
                {(selectedProject?.layout?.roads || []).map((road, index) => {
                  const roadPoints = road.points || [];
                  const center = {
                    x: roadPoints.reduce((sum, point) => sum + Number(point.x || 0), 0) / Math.max(1, roadPoints.length),
                    y: roadPoints.reduce((sum, point) => sum + Number(point.y || 0), 0) / Math.max(1, roadPoints.length)
                  };
                  return (
                    <g key={road.id || index}>
                      <polygon className="saved-road" points={roadPoints.map(point => `${point.x},${point.y}`).join(' ')} />
                      {road.name && <text className="saved-road-label" x={center.x} y={center.y} textAnchor="middle">{road.name}</text>}
                    </g>
                  );
                })}
                {(selectedProject?.layout?.amenities || []).map(amenity => {
                  const amenityPoints = amenity.points || [];
                  const center = {
                    x: amenityPoints.reduce((sum, point) => sum + Number(point.x || 0), 0) / Math.max(1, amenityPoints.length),
                    y: amenityPoints.reduce((sum, point) => sum + Number(point.y || 0), 0) / Math.max(1, amenityPoints.length)
                  };
                  return (
                    <g key={amenity.id || amenity.name}>
                      <polygon className={`saved-amenity amenity-${String(amenity.type).toLowerCase()}`} points={amenityPoints.map(point => `${point.x},${point.y}`).join(' ')} />
                      <text className="saved-amenity-label" x={center.x} y={center.y} textAnchor="middle">{amenity.name}</text>
                    </g>
                  );
                })}
                {floats.map(float => {
                  const polygon = Array.isArray(float.polygon) ? float.polygon : [];
                  if (!polygon.length) return null;
                  const points = polygon.map(point => `${point.x},${point.y}`).join(' ');
                  const center = {
                    x: polygon.reduce((sum, point) => sum + Number(point.x || 0), 0) / polygon.length,
                    y: polygon.reduce((sum, point) => sum + Number(point.y || 0), 0) / polygon.length
                  };
                  return (
                    <g key={float.id} onClick={() => setSelected(float.id)}>
                      <polygon
                        className={`saved-plot ${float.status === 'BOOKED' ? 'saved-booked' : 'saved-available'} ${selected === float.id ? 'saved-selected' : ''}`}
                        points={points}
                      />
                      <text className="saved-plot-label" x={center.x} y={center.y} textAnchor="middle">{float.floatNumber}</text>
                    </g>
                  );
                })}
              </svg>
            )}

            {!hasSavedLayout && <div className="venture-land">
              {blocks.map((block, index) => (
                <React.Fragment key={index}>

                  <div className="plot-block">
                    <div className="block-label">
                      BLOCK {String.fromCharCode(65 + index)}
                    </div>
                    <div className="plot-row">
                      {block.slice(0, 3).map(renderPlot)}
                    </div>
                    <div className="plot-row">
                      {block.slice(3, 6).map(renderPlot)}
                    </div>
                  </div>

                  {index !== blocks.length - 1 && (
                    <div className="cross-road">
                      <span>30' WIDE INTERNAL ROAD</span>
                    </div>
                  )}

                </React.Fragment>
              ))}
            </div>}

            <div className="main-road bottom-access">
              <span>INTERNAL ACCESS ROAD</span>
            </div>

          </div>
        )}

        <div className="plan-note">
          <span>North ↑</span>
          <span>Plot arrangement is a conceptual preview, not a surveyed land map.</span>
        </div>
      </div>

      {selectedFloat && (
        <div className="panel site-selected-details">
          <div>
            <h3>Selected Plot Details</h3>
            <div className="detail-grid">
              <p>Float Number: <strong>{selectedFloat.floatNumber}</strong></p>
              <p>Area: <strong>{selectedFloat.squareYards} Sq.Yds</strong></p>
              <p>Status: <strong>{selectedFloat.status}</strong></p>
            </div>
          </div>
          <button className="site-refresh" onClick={() => setSelected(null)}>
            Close
          </button>
        </div>
      )}

    </section>
  );
}
