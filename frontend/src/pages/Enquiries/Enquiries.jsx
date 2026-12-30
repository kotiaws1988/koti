import React, { useEffect, useState } from 'react';
import { request } from '../../services/api';
import '../Audit/Audit.css';

const STATUSES = ['NEW', 'CONTACTED', 'VISITED', 'CLOSED'];
const label = value => value.charAt(0) + value.slice(1).toLowerCase();

export default function Enquiries({ onChange }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = silent => request('/enquiries', { silent })
      .then(data => { setRows(data || []); setError(''); })
      .catch(problem => setError(problem.message))
      .finally(() => setLoading(false));
    load(false);
    const timer = setInterval(() => load(true), 30000);
    return () => clearInterval(timer);
  }, []);

  async function changeStatus(id, status) {
    try {
      const saved = await request(`/enquiries/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
      setRows(current => current.map(row => (row.id === id ? saved : row)));
      onChange?.();
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <section className="audit-page">
      <div className="panel audit-header">
        <div>
          <span>WEBSITE LEADS</span>
          <h2>Enquiries and site visits</h2>
        </div>
        <div className="audit-count"><strong>{rows.filter(row => row.status === 'NEW').length}</strong><small>New</small></div>
      </div>

      <div className="panel audit-table-panel">
        {error && <p role="alert">{error}</p>}
        {loading ? <div className="audit-loading">Loading enquiries...</div> : (
          <div className="audit-table-wrap">
            <table>
              <thead><tr><th>Received</th><th>Name</th><th>Mobile</th><th>Project</th><th>Request</th><th>Status</th></tr></thead>
              <tbody>{rows.length ? rows.map(row => (
                <tr key={row.id}>
                  <td>{new Date(row.createdAt).toLocaleString('en-IN')}</td>
                  <td>{row.name}{row.email && <><br /><a href={`mailto:${row.email}`}>{row.email}</a></>}</td>
                  <td><a href={`tel:+91${row.phone}`}>{row.phone}</a><br /><a href={`https://wa.me/91${row.phone}`} target="_blank" rel="noreferrer">WhatsApp</a></td>
                  <td>{row.projectName || '-'}</td>
                  <td>{row.type === 'SITE_VISIT' ? `Site visit${row.preferredDate ? ` on ${row.preferredDate}` : ''}` : 'Price enquiry'}</td>
                  <td><select aria-label={`Status of ${row.name}`} value={row.status} onChange={event => changeStatus(row.id, event.target.value)}>{STATUSES.map(status => <option key={status} value={status}>{label(status)}</option>)}</select></td>
                </tr>
              )) : <tr><td colSpan="6" className="empty">No enquiries yet</td></tr>}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
