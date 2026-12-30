import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download, Building2, Grid3X3, CalendarCheck, ReceiptText, BadgeIndianRupee } from 'lucide-react';
import { request, money } from '../../services/api';
import { downloadXlsx } from '../../utils/xlsxExport';
import './Reports.css';

const formatCurrency = value => `Rs. ${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function Reports() {
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('ALL');
  const [floats, setFloats] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      request('/projects'),
      request('/bookings'),
      request('/receipts')
    ]).then(async ([projectRows, bookingRows, receiptRows]) => {
      setProjects(projectRows || []);
      setBookings(bookingRows || []);
      setReceipts(receiptRows || []);

      const floatRows = [];
      for (const project of projectRows || []) {
        const rows = await request(`/projects/${project.id}/floats`).catch(() => []);
        rows.forEach(float => floatRows.push({ ...float, projectId: project.id, projectName: project.name }));
      }
      setFloats(floatRows);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (projectId === 'ALL') return;
  }, [projectId]);

  const selectedProject = useMemo(
    () => projects.find(project => String(project.id) === String(projectId)),
    [projects, projectId]
  );

  const projectNameMatches = (name, project) => {
    if (!project) return true;
    return String(name || '').toLowerCase() === String(project.name || '').toLowerCase();
  };

  const filteredFloats = floats.filter(float =>
    projectId === 'ALL' || String(float.projectId) === String(projectId)
  );
  const filteredBookings = bookings.filter(booking =>
    projectId === 'ALL' || projectNameMatches(booking.projectName, selectedProject)
  );
  const filteredReceipts = receipts.filter(receipt =>
    projectId === 'ALL' || projectNameMatches(receipt.projectName, selectedProject)
  );

  const totalInventory = filteredFloats.length;
  const available = filteredFloats.filter(float => float.status === 'AVAILABLE').length;
  const booked = filteredFloats.filter(float => float.status === 'BOOKED').length;
  const inactive = filteredFloats.filter(float => float.status !== 'AVAILABLE' && float.status !== 'BOOKED').length;
  const totalSales = filteredBookings
    .filter(booking => booking.status === 'BOOKED')
    .reduce((sum, booking) => sum + Number(booking.salePrice || 0), 0);
  const collected = filteredReceipts.reduce((sum, receipt) => sum + Number(receipt.amount || 0), 0);
  const pending = Math.max(0, totalSales - collected);
  const collectionRate = totalSales > 0 ? Math.round((collected / totalSales) * 100) : 0;

  const downloadPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const title = projectId === 'ALL' ? 'All Projects Report' : `${selectedProject?.name || 'Project'} Report`;

    doc.setFillColor(23, 56, 47);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('EstateFlow', 15, 15);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(title, 15, 25);

    doc.setTextColor(23, 37, 31);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 145, 43);

    const cards = [
      ['Inventory', totalInventory],
      ['Available', available],
      ['Booked', booked],
      ['Total sales', formatCurrency(totalSales)],
      ['Collected', formatCurrency(collected)],
      ['Pending', formatCurrency(pending)]
    ];

    let x = 15;
    let y = 50;
    cards.forEach((card, index) => {
      if (index === 3) {
        x = 15;
        y = 76;
      }
      doc.setDrawColor(221, 228, 223);
      doc.setFillColor(248, 250, 248);
      doc.roundedRect(x, y, 58, 20, 2, 2, 'FD');
      doc.setFontSize(8);
      doc.setTextColor(104, 118, 111);
      doc.text(card[0].toUpperCase(), x + 5, y + 7);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(23, 37, 31);
      doc.text(String(card[1]), x + 5, y + 15);
      doc.setFont('helvetica', 'normal');
      x += 64;
    });

    y = 104;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Sales flow', 15, y);

    const flowY = 118;
    const stages = [
      ['Inventory', totalInventory, 31],
      ['Available', available, 78],
      ['Booked', booked, 125],
      ['Collected', collectionRate + '%', 172]
    ];

    stages.forEach(([label, value, cx], index) => {
      doc.setFillColor(index === 3 ? 214 : 231, index === 3 ? 234 : 241, index === 3 ? 236 : 236);
      doc.setDrawColor(index === 3 ? 47 : 119, index === 3 ? 143 : 168, index === 3 ? 112 : 155);
      doc.circle(cx, flowY, 13, 'FD');
      doc.setFontSize(8);
      doc.setTextColor(23, 37, 31);
      doc.text(String(value), cx, flowY - 1, { align: 'center' });
      doc.setFontSize(7);
      doc.setTextColor(104, 118, 111);
      doc.text(label, cx, flowY + 18, { align: 'center' });
      if (index < stages.length - 1) {
        doc.setDrawColor(119, 168, 135);
        doc.setLineWidth(0.8);
        doc.line(cx + 14, flowY, stages[index + 1][2] - 14, flowY);
      }
    });

    y = 145;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 37, 31);
    doc.text('Float inventory', 15, y);

    autoTable(doc, {
      startY: y + 4,
      head: [['Project', 'Float No', 'Area (sq. yards)', 'Status']],
      body: filteredFloats.map(float => [
        float.projectName,
        float.floatNumber,
        float.squareYards,
        float.status
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 102, 80], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 248] },
      margin: { left: 15, right: 15 }
    });

    const bookingStart = (doc.lastAutoTable?.finalY || y + 20) + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Booking summary', 15, bookingStart);

    autoTable(doc, {
      startY: bookingStart + 4,
      head: [['PB No', 'Customer', 'Project', 'Float', 'Sale', 'Status']],
      body: filteredBookings.map(booking => [
        booking.pbNo,
        booking.customerName,
        booking.projectName,
        booking.floatNo,
        formatCurrency(booking.salePrice),
        booking.status
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 102, 80], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 248] },
      margin: { left: 15, right: 15 }
    });

    const receiptStart = (doc.lastAutoTable?.finalY || bookingStart + 20) + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Receipt summary', 15, receiptStart);

    autoTable(doc, {
      startY: receiptStart + 4,
      head: [['Date', 'PB No', 'Customer', 'Amount']],
      body: filteredReceipts.map(receipt => [
        receipt.receiptDate,
        receipt.pbNo,
        receipt.customerName,
        formatCurrency(receipt.amount)
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 102, 80], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 248] },
      margin: { left: 15, right: 15 }
    });

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setTextColor(104, 118, 111);
      doc.text(`EstateFlow • Confidential • Page ${page} of ${pageCount}`, 105, 290, { align: 'center' });
    }

    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    doc.save(`${safeName || 'estate-report'}.pdf`);
  };

  const downloadExcel = () => {
    const title = projectId === 'ALL' ? 'All projects' : selectedProject?.name || 'Project';
    const summaryRows = [
      ['Report metric', 'Value'],
      ['Project filter', title],
      ['Total floats', totalInventory],
      ['Available floats', available],
      ['Booked floats', booked],
      ['Inactive floats', inactive],
      ['Total sales', totalSales],
      ['Collected', collected],
      ['Pending balance', pending],
      ['Collection rate (%)', collectionRate],
      ['Generated', new Date().toLocaleString('en-IN')]
    ];
    const floatRows = [
      ['Project', 'Float ID', 'Float number', 'Area (sq. yards)', 'Status', 'Polygon'],
      ...filteredFloats.map(float => [
        float.projectName,
        float.id,
        float.floatNumber,
        Number(float.squareYards || 0),
        float.status,
        JSON.stringify(float.polygon || '')
      ])
    ];
    const bookingRows = [
      ['PB No', 'Customer', 'Project', 'Project ID', 'Float', 'Area (sq. yards)', 'Sale price', 'Collected', 'Booking date', 'Status'],
      ...filteredBookings.map(booking => [
        booking.pbNo,
        booking.customerName,
        booking.projectName,
        booking.projectId,
        booking.floatNo,
        Number(booking.squareYards || 0),
        Number(booking.salePrice || 0),
        Number(booking.collectedAmount || 0),
        booking.bookingDate || '',
        booking.status
      ])
    ];
    const receiptRows = [
      ['Receipt ID', 'Date', 'PB No', 'Customer', 'Project', 'Float', 'Amount', 'Booking status'],
      ...filteredReceipts.map(receipt => [
        receipt.id,
        receipt.receiptDate,
        receipt.pbNo,
        receipt.customerName,
        receipt.projectName,
        receipt.floatNo,
        Number(receipt.amount || 0),
        receipt.bookingStatus
      ])
    ];
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadXlsx(`${safeName || 'estate-report'}.xlsx`, [
      { name: 'Summary', rows: summaryRows },
      { name: 'Float inventory', rows: floatRows },
      { name: 'Bookings', rows: bookingRows },
      { name: 'Receipts', rows: receiptRows }
    ]);
  };

  const cards = [
    { label: 'Total floats', value: totalInventory, detail: 'Project inventory', icon: Grid3X3 },
    { label: 'Available', value: available, detail: 'Ready to book', icon: Building2 },
    { label: 'Booked', value: booked, detail: 'Active floats', icon: CalendarCheck },
    { label: 'Collected', value: money(collected), detail: `${collectionRate}% collection`, icon: ReceiptText },
    { label: 'Pending', value: money(pending), detail: 'Outstanding balance', icon: BadgeIndianRupee }
  ];

  return (
    <section className="reports-page">
      <div className="reports-toolbar panel">
        <div>
          <span className="reports-eyebrow">PROJECT REPORT</span>
          <h2>{projectId === 'ALL' ? 'All projects overview' : selectedProject?.name}</h2>
        </div>
        <div className="reports-actions">
          <select aria-label="Filter by project" value={projectId} onChange={event => setProjectId(event.target.value)}>
            <option value="ALL">All projects</option>
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <button type="button" className="primary" onClick={downloadPdf} disabled={loading}>
            <Download size={16} /> Download PDF
          </button>
          <button type="button" className="secondary" onClick={downloadExcel} disabled={loading}>
            <Download size={16} /> Download Excel
          </button>
        </div>
      </div>

      {loading ? (
        <div className="panel reports-loading">Preparing report...</div>
      ) : (
        <>
          <div className="report-kpis">
            {cards.map(({ label, value, detail, icon: Icon }) => (
              <div className="report-kpi" key={label}>
                <span className="report-kpi-icon"><Icon size={18} /></span>
                <small>{label}</small>
                <strong>{value}</strong>
                <em>{detail}</em>
              </div>
            ))}
          </div>

          <div className="panel report-flow-panel">
            <div className="report-section-head">
              <div><span>SALES FLOW</span><h3>Inventory to collection</h3></div>
              <b>{collectionRate}% collected</b>
            </div>
            <div className="report-flow">
              <div className="flow-node inventory"><span>{totalInventory}</span><small>Total floats</small></div>
              <i />
              <div className="flow-node available"><span>{available}</span><small>Available</small></div>
              <i />
              <div className="flow-node booked"><span>{booked}</span><small>Booked</small></div>
              <i />
              <div className="flow-node collected"><span>{collectionRate}%</span><small>Collected</small></div>
            </div>
          </div>

          <div className="panel">
            <div className="report-section-head">
              <div><span>FLOAT INVENTORY</span><h3>Float details</h3></div>
              <b>{filteredFloats.length} floats</b>
            </div>
            <div className="report-table-wrap">
              <table>
                <thead><tr><th>Project</th><th>Float No</th><th>Area (sq. yards)</th><th>Status</th></tr></thead>
                <tbody>{filteredFloats.length ? filteredFloats.map(float => (
                  <tr key={float.id}>
                    <td>{float.projectName}</td>
                    <td>{float.floatNumber}</td>
                    <td>{float.squareYards}</td>
                    <td><span className={`status ${String(float.status).toLowerCase()}`}>{float.status}</span></td>
                  </tr>
                )) : <tr><td colSpan="4" className="empty">No floats found</td></tr>}</tbody>
              </table>
            </div>
          </div>

          <div className="report-lists">
            <div className="panel">
              <div className="report-section-head"><div><span>BOOKINGS</span><h3>Active project bookings</h3></div></div>
              <div className="report-table-wrap">
                <table>
                  <thead><tr><th>PB No</th><th>Customer</th><th>Float</th><th>Sale</th><th>Status</th></tr></thead>
                  <tbody>{filteredBookings.length ? filteredBookings.map(booking => (
                    <tr key={booking.id}><td>{booking.pbNo}</td><td>{booking.customerName}</td><td>{booking.floatNo}</td><td>{money(booking.salePrice)}</td><td><span className={`status ${String(booking.status).toLowerCase()}`}>{booking.status}</span></td></tr>
                  )) : <tr><td colSpan="5" className="empty">No bookings found</td></tr>}</tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <div className="report-section-head"><div><span>RECEIPTS</span><h3>Recorded payments</h3></div></div>
              <div className="report-table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>PB No</th><th>Customer</th><th>Amount</th></tr></thead>
                  <tbody>{filteredReceipts.length ? filteredReceipts.map(receipt => (
                    <tr key={receipt.id}><td>{receipt.receiptDate}</td><td>{receipt.pbNo}</td><td>{receipt.customerName}</td><td>{money(receipt.amount)}</td></tr>
                  )) : <tr><td colSpan="4" className="empty">No receipts found</td></tr>}</tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
