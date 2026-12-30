import React, { useEffect, useState } from 'react';
import { CalendarCheck, MapPin, ReceiptText, BadgeIndianRupee, Building2 } from 'lucide-react';
import { request, money } from '../../services/api';
import './CustomerPortal.css';

export default function CustomerPortal() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    request('/portal/me')
      .then(setData)
      .catch(error => window.alert(error.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="customer-portal-loading">Loading your account...</div>;

  const customer = data?.customer || {};
  const booking = data?.booking || {};

  return (
    <section className="customer-portal">
      <div className="customer-welcome panel">
        <div>
          <span>CUSTOMER PORTAL</span>
          <h2>Welcome, {customer.name || 'Customer'}</h2>
          <p>{customer.cid}</p>
        </div>
        {customer.pbNo && <b className="customer-pb">PB · {customer.pbNo}</b>}
      </div>

      <div className="customer-kpis">
        <div className="customer-kpi"><span><BadgeIndianRupee size={18}/></span><small>Sale price</small><strong>{money(booking.salePrice)}</strong></div>
        <div className="customer-kpi"><span><ReceiptText size={18}/></span><small>Collected</small><strong>{money(data?.collected)}</strong></div>
        <div className="customer-kpi"><span><CalendarCheck size={18}/></span><small>Pending</small><strong>{money(data?.pendingBalance)}</strong></div>
      </div>

      <div className="customer-details-grid">
        <div className="panel customer-detail-panel">
          <div className="customer-panel-title"><Building2 size={17}/><h3>Booking details</h3></div>
          <div className="customer-detail-list">
            <div><small>Project</small><strong>{booking.projectName || '-'}</strong></div>
            <div><small>Float</small><strong>{booking.floatNo || '-'}</strong></div>
            <div><small>Area</small><strong>{booking.squareYards ? `${booking.squareYards} sq. yards` : '-'}</strong></div>
            <div><small>Status</small><strong>{booking.status || '-'}</strong></div>
          </div>
        </div>

        <div className="panel customer-detail-panel">
          <div className="customer-panel-title"><ReceiptText size={17}/><h3>Receipt history</h3></div>
          <div className="customer-receipts">
            {(data?.receipts || []).length ? data.receipts.map(receipt => (
              <div key={receipt.id}><span>{receipt.receiptDate}</span><strong>{money(receipt.amount)}</strong></div>
            )) : <p className="empty">No receipts recorded</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
