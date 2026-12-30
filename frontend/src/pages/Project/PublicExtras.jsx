import React, { useEffect, useState } from 'react';
import { API, getAuthHeaders, say } from '../../services/api';
import './PublicExtras.css';
import { track } from '../../services/loading';

export const EMPTY_EXTRAS = { highlights: '', layoutPlan: '', nearby: '', progress: '', hmdaLpNo: '', reraNo: '', brochureUrl: '' };

export function extrasFromProject(project) {
  return {
    highlights: (project.publicHighlights || []).join('\n'),
    layoutPlan: (project.publicLayoutPlan || []).join('\n'),
    nearby: (project.publicNearby || []).join('\n'),
    progress: (project.publicProgress || []).join('\n'),
    hmdaLpNo: project.hmdaLpNo || '',
    reraNo: project.reraNo || '',
    brochureUrl: project.brochureUrl || ''
  };
}

export function extrasToPayload(extras) {
  return {
    publicHighlights: extras.highlights,
    publicLayoutPlan: extras.layoutPlan,
    publicNearby: extras.nearby,
    publicProgress: extras.progress,
    hmdaLpNo: extras.hmdaLpNo,
    reraNo: extras.reraNo,
    brochureUrl: extras.brochureUrl
  };
}

const HIGHLIGHT_OPTIONS = [
  '100% Clear Title', 'Gated Community', '24/7 Security', 'Overhead Water Tank', 'Water Pipeline', 'BT Roads',
  'Street Lights', 'Underground Electricity', 'Underground Drainage', 'Landscaped Parks', 'Pollution Free',
  'Immediate Registration', 'Bank Loan Facility', 'Vastu Compliant'
];
const NEARBY_GROUPS = ['IT, Aerospace & Industry', 'Education & Health', 'Connectivity & Landmarks', 'Shopping & Leisure'];
const STEP_STATES = ['Completed', 'In progress', 'Upcoming'];

const parseRows = (text, size) => String(text || '').split('\n').map(line => line.trim()).filter(Boolean).map(line => {
  const parts = line.split('|').map(part => part.trim());
  while (parts.length < size) parts.push('');
  return parts.slice(0, size);
});
const serializeRows = rows => rows.filter(row => row[0].trim() || row[1].trim()).map(row => row.map(part => part.trim()).join(' | ').replace(/( \| )+$/, '')).join('\n');

