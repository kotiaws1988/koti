
import React, { useEffect, useState } from 'react';
import { request, ask, say, API, getAuthHeaders } from '../../services/api';
import { Actions, Table, Status, Modal } from '../../components/Common';
import PlotPlanEditor from './PlotPlanEditor';
import PublicExtras, { EMPTY_EXTRAS, extrasFromProject, extrasToPayload } from './PublicExtras';
import LocationPicker from '../../components/LocationPicker';
import { MapPin } from 'lucide-react';
import { track } from '../../services/loading';

async function uploadGalleryImages(fileList, current, setText) {
  const files = [...fileList];
  let text = current;
  for (const file of files) {
    const body = new FormData();
    body.append('file', file);
    try {
      const response = await track(fetch(`${API}/projects/gallery-image`, { method: 'POST', headers: getAuthHeaders(), body }), true);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Upload failed');
      text = text.trim() ? `${text.trim()}\n${data.url}` : data.url;
      setText(text);
    } catch (error) {
      say(`${file.name}: ${error.message}`);
    }
  }
}

const APPROVAL_OPTIONS = ['HMDA Approved', 'DTCP Approved', 'RERA Registered', 'Clear Title', 'Gram Panchayat Approved', 'Municipality Approved', 'Bank Loan Approved', 'Non-Agricultural (NA) Converted'];
function ApprovalPicker({ value, onChange }) {
  const [custom, setCustom] = useState('');
  const selected = String(value || '').split('\n').map(x => x.trim()).filter(Boolean);
  const set = list => onChange(list.join('\n'));
  const toggle = o => set(selected.includes(o) ? selected.filter(x => x !== o) : [...selected, o]);
  const add = () => { const t = custom.trim(); if (t && !selected.some(x => x.toLowerCase() === t.toLowerCase())) set([...selected, t]); setCustom(''); };
  const extras = selected.filter(x => !APPROVAL_OPTIONS.includes(x));
  return (
    <div className="pe-approvals">
      <p className="pe-hint">Select only approvals that are verified for this project. <b>{selected.length} selected</b></p>
      <div className="pe-checks">
        {APPROVAL_OPTIONS.map(o => (
          <label key={o} className={selected.includes(o) ? 'on' : ''}><input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} /><i>{selected.includes(o) ? '✓' : '+'}</i>{o}</label>
        ))}
        {extras.map(o => (
          <label key={o} className="on"><input type="checkbox" checked onChange={() => toggle(o)} /><i>✓</i>{o}<button type="button" className="pe-x" aria-label={`Remove ${o}`} onClick={e => { e.preventDefault(); toggle(o); }}>×</button></label>
        ))}
      </div>
      <div className="pe-inline">
        <input value={custom} maxLength={80} placeholder="Add another approval, e.g. LP No. 1786/HMDA" onChange={e => setCustom(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="pe-add solid" onClick={add} disabled={!custom.trim()}>+ Add</button>
      </div>
    </div>
  );
}

export default function Project({ refresh }) {

  const [projects, setProjects] = useState([]);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationMetadata, setLocationMetadata] = useState(null);
  const [count, setCount] = useState('');
  const [areas, setAreas] = useState([]);
  const [totalAcres, setTotalAcres] = useState('');
  const totalArea = totalAcres === '' ? '' : String(Math.round(Number(totalAcres) * 4840 * 100) / 100);
  const [publicDescription, setPublicDescription] = useState('');
  const [startingPrice, setStartingPrice] = useState('');
  const [galleryText, setGalleryText] = useState('');
  const [extras, setExtras] = useState(EMPTY_EXTRAS);
  const [publicVisible, setPublicVisible] = useState(false);
  const [publicStatus, setPublicStatus] = useState('');
  const [publicType, setPublicType] = useState('');
  const [publicApprovalsText, setPublicApprovalsText] = useState('');
  const [shape, setShape] = useState('RECTANGLE');
  const [layoutGeometry, setLayoutGeometry] = useState({ boundary: [], roads: [], amenities: [], floats: [] });

  const [detail, setDetail] = useState(null);
  const [floats, setFloats] = useState([]);

  const [saving, setSaving] = useState(false);
  const [projectRecord, setProjectRecord] = useState(null);
  const [editProjectDraft, setEditProjectDraft] = useState(null);
  const [floatRecord, setFloatRecord] = useState(null);
  const [editFloatDraft, setEditFloatDraft] = useState(null);

  // Normalize names for duplicate checking.
  // Green Valley, green valley and " Green Valley " are duplicates.
  const normalizeName = value =>
    String(value || '').trim().toLowerCase();

  const enteredCount = Number(count);

  const total =
    Number.isInteger(enteredCount) &&
    enteredCount >= 1 &&
    enteredCount <= 1000
      ? enteredCount
      : 0;

  const allocated = areas.reduce(
    (sum, value) => sum + (Number(value) || 0),
    0
  );

  const duplicateName =
    name.trim().length > 0 &&
    projects.some(
      project =>
        normalizeName(project.name) === normalizeName(name)
    );

  const nameValid =
    name.trim().length > 0 &&
    name.trim().length <= 150 &&
    !duplicateName;

  const locationValid =
    location.trim().length > 0 &&
    location.trim().length <= 200;

  const countValid =
    Number.isInteger(enteredCount) &&
    enteredCount >= 1 &&
    enteredCount <= 1000;

  const totalAreaValid = Number(totalArea) > 0;

  const areasValid =
    total > 0 &&
    areas.length === total &&
    areas.every(value => Number(value) > 0);

  const areaValid =
    totalAreaValid &&
    areasValid &&
    allocated <= Number(totalArea);

  const canCreate =
    nameValid &&
    locationValid &&
    countValid &&
    totalAreaValid &&
    areasValid &&
    areaValid &&
    !saving;

  // Keep the float area inputs in sync with total float count.
  useEffect(() => {
    setAreas(previous =>
      Array.from(
        { length: total },
        (_, index) => previous[index] ?? ''
      )
    );
  }, [total]);

  // Load projects.
  const load = async () => {
    try {
      const data = await request('/projects');
      setProjects(data || []);
    } catch (error) {
      say(error.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // =========================
  // CREATE PROJECT
  // =========================

  async function create(event) {
    event.preventDefault();

    if (!nameValid) {
      say(
        duplicateName
          ? 'Project name already exists. Please enter a different name.'
          : 'Enter a valid project name.'
      );
      return;
    }

    if (!locationValid) {
      say('Project location is required.');
      return;
    }

    if (!countValid) {
      say('Total floats must be between 1 and 1000.');
      return;
    }

    if (!totalAreaValid) {
      say('Total project area must be greater than zero.');
      return;
    }

    if (!areasValid) {
      say('Enter a valid square-yard value for every float.');
      return;
    }

    if (allocated > Number(totalArea)) {
      say('Allocated float area cannot exceed total project area.');
      return;
    }

    // Backend also performs this duplicate check.
    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        location: location.trim(),
        totalFloats: total,
        totalSquareYards: Number(totalArea),
        projectShape: shape,
        locationAddress: location.trim(),
        locationLatitude: locationMetadata?.latitude ?? null,
        locationLongitude: locationMetadata?.longitude ?? null,
        squareYards: areas.map(Number),
        publicDescription,
        startingPrice: startingPrice === '' ? null : Number(startingPrice),
        publicVisible,
        galleryUrls: galleryText.split(/\r?\n/).map(url => url.trim()).filter(Boolean),
        publicStatus: publicStatus || null,
        publicType: publicType || null,
        publicApprovals: publicApprovalsText,
        ...extrasToPayload(extras),
        layout: {
          boundary: layoutGeometry.boundary,
          roads: layoutGeometry.roads?.length ? layoutGeometry.roads : [{ name: 'Main Access Road', points: [{x:0,y:890},{x:1000,y:890},{x:1000,y:1000},{x:0,y:1000}] }],
          amenities: layoutGeometry.amenities || [],
          image: layoutGeometry.image || null,
          floats: layoutGeometry.floats
        }
      };

      await request('/projects', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      say('Project created successfully.');

      setName('');
      setLocation('');
      setLocationMetadata(null);
      setCount('');
      setAreas([]);
      setTotalAcres('');
      setPublicDescription('');
      setStartingPrice('');
      setGalleryText('');
      setExtras(EMPTY_EXTRAS);
      setPublicVisible(false);
      setPublicStatus('');
      setPublicType('');
      setPublicApprovalsText('');
      setShape('RECTANGLE');
      setLayoutGeometry({ boundary: [], roads: [], amenities: [], image: null, floats: [] });

      await load();

      if (refresh) {
        refresh();
      }

    } catch (error) {
      say(error.message);
    } finally {
      setSaving(false);
    }
  }

  // =========================
  // VIEW PROJECT
  // =========================

  async function view(project) {
    try {
      const data = await request(
        `/projects/${project.id}/floats`
      );

      setDetail(project);
      setFloats(data || []);
      setProjectRecord(project);

    } catch (error) {
      say(error.message);
    }
  }

  // =========================
  // EDIT PROJECT NAME
  // =========================

  function edit(project) {
    setEditProjectDraft({
      id: project.id,
      name: project.name,
      publicDescription: project.publicDescription || '',
      startingPrice: project.startingPrice ?? '',
      publicVisible: Boolean(project.publicVisible),
      galleryText: (project.galleryUrls || []).join('\n'),
      publicStatus: project.publicStatus || '',
      publicType: project.publicType || '',
      publicApprovalsText: (project.publicApprovals || []).join('\n'),
      extras: extrasFromProject(project)
    });
  }

  async function saveProjectEdit(event) {
    event.preventDefault();
    const updatedName = editProjectDraft.name.trim();

    if (!updatedName) {
      say('Project name is required.');
      return;
    }

    if (updatedName.length > 150) {
      say('Project name cannot exceed 150 characters.');
      return;
    }

    const duplicate = projects.some(item =>
      item.id !== editProjectDraft.id &&
      normalizeName(item.name) === normalizeName(updatedName)
    );

    if (duplicate) {
      say('Another project already uses this name.');
      return;
    }

    try {
      await request(`/projects/${editProjectDraft.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: updatedName,
          publicDescription: editProjectDraft.publicDescription,
          startingPrice: editProjectDraft.startingPrice === '' ? null : Number(editProjectDraft.startingPrice),
          publicVisible: editProjectDraft.publicVisible,
          galleryUrls: editProjectDraft.galleryText.split(/\r?\n/).map(url => url.trim()).filter(Boolean),
          publicStatus: editProjectDraft.publicStatus || null,
          publicType: editProjectDraft.publicType || null,
          publicApprovals: editProjectDraft.publicApprovalsText,
          ...extrasToPayload(editProjectDraft.extras)
        })
      });
      setEditProjectDraft(null);
      say('Project updated successfully.');
      await load();
      if (detail?.id === editProjectDraft.id) {
        setDetail({ ...detail, name: updatedName });
      }
      if (refresh) refresh();
    } catch (error) {
      say(error.message);
    }
  }

  // =========================
  // DELETE PROJECT
  // =========================

  async function del(project) {

    const confirmed = ask(
      `Delete project "${project.name}"?\n\nProjects with booking history cannot be deleted.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await request(`/projects/${project.id}`, {
        method: 'DELETE'
      });

      say('Project deleted successfully.');

      if (detail?.id === project.id) {
        setDetail(null);
        setFloats([]);
      }

      await load();

      if (refresh) {
        refresh();
      }

    } catch (error) {
      say(error.message);
    }
  }

  // =========================
  // EDIT FLOAT AREA
  // =========================

  function editFloat(float) {
    setEditFloatDraft({ id: float.id, floatNumber: float.floatNumber, squareYards: float.squareYards });
  }

  async function saveFloatEdit(event) {
    event.preventDefault();
    const yards = Number(editFloatDraft.squareYards);

    if (!Number.isFinite(yards) || yards <= 0) {
      say('Square yards must be greater than zero.');
      return;
    }

    try {
      await request(`/floats/${editFloatDraft.id}`, {
        method: 'PUT',
        body: JSON.stringify({ squareYards: yards })
      });
      const data = await request(`/projects/${detail.id}/floats`);
      setFloats(data || []);
      setEditFloatDraft(null);
      say('Float area updated successfully.');
      if (refresh) refresh();
    } catch (error) {
      say(error.message);
    }
  }

  // =========================
  // UI
  // =========================

  return (
    <section>

      <div className="section-head">
        <div>
          <h2>Project</h2>
          <p>
            Create and maintain projects and individual float areas
          </p>
        </div>
      </div>

      {/* CREATE PROJECT FORM */}

      <form className="panel form project-add" onSubmit={create}>

        <div className="full pa-section">
          <span className="pa-num">1</span>
          <div><h3>Basic details</h3><p>Name, location and size of the project.</p></div>
        </div>

        <div className="field">
          <label>Project name</label>

          <input
            type="text"
            required
            maxLength={150}
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="e.g. Green Valley"
          />

          {duplicateName && (
            <small style={{ color: '#dc2626' }}>
              This project name already exists.
            </small>
          )}

          {name.trim().length > 150 && (
            <small style={{ color: '#dc2626' }}>
              Project name cannot exceed 150 characters.
            </small>
          )}
        </div>

        <div className="field">
          <label>Project location</label>

          <div className="location-input-row">
            <input
              type="text"
              required
              maxLength={200}
              value={location}
              onChange={event => setLocation(event.target.value)}
              placeholder="Enter project location"
            />
            <button type="button" className="secondary location-picker-button" onClick={() => setLocationPickerOpen(true)}>
              <MapPin size={15}/> Select from map
            </button>
          </div>
          {locationMetadata && <small className="selected-location-meta">
            {locationMetadata.latitude.toFixed(6)}, {locationMetadata.longitude.toFixed(6)}
          </small>}
        </div>

        <div className="field">
          <label>Project shape</label>

          <select
            value={shape}
            onChange={event => setShape(event.target.value)}
          >
            <option value="RECTANGLE">Rectangle</option>
            <option value="SQUARE">Square</option>
            <option value="IRREGULAR">Irregular</option>
            <option value="CUSTOM">Custom plotted layout</option>
          </select>
        </div>

        <div className="field">
          <label>Total project area (acres)</label>

          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={totalAcres}
            onChange={event => setTotalAcres(event.target.value)}
            placeholder="Enter total area in acres"
          />
          {totalAcres !== '' && <small>= {Number(totalArea).toLocaleString('en-IN')} sq. yards (1 acre = 4,840 sq. yards). Plot areas below are entered in sq. yards.</small>}
        </div>

        <div className="field">
          <label>Total floats</label>

          <input
            type="number"
            required
            min="1"
            max="1000"
            step="1"
            value={count}
            onChange={event => setCount(event.target.value)}
            placeholder="e.g. 200"
          />
        </div>


        <div className="full pa-section">
          <span className="pa-num">2</span>
          <div><h3>Plot layout</h3><p>Set the area of every plot. The total must fit within the project area.</p></div>
        </div>

        {(shape === 'CUSTOM' || shape === 'IRREGULAR') && total > 0 && (
          <PlotPlanEditor
            projectShape={shape}
            totalFloats={total}
            floatAreas={areas}
            boundary={layoutGeometry.boundary}
            layoutFloats={layoutGeometry.floats}
            layoutRoads={layoutGeometry.roads}
            layoutAmenities={layoutGeometry.amenities}
            layoutImage={layoutGeometry.image}
            onChange={geometry => {
              setLayoutGeometry(previous => ({
                boundary: geometry.boundary?.length ? geometry.boundary : previous.boundary,
                floats: geometry.floats || previous.floats,
                roads: geometry.roads || previous.roads,
                amenities: geometry.amenities || previous.amenities,
                image: geometry.image !== undefined ? geometry.image : previous.image
              }));
              if (geometry.image && Array.isArray(geometry.floats)) {
                const tracedAreas = [...geometry.floats]
                  .sort((first, second) => Number(first.number) - Number(second.number))
                  .map(float => String(float.area || ''));
                if (tracedAreas.length) setAreas(tracedAreas);
              }
            }}
          />
        )}

        {count && !countValid && (
          <p className="full area-warning">
            Total floats must be a whole number between 1 and 1000.
          </p>
        )}

        {/* FLOAT-WISE AREA INPUTS */}

        {total > 0 && (
          <>
            <div className="full pa-floats-head">
              <h3>Float-wise square yards ({total})</h3>
              {totalAreaValid && <button type="button" className="secondary" onClick={() => setAreas(Array.from({ length: total }, () => String(Math.round((Number(totalArea) / total) * 100) / 100)))}>Split area equally</button>}
            </div>

            <div className="float-grid full">

              {areas.map((value, index) => (
                <div className="field" key={index}>

                  <label>
                    Float {index + 1} · Square yards
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={value}
                    onChange={event =>
                      setAreas(previous =>
                        previous.map((item, itemIndex) =>
                          itemIndex === index
                            ? event.target.value
                            : item
                        )
                      )
                    }
                  />

                </div>
              ))}

            </div>
          </>
        )}

        <details className="full public-project-fields pa-public" open={publicVisible || undefined}>
          <summary>
            <span className="pa-num">3</span>
            <span className="pa-summary-text"><strong>Public website details</strong><small>Optional. Shown on your shareable project page only when published.</small></span>
            <span className={`pa-badge ${publicVisible ? 'on' : ''}`}>{publicVisible ? 'Published' : 'Draft'}</span>
          </summary>
          <div className="form">
            <div className="field">
              <label>Project status</label>
              <select value={publicStatus} onChange={event => setPublicStatus(event.target.value)}>
                <option value="">Not specified</option>
                <option value="ONGOING">Ongoing</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div className="field">
              <label>Project type</label>
              <select value={publicType} onChange={event => setPublicType(event.target.value)}>
                <option value="">Not specified</option>
                <option value="VILLA_PLOT">Villa plots</option>
                <option value="OPEN_PLOT">Open plots</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="field full">
              <label>Approvals <span className="muted">(optional, tap to select)</span></label>
              <ApprovalPicker value={publicApprovalsText} onChange={setPublicApprovalsText} />
            </div>
          </div>
          <div className="field">
            <label>Project description</label>
            <textarea maxLength={2000} rows={3} value={publicDescription} onChange={event => setPublicDescription(event.target.value)} placeholder="Describe the project for prospective buyers" />
          </div>
          <div className="field">
            <label>Starting price (₹, optional)</label>
            <input type="number" min="0" step="0.01" value={startingPrice} onChange={event => setStartingPrice(event.target.value)} placeholder="Enter starting price" />
          </div>
          <div className="field">
            <label>Gallery media URLs (optional, one HTTPS URL per line)</label>
            <textarea rows={3} value={galleryText} onChange={event => setGalleryText(event.target.value)} placeholder="Image links, MP4/WebM files, or YouTube/Vimeo links" />
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => { uploadGalleryImages(event.target.files, galleryText, setGalleryText); event.target.value = ''; }} />
            <small>Upload project photos (JPG, PNG, WEBP, up to 10 MB each) or paste links. Up to 12 items. The first image is the cover on the public site.</small>
            {galleryText.split('\n').map(line => line.trim()).filter(Boolean).length > 0 && (
              <div className="pa-gallery">
                {galleryText.split('\n').map(line => line.trim()).filter(Boolean).map((url, index) => (
                  <figure key={url + index} className={index === 0 ? 'cover' : ''}>
                    {/\.(mp4|webm)(\?|$)|youtu|vimeo/i.test(url) ? <span className="pa-video">Video</span> : <img src={url} alt="" loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />}
                    {index === 0 && <em>Cover</em>}
                    <button type="button" aria-label="Remove media" onClick={() => setGalleryText(galleryText.split('\n').map(line => line.trim()).filter(Boolean).filter((_, i) => i !== index).join('\n'))}>×</button>
                  </figure>
                ))}
              </div>
            )}
          </div>
          <PublicExtras value={extras} onChange={setExtras} />
          <label className="public-publish-toggle">
            <input type="checkbox" checked={publicVisible} onChange={event => setPublicVisible(event.target.checked)} />
            Publish this project on the public website
          </label>
        </details>

        {/* AREA SUMMARY + ACTION BAR */}

        <div className="full pa-bar">
          <div className="pa-bar-info">
            <div className="pa-progress" aria-hidden="true">
              <i className={allocated > Number(totalArea || 0) ? 'over' : ''} style={{ width: `${Math.min(100, Number(totalArea) > 0 ? (allocated / Number(totalArea)) * 100 : 0)}%` }} />
            </div>
            <p className={areaValid ? 'area-ok' : 'area-warning'}>
              Allocated {allocated.toFixed(2)} / {Number(totalArea || 0).toFixed(2)} sq. yards
              {' · '}Remaining {(Number(totalArea || 0) - allocated).toFixed(2)}
              {total > 0 && <> {' · '}{total} plots</>}
            </p>
            {totalAreaValid && allocated > Number(totalArea) && (
              <p style={{ color: '#dc2626', margin: 0 }}>Allocated area cannot exceed the total project area.</p>
            )}
          </div>
          <button type="submit" disabled={!canCreate}>
            {saving ? 'Creating...' : 'Create project'}
          </button>
        </div>

      </form>

      {/* PROJECT DASHBOARD */}

      <div className="panel">

        <h3>Project dashboard</h3>

        <Table
          headers={[
            'Project',
            'Location',
            'Total floats',
            'Public website',
            'Project status',
            'Project type',
            'Actions'
          ]}
          rows={projects.map(project => [
            project.name,
            project.location || '-',
            project.totalFloats,
            project.publicVisible ? 'Published' : 'Private',
            project.publicStatus || 'Not specified',
            project.publicType || 'Not specified',

            <Actions
              key={project.id}
              onView={() => view(project)}
              onEdit={() => edit(project)}
              onDelete={() => del(project)}
            />
          ])}
        />

      </div>

      {/* FLOAT DETAILS */}

      {detail && (

        <div className="panel">

          <div className="section-head">

            <div>
              <h3>
                {detail.name} – Float details
              </h3>

              <p>
                Location: {detail.location || '-'}
              </p>

              <p>
                View all float numbers, areas and availability
              </p>
            </div>

            <button
              type="button"
              className="secondary"
              onClick={() => {
                setDetail(null);
                setFloats([]);
              }}
            >
              Close
            </button>

          </div>

          <Table
            headers={[
              'Float no',
              'Square yards',
              'Status',
              'Actions'
            ]}
            rows={floats.map(float => [
              float.floatNumber,
              float.squareYards,

              <Status
                key={`status-${float.id}`}
                value={float.status}
              />,

              <Actions
                key={`actions-${float.id}`}
                onView={() => setFloatRecord(float)}
                onEdit={
                  float.status === 'AVAILABLE'
                    ? () => editFloat(float)
                    : null
                }
              />
            ])}
          />

        </div>
      )}

      <Modal open={Boolean(projectRecord)} title={projectRecord?.name || 'Project'} subtitle={projectRecord?.location || 'Project details'} onClose={()=>setProjectRecord(null)} footer={<button type="button" className="secondary" onClick={()=>setProjectRecord(null)}>Close</button>}>
        {projectRecord&&<div className="modal-detail-grid">
          <div className="modal-detail"><small>Project name</small><strong>{projectRecord.name}</strong></div>
          <div className="modal-detail"><small>Location</small><strong>{projectRecord.location || '-'}</strong></div>
          <div className="modal-detail"><small>Total floats</small><strong>{projectRecord.totalFloats}</strong></div>
          <div className="modal-detail"><small>Project shape</small><strong>{projectRecord.projectShape || 'RECTANGLE'}</strong></div>
          <div className="modal-detail"><small>Total area</small><strong>{projectRecord.totalSquareYards ? `${(projectRecord.totalSquareYards / 4840).toFixed(2)} acres` : '-'}</strong></div>
          <div className="modal-detail"><small>Coordinates</small><strong>{projectRecord.latitude != null && projectRecord.longitude != null ? `${projectRecord.latitude}, ${projectRecord.longitude}` : '-'}</strong></div>
          <div className="modal-detail"><small>Owner</small><strong>{projectRecord.ownerUsername || '-'}</strong></div>
        </div>}
      </Modal>

      <Modal open={Boolean(editProjectDraft)} title="Edit project" subtitle="Manage project details shown on the public website" onClose={()=>setEditProjectDraft(null)} footer={<><button type="button" className="secondary" onClick={()=>setEditProjectDraft(null)}>Cancel</button><button type="submit" form="project-edit-form">Save changes</button></>}>
        {editProjectDraft&&<form id="project-edit-form" className="modal-edit-form" onSubmit={saveProjectEdit}>
          <div className="field"><label>Project name</label><input required maxLength={150} value={editProjectDraft.name} onChange={e=>setEditProjectDraft({...editProjectDraft,name:e.target.value})}/></div>
          <div className="field"><label>Project status</label><select value={editProjectDraft.publicStatus} onChange={e=>setEditProjectDraft({...editProjectDraft,publicStatus:e.target.value})}><option value="">Not specified</option><option value="ONGOING">Ongoing</option><option value="COMPLETED">Completed</option></select></div>
          <div className="field"><label>Project type</label><select value={editProjectDraft.publicType} onChange={e=>setEditProjectDraft({...editProjectDraft,publicType:e.target.value})}><option value="">Not specified</option><option value="VILLA_PLOT">Villa plots</option><option value="OPEN_PLOT">Open plots</option><option value="OTHER">Other</option></select></div>
          <div className="field"><label>Approvals (one per line)</label><textarea rows={2} maxLength={500} value={editProjectDraft.publicApprovalsText} onChange={e=>setEditProjectDraft({...editProjectDraft,publicApprovalsText:e.target.value})} placeholder="Only verified approvals"/></div>
          <div className="field"><label>Public description</label><textarea rows={3} maxLength={2000} value={editProjectDraft.publicDescription} onChange={e=>setEditProjectDraft({...editProjectDraft,publicDescription:e.target.value})}/></div>
          <PublicExtras value={editProjectDraft.extras} onChange={extrasValue=>setEditProjectDraft(draft=>({...draft,extras:extrasValue}))} />
          <div className="field"><label>Starting price (₹, optional)</label><input type="number" min="0" step="0.01" value={editProjectDraft.startingPrice} onChange={e=>setEditProjectDraft({...editProjectDraft,startingPrice:e.target.value})}/></div>
          <div className="field"><label>Gallery media URLs (one HTTPS URL per line)</label><textarea rows={4} value={editProjectDraft.galleryText} onChange={e=>setEditProjectDraft({...editProjectDraft,galleryText:e.target.value})} placeholder="Image links, MP4/WebM files, or YouTube/Vimeo links"/></div>
          <div className="field"><label>Upload project photos</label><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>{uploadGalleryImages(e.target.files, editProjectDraft.galleryText, text=>setEditProjectDraft(draft=>({...draft,galleryText:text}))); e.target.value='';}}/></div>
          <label className="public-publish-toggle"><input type="checkbox" checked={editProjectDraft.publicVisible} onChange={e=>setEditProjectDraft({...editProjectDraft,publicVisible:e.target.checked})}/> Publish this project on the public website</label>
        </form>}
      </Modal>

      <Modal open={Boolean(floatRecord)} title={`Float ${floatRecord?.floatNumber || ''}`} subtitle="Float inventory details" onClose={()=>setFloatRecord(null)} footer={<button type="button" className="secondary" onClick={()=>setFloatRecord(null)}>Close</button>}>
        {floatRecord&&<div className="modal-detail-grid">
          <div className="modal-detail"><small>Float number</small><strong>{floatRecord.floatNumber}</strong></div>
          <div className="modal-detail"><small>Square yards</small><strong>{floatRecord.squareYards}</strong></div>
          <div className="modal-detail"><small>Status</small><Status value={floatRecord.status}/></div>
        </div>}
      </Modal>

      <Modal open={Boolean(editFloatDraft)} title={`Edit float ${editFloatDraft?.floatNumber || ''}`} subtitle="Update available float area" onClose={()=>setEditFloatDraft(null)} footer={<><button type="button" className="secondary" onClick={()=>setEditFloatDraft(null)}>Cancel</button><button type="submit" form="float-edit-form">Save changes</button></>}>
        {editFloatDraft&&<form id="float-edit-form" className="modal-edit-form" onSubmit={saveFloatEdit}>
          <div className="field"><label>Square yards</label><input required type="number" min=".01" step=".01" value={editFloatDraft.squareYards} onChange={e=>setEditFloatDraft({...editFloatDraft,squareYards:e.target.value})}/></div>
        </form>}
      </Modal>

      <LocationPicker
        open={locationPickerOpen}
        onClose={() => setLocationPickerOpen(false)}
        initialValue={location}
        onSelect={selection => {
          setLocation(selection.address);
          setLocationMetadata(selection);
        }}
      />

    </section>
  );
}
