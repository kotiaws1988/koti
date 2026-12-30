import React, { useEffect, useState } from 'react';
import { History, UserRound, Database } from 'lucide-react';
import { request } from '../../services/api';
import './Audit.css';

export default function Audit() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    request('/audit')
      .then(data => setRows(data || []))
      .catch(error => window.alert(error.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="audit-page">
      <div className="panel audit-header">
        <div>
          <span>AUDIT HISTORY</span>
          <h2>System activity</h2>
        </div>
        <div className="audit-count"><History size={17}/><strong>{rows.length}</strong><small>Events</small></div>
      </div>

      <div className="panel audit-table-panel">
        {loading ? <div className="audit-loading">Loading audit history...</div> : (
          <div className="audit-table-wrap">
            <table>
              <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
              <tbody>{rows.length ? rows.map(row => (
                <tr key={row.id}>
                  <td>{row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '-'}</td>
                  <td><span className="audit-user"><UserRound size={12}/>{row.username}</span></td>
                  <td><span className="audit-action">{row.action}</span></td>
                  <td><span className="audit-entity"><Database size={12}/>{row.entityType} #{row.entityId}</span></td>
                  <td>{row.details || '-'}</td>
                </tr>
              )) : <tr><td colSpan="5" className="empty">No audit events found</td></tr>}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