function RowEditor({ title, hint, text, onText, size, blank, addLabel, columns, renderCells, icon, emptyText, suggestions = [], footer }) {
  const [rows, setRows] = useState(() => parseRows(text, size));
  useEffect(() => {
    if (serializeRows(rows) !== text.trim() && serializeRows(parseRows(text, size)) !== serializeRows(rows)) setRows(parseRows(text, size));
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = next => { setRows(next); onText(serializeRows(next)); };
  const update = (index, column, value) => commit(rows.map((row, i) => i === index ? row.map((cell, c) => c === column ? value : cell) : row));
  return (
    <div className="pe-card">
      <div className="pe-card-head">
        <span className="pe-icon">{icon}</span>
        <div><h4>{title}</h4><p>{hint}</p></div>
        <span className={`pe-count${rows.length ? ' on' : ''}`}>{rows.length ? `${rows.length} added` : 'Empty'}</span>
      </div>
      {rows.length === 0 && (
        <div className="pe-empty">
          <p>{emptyText}</p>
          {suggestions.length > 0 && (
            <div className="pe-suggest"><span>Quick add:</span>{suggestions.map(item => (
              <button type="button" key={item.join('|')} onClick={() => commit([...rows, [...item]])}>+ {item[0]}</button>
            ))}</div>
          )}
        </div>
      )}
      {rows.length > 0 && <div className="pe-row pe-row-head" style={{ gridTemplateColumns: `28px ${columns}` }}><span />{renderCells.heads.map(head => <span key={head}>{head}</span>)}<span /></div>}
      {rows.map((row, index) => (
        <div className="pe-row" style={{ gridTemplateColumns: `28px ${columns}` }} key={index}>
          <span className="pe-num">{index + 1}</span>
          {renderCells.cells(row, (column, value) => update(index, column, value))}
          <button type="button" className="pe-remove" aria-label="Remove row" title="Remove" onClick={() => commit(rows.filter((_, i) => i !== index))}>×</button>
        </div>
      ))}
      {footer && rows.length > 0 && footer(rows)}
      <button type="button" className="pe-add" onClick={() => setRows([...rows, [...blank]])}>+ {addLabel}</button>
    </div>
  );
}

export default function PublicExtras({ value, onChange }) {
  const [newHighlight, setNewHighlight] = useState('');
  const [uploading, setUploading] = useState(false);
  const set = key => event => onChange({ ...value, [key]: event.target.value });
  const patch = key => text => onChange({ ...value, [key]: text });
  const selected = value.highlights.split('\n').map(line => line.trim()).filter(Boolean);
  const toggle = option => patch('highlights')((selected.includes(option) ? selected.filter(item => item !== option) : [...selected, option]).join('\n'));
  function addHighlight() {
    const text = newHighlight.trim();
    if (!text) return;
    if (!selected.some(entry => entry.toLowerCase() === text.toLowerCase())) patch('highlights')([...selected, text].join('\n'));
    setNewHighlight('');
  }
  async function uploadBrochure(file) {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    setUploading(true);
    try {
      const response = await track(fetch(`${API}/projects/brochure`, { method: 'POST', headers: getAuthHeaders(), body }), true);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Upload failed');
      onChange({ ...value, brochureUrl: data.url });
    } catch (error) {
      say(error.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="pe-wrap">
      <div className="pe-intro">
        <h3>Public page details</h3>
        <p>Everything below appears on the project's public page. Fill what you have; empty sections are hidden automatically.</p>
      </div>

      <div className="pe-card">
        <div className="pe-card-head">
          <span className="pe-icon">✨</span>
          <div><h4>Highlights</h4><p>Tap to select what this project offers, or add your own.</p></div>
          <span className={`pe-count${selected.length ? ' on' : ''}`}>{selected.length} selected</span>
        </div>
        <div className="pe-tools">
          <button type="button" onClick={() => patch('highlights')([...new Set([...selected, ...HIGHLIGHT_OPTIONS])].join('\n'))}>Select all</button>
          <button type="button" onClick={() => patch('highlights')(selected.filter(item => !HIGHLIGHT_OPTIONS.includes(item)).join('\n'))}>Clear common</button>
        </div>
        <div className="pe-checks">
          {HIGHLIGHT_OPTIONS.map(option => (
            <label key={option} className={selected.includes(option) ? 'on' : ''}><input type="checkbox" checked={selected.includes(option)} onChange={() => toggle(option)} /><i>{selected.includes(option) ? '✓' : '+'}</i>{option}</label>
          ))}
        </div>
        <div className="pe-inline">
          <input value={newHighlight} maxLength={80} placeholder="Add your own, e.g. Club house" onChange={event => setNewHighlight(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addHighlight(); } }} />
          <button type="button" className="pe-add solid" onClick={addHighlight} disabled={!newHighlight.trim()}>+ Add</button>
        </div>
        {selected.filter(item => !HIGHLIGHT_OPTIONS.includes(item)).length > 0 && (
          <div className="pe-chips">{selected.filter(item => !HIGHLIGHT_OPTIONS.includes(item)).map(item => (
            <span key={item}>{item}<button type="button" aria-label={`Remove ${item}`} onClick={() => patch('highlights')(selected.filter(entry => entry !== item).join('\n'))}>×</button></span>
          ))}</div>
        )}
      </div>

      <RowEditor
        title="Layout plan"
        hint="How the land is divided, e.g. Plotted Area, Roads, Parks. Percentages are worked out for you."
        text={value.layoutPlan} onText={patch('layoutPlan')} size={3} blank={['', '', 'sq.m']} addLabel="Add area" icon="📐"
        emptyText="No areas yet. Add how the land is divided and we will show the percentages."
        suggestions={[['Plotted Area', '', 'sq.m'], ['Roads', '', 'sq.m'], ['Parks & Open Space', '', 'sq.m'], ['Utilities', '', 'sq.m']]}
        footer={rows => {
          const total = rows.reduce((sum, row) => sum + (Number(row[1]) || 0), 0);
          return total > 0 ? <div className="pe-total"><strong>Total: {Math.round(total * 100) / 100}</strong>{rows.filter(row => Number(row[1]) > 0).map((row, i) => <span key={i}>{row[0] || 'Area'} {Math.round((Number(row[1]) / total) * 1000) / 10}%</span>)}</div> : null;
        }}
        columns="1.6fr 1fr 110px 36px"
        renderCells={{
          heads: ['Area name', 'Size', 'Unit'],
          cells: (row, set2) => (<>
            <input value={row[0]} placeholder="e.g. Plotted Area" onChange={event => set2(0, event.target.value)} />
            <input type="number" min="0" value={row[1]} placeholder="19363" onChange={event => set2(1, event.target.value)} />
            <select value={row[2] || 'sq.m'} onChange={event => set2(2, event.target.value)}><option>sq.m</option><option>sq.yd</option><option>acres</option></select>
          </>)
        }}
      />

      <RowEditor
        title="Nearby places"
        hint="Places around the project with the travel time. They appear under the map."
        text={value.nearby} onText={patch('nearby')} size={3} blank={[NEARBY_GROUPS[0], '', '']} addLabel="Add place" icon="📍"
        emptyText="No places yet. Add landmarks, schools, hospitals or IT hubs with the travel time."
        suggestions={[[NEARBY_GROUPS[0], '', ''], [NEARBY_GROUPS[1], '', ''], [NEARBY_GROUPS[2], '', ''], [NEARBY_GROUPS[3], '', '']]}
        columns="1.4fr 1.4fr 100px 36px"
        renderCells={{
          heads: ['Category', 'Place', 'Minutes'],
          cells: (row, set2) => (<>
            <input list="pe-groups" value={row[0]} placeholder="Category" onChange={event => set2(0, event.target.value)} />
            <input value={row[1]} placeholder="e.g. TCS Adibatla" onChange={event => set2(1, event.target.value)} />
            <input type="number" min="0" value={row[2]} placeholder="5" onChange={event => set2(2, event.target.value)} />
          </>)
        }}
      />
      <datalist id="pe-groups">{NEARBY_GROUPS.map(group => <option key={group} value={group} />)}</datalist>

      <RowEditor
        title="Project progress"
        hint="Milestones shown as a timeline on the project page."
        text={value.progress} onText={patch('progress')} size={3} blank={['', 'Completed', '']} addLabel="Add step" icon="🏗️"
        emptyText="No milestones yet. Add steps so buyers can see how the project is progressing."
        suggestions={[['Land acquired', 'Completed', ''], ['HMDA layout approval', 'Completed', ''], ['Roads & drainage', 'In progress', ''], ['Handover', 'Upcoming', '']]}
        columns="1.6fr 140px 1.2fr 36px"
        renderCells={{
          heads: ['Milestone', 'Status', 'Note (optional)'],
          cells: (row, set2) => (<>
            <input value={row[0]} placeholder="e.g. HMDA layout approval" onChange={event => set2(0, event.target.value)} />
            <select className={`pe-state s-${(STEP_STATES.includes(row[1]) ? row[1] : 'Completed').replace(' ', '')}`} value={STEP_STATES.includes(row[1]) ? row[1] : 'Completed'} onChange={event => set2(1, event.target.value)}>{STEP_STATES.map(state => <option key={state}>{state}</option>)}</select>
            <input value={row[2]} placeholder="e.g. LP No. 1786/HMDA" onChange={event => set2(2, event.target.value)} />
          </>)
        }}
      />

      <div className="pe-card">
        <div className="pe-card-head"><span className="pe-icon">📄</span><div><h4>Approvals &amp; brochure</h4><p>Registration numbers and an optional PDF brochure for download. A 3D brochure is created automatically from this project's details.</p></div></div>
        <div className="pe-grid2">
          <label><span className="pe-lbl">🏛️ HMDA LP number</span><input maxLength={100} value={value.hmdaLpNo} onChange={set('hmdaLpNo')} placeholder="e.g. 1786/HMDA/SWDL/2026" /><small>Shown as an approval badge on the page.</small></label>
          <label><span className="pe-lbl">🛡️ RERA registration number</span><input maxLength={100} value={value.reraNo} onChange={set('reraNo')} placeholder="e.g. P01100001234" /><small>Leave empty if not applicable.</small></label>
        </div>
        <div className="pe-brochure">
          <span className="pe-lbl">📄 Brochure PDF <em>(optional, up to 20 MB)</em></span>
          {value.brochureUrl && !uploading ? (
            <div className="pe-file"><span>✅ Brochure attached</span><a href={value.brochureUrl.startsWith('/') ? `${new URL(API).origin}${value.brochureUrl}` : value.brochureUrl} target="_blank" rel="noreferrer">Preview</a><label className="pe-replace">Replace<input type="file" accept="application/pdf" hidden onChange={event => { uploadBrochure(event.target.files?.[0]); event.target.value = ''; }} /></label><button type="button" onClick={() => onChange({ ...value, brochureUrl: '' })}>Remove</button></div>
          ) : (
            <label className={`pe-drop${uploading ? ' busy' : ''}`}>
              <strong>{uploading ? 'Uploading…' : '⬆ Click to upload brochure PDF'}</strong>
              <small>A 3D brochure is also generated automatically from the project details.</small>
              <input type="file" accept="application/pdf" hidden disabled={uploading} onChange={event => { uploadBrochure(event.target.files?.[0]); event.target.value = ''; }} />
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
