import React from 'react';

function Actions({ onView, onEdit, onDelete, deleteLabel = 'Delete', deleteDisabled = false }) {
  return (
    <div className="actions">
      <button className="tiny view" onClick={onView}>View</button>
      {onEdit && <button className="tiny edit" onClick={onEdit}>Edit</button>}
      {onDelete && (
        <button className="tiny danger" disabled={deleteDisabled} onClick={onDelete}>
          {deleteLabel}
        </button>
      )}
    </div>
  );
}

function Table({ headers, rows, empty = 'No records found' }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>
          )) : (
            <tr><td colSpan={headers.length} className="empty">{empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Status({ value }) {
  return (
    <span className={`status ${value === 'BOOKED' ? 'booked' : value === 'CANCELLED' ? 'cancelled' : 'available'}`}>
      {value || 'UNKNOWN'}
    </span>
  );
}

function Modal({ open, title, subtitle, onClose, children, footer, width = '560px' }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div className="record-modal" role="dialog" aria-modal="true" aria-label={title} style={{ '--modal-width': width }}>
        <div className="record-modal-header">
          <div>
            <small>RECORD DETAILS</small>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="record-modal-body">{children}</div>
        {footer && <div className="record-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export { Actions, Table, Status, Modal };
