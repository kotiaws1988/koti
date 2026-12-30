import React, { useEffect, useRef, useState } from 'react';
import { API, API_ORIGIN, ask, getAuthHeaders, request, say } from '../services/api';
import { track } from '../services/loading';
import './TeamManager.css';

const EMPTY = { name: '', designation: '', photoUrl: '', bio: '', displayOrder: 0 };

export default function TeamManager() {
  const [members, setMembers] = useState([]);
  const [draft, setDraft] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);
  const set = key => event => setDraft(current => ({ ...current, [key]: event.target.value }));
  const load = () => request('/team').then(data => setMembers(data || [])).catch(error => say(error.message));

  useEffect(() => { load(); }, []);

  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    try {
      const response = await track(fetch(`${API}/projects/gallery-image`, { method: 'POST', headers: getAuthHeaders(), body }), true);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to upload the photo. Use a JPG, PNG or WEBP up to 10 MB.');
      setDraft(current => ({ ...current, photoUrl: data.url }));
    } catch (error) {
      say(error.message);
    }
  }

  function reset() {
    setDraft(EMPTY);
    setEditingId(null);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await request(editingId ? `/team/${editingId}` : '/team', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify({ ...draft, displayOrder: Number(draft.displayOrder) || 0 }) });
      reset();
      await load();
    } catch (error) {
      say(error.message);
    } finally {
      setSaving(false);
    }
  }

  function edit(member) {
    setEditingId(member.id);
    setDraft({ name: member.name, designation: member.designation, photoUrl: member.photoUrl || '', bio: member.bio || '', displayOrder: member.displayOrder });
    if (fileInput.current) fileInput.current.value = '';
  }

  async function remove(member) {
    if (!ask(`Remove ${member.name} from the core team?`)) return;
    try {
      await request(`/team/${member.id}`, { method: 'DELETE' });
      if (editingId === member.id) reset();
      await load();
    } catch (error) {
      say(error.message);
    }
  }

  return (
    <div className="panel team-manager" id="core-team">
      <h3>Core team</h3>
      <p>These people appear in the Core Team section of the public website.</p>

      <form onSubmit={save}>
        <label>Name<input required maxLength={100} value={draft.name} onChange={set('name')} /></label>
        <label>Designation / role<input required maxLength={100} placeholder="e.g. Managing Director" value={draft.designation} onChange={set('designation')} /></label>
        <label>Display order<input type="number" min="0" max="999" value={draft.displayOrder} onChange={set('displayOrder')} /></label>
        <label>Photo (JPG, PNG, WEBP)<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label>
        <label className="team-manager-wide">About (optional)<textarea rows={2} maxLength={500} value={draft.bio} onChange={set('bio')} /></label>
        <div className="team-manager-actions team-manager-wide">
          {draft.photoUrl && <img src={`${API_ORIGIN}${draft.photoUrl}`} alt="Selected" />}
          <button type="submit" className="primary" disabled={saving}>{editingId ? 'Save changes' : 'Add member'}</button>
          {(editingId || draft.name || draft.photoUrl) && <button type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <ul>
        {members.map(member => (
          <li key={member.id}>
            {member.photoUrl ? <img src={`${API_ORIGIN}${member.photoUrl}`} alt="" /> : <span>{member.name.charAt(0).toUpperCase()}</span>}
            <div><strong>{member.name}</strong><small>{member.designation}</small></div>
            <button type="button" onClick={() => edit(member)}>Edit</button>
            <button type="button" onClick={() => remove(member)}>Delete</button>
          </li>
        ))}
        {members.length === 0 && <li>No members added yet.</li>}
      </ul>
    </div>
  );
}
