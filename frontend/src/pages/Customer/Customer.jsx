import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download } from 'lucide-react';
import { request, money, say } from '../../services/api';
import { Table, Status } from '../../components/Common';
import { downloadXlsx } from '../../utils/xlsxExport';

export default function Customer() {
  const [rows, setRows] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');

  async function load() {
    try {
      const [customers, bookingRows, receiptRows] = await Promise.all([
        request('/customers'),
        request('/bookings'),
        request('/receipts')
      ]);
      setRows(customers);
      setBookings(bookingRows);
      setReceipts(receiptRows);
    } catch (error) {
      say(error.message);
    }
  }

  useEffect(() => { load(); }, []);

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredCustomers = rows.filter(customer => [
    customer.name,
    customer.cid,
    customer.phone,
    customer.email,
    customer.pbNo
  ].some(value => String(value || '').toLowerCase().includes(normalizedSearch)));
  const selectedCustomer = rows.find(customer => String(customer.id) === selectedCustomerId);
  const customerBookings = selectedCustomer
    ? bookings.filter(booking => booking.customerName?.trim().toLowerCase() === selectedCustomer.name?.trim().toLowerCase())
    : [];
  const customerReceipts = selectedCustomer
    ? receipts.filter(receipt => receipt.customerName?.trim().toLowerCase() === selectedCustomer.name?.trim().toLowerCase())
    : [];
  const projectsById = new Map();
  customerBookings.forEach(booking => {
    projectsById.set(String(booking.projectId), {
      id: booking.projectId,
      name: booking.projectName
    });
  });
  const customerProjects = [...projectsById.values()];
  const dashboardBookings = selectedProjectId
    ? customerBookings.filter(booking => String(booking.projectId) === selectedProjectId)
    : customerBookings;
  const visibleBookingNumbers = new Set(dashboardBookings.map(booking => booking.pbNo));
  const dashboardReceipts = customerReceipts.filter(receipt => visibleBookingNumbers.has(receipt.pbNo));
  const activeBookings = dashboardBookings.filter(booking =>
    !['CANCELLED', 'CANCELED'].includes(String(booking.status).toUpperCase())
  );
  const totalSale = activeBookings.reduce((total, booking) => total + Number(booking.salePrice || 0), 0);
  const totalCollected = dashboardReceipts.reduce((total, receipt) => total + Number(receipt.amount || 0), 0);
  const pendingBalance = Math.max(0, totalSale - totalCollected);
  const selectedProjectName = customerProjects.find(project => String(project.id) === selectedProjectId)?.name;
  const reportScope = selectedProjectName || 'All projects';

  function reportFilename(extension) {
    const customerName = String(selectedCustomer.name || selectedCustomer.cid || 'customer')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const projectName = selectedProjectName
      ? `-${selectedProjectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
      : '';
    return `customer-${customerName}${projectName}.${extension}`;
  }

  function downloadExcel() {
    const customerRows = [
      ['Customer field', 'Value'],
      ['Customer ID', selectedCustomer.id],
      ['Customer name', selectedCustomer.name],
      ['CID', selectedCustomer.cid],
      ['Phone', selectedCustomer.phone || ''],
      ['Address', selectedCustomer.address || ''],
      ['Email', selectedCustomer.email || ''],
      ['Portal login', selectedCustomer.loginUsername || ''],
      ['PB number', selectedCustomer.pbNo || '']
    ];
    const summaryRows = [
      ['Dashboard metric', 'Value'],
      ['Project filter', reportScope],
      ['Projects', selectedProjectId ? 1 : customerProjects.length],
      ['Active bookings', activeBookings.length],
      ['Sale value', totalSale],
      ['Collected', totalCollected],
      ['Pending balance', pendingBalance],
      ['Generated', new Date().toLocaleString()]
    ];
    const bookingRows = [
      ['PB No', 'Project', 'Float', 'Area (sq. yards)', 'Sale price', 'Collected', 'Pending balance', 'Booking date', 'Status'],
      ...dashboardBookings.map(booking => [
        booking.pbNo,
        booking.projectName,
        booking.floatNo,
        Number(booking.squareYards || 0),
        Number(booking.salePrice || 0),
        Number(booking.collectedAmount || 0),
        Math.max(0, Number(booking.salePrice || 0) - Number(booking.collectedAmount || 0)),
        booking.bookingDate || '',
        booking.status
      ])
    ];
    const receiptRows = [
      ['Receipt date', 'PB No', 'Customer', 'Project', 'Float', 'Amount', 'Booking status'],
      ...dashboardReceipts.map(receipt => [
        receipt.receiptDate,
        receipt.pbNo,
        receipt.customerName,
        receipt.projectName,
        receipt.floatNo,
        Number(receipt.amount || 0),
        receipt.bookingStatus
      ])
    ];

    downloadXlsx(reportFilename('xlsx'), [
      { name: 'Customer details', rows: customerRows },
      { name: 'Summary', rows: summaryRows },
      { name: 'Bookings', rows: bookingRows },
      { name: 'Receipts', rows: receiptRows }
    ]);
  }

  function downloadPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const generatedAt = new Date().toLocaleString();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Customer Report', 14, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Customer: ${selectedCustomer.name || '-'}  |  CID: ${selectedCustomer.cid || '-'}`, 14, 23);
    doc.text(`Project filter: ${reportScope}  |  Generated: ${generatedAt}`, 14, 29);

    const addSection = (title, headers, body) => {
      const startY = (doc.lastAutoTable?.finalY || 34) + 8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(title, 14, startY);
      autoTable(doc, {
        startY: startY + 3,
        head: [headers],
        body,
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [31, 102, 80], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 248] },
        margin: { left: 14, right: 14 }
      });
    };
    const formatCurrency = value => `Rs. ${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

    addSection('Customer details', ['Field', 'Value'], [
      ['Customer ID', selectedCustomer.id],
      ['Customer name', selectedCustomer.name || '-'],
      ['CID', selectedCustomer.cid || '-'],
      ['Phone', selectedCustomer.phone || '-'],
      ['Address', selectedCustomer.address || '-'],
      ['Email', selectedCustomer.email || '-'],
      ['Portal login', selectedCustomer.loginUsername || '-'],
      ['PB number', selectedCustomer.pbNo || '-']
    ]);
    addSection('Dashboard summary', ['Metric', 'Value'], [
      ['Project filter', reportScope],
      ['Projects', selectedProjectId ? 1 : customerProjects.length],
      ['Active bookings', activeBookings.length],
      ['Sale value', formatCurrency(totalSale)],
      ['Collected', formatCurrency(totalCollected)],
      ['Pending balance', formatCurrency(pendingBalance)]
    ]);
    addSection('Bookings', ['PB No', 'Project', 'Float', 'Area', 'Sale price', 'Collected', 'Pending', 'Booking date', 'Status'],
      dashboardBookings.map(booking => [
        booking.pbNo,
        booking.projectName,
        booking.floatNo,
        `${booking.squareYards || 0} sq. yards`,
        formatCurrency(booking.salePrice),
        formatCurrency(booking.collectedAmount),
        formatCurrency(Math.max(0, Number(booking.salePrice || 0) - Number(booking.collectedAmount || 0))),
        booking.bookingDate || '-',
        booking.status
      ])
    );
    addSection('Receipts', ['Date', 'PB No', 'Project', 'Float', 'Amount', 'Booking status'],
      dashboardReceipts.map(receipt => [
        receipt.receiptDate,
        receipt.pbNo,
        receipt.projectName,
        receipt.floatNo,
        formatCurrency(receipt.amount),
        receipt.bookingStatus
      ])
    );

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setTextColor(104, 118, 111);
      doc.text(`EstateFlow • Customer report • Page ${page} of ${pageCount}`, 148.5, 204, { align: 'center' });
    }
    doc.save(reportFilename('pdf'));
  }

  function changeSearch(event) {
    setSearchTerm(event.target.value);
    setSelectedCustomerId('');
    setSelectedProjectId('');
  }

  function selectCustomer(event) {
    setSelectedCustomerId(event.target.value);
    setSelectedProjectId('');
  }

  return (
    <section>
      <div className="section-head">
        <div><h2>Customers</h2><p>Search for a customer to view their details, projects, and bookings</p></div>
      </div>

      <div className="panel">
        <h3>Search customer</h3>
        <div className="form">
          <div className="field">
            <label htmlFor="customer-search">Search by name, CID, phone, email, or PB number</label>
            <input id="customer-search" type="search" value={searchTerm} onChange={changeSearch} placeholder="Enter a search term" />
          </div>
          <div className="field">
            <label htmlFor="customer-select">Customer name</label>
            <select id="customer-select" value={selectedCustomerId} onChange={selectCustomer}>
              <option value="">Select customer</option>
              {filteredCustomers.map(customer => (
                <option key={customer.id} value={customer.id}>{customer.name} ({customer.cid})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {selectedCustomer && (
        <>
          <div className="panel">
            <div className="section-head">
              <h3>Customer details</h3>
              <div className="inline">
                <button type="button" className="secondary" onClick={downloadExcel}><Download size={15} /> Download Excel</button>
                <button type="button" className="primary" onClick={downloadPdf}><Download size={15} /> Download PDF</button>
              </div>
            </div>
            <div className="form">
              <div className="field"><label>Customer name</label><input readOnly value={selectedCustomer.name || ''} /></div>
              <div className="field"><label>CID</label><input readOnly value={selectedCustomer.cid || ''} /></div>
              <div className="field"><label>Phone</label><input readOnly value={selectedCustomer.phone || ''} /></div>
              <div className="field"><label>Address</label><input readOnly value={selectedCustomer.address || ''} /></div>
              <div className="field"><label>Email</label><input readOnly value={selectedCustomer.email || ''} /></div>
              <div className="field"><label>PB number</label><input readOnly value={selectedCustomer.pbNo || ''} /></div>
              <div className="field"><label>Portal login</label><input readOnly value={selectedCustomer.loginUsername || ''} /></div>
            </div>
          </div>

          <div className="panel">
            <h3>Customer dashboard</h3>
            {customerProjects.length > 0 ? (
              <>
                <div className="field">
                  <label htmlFor="customer-project">Project</label>
                  <select id="customer-project" value={selectedProjectId} onChange={event => setSelectedProjectId(event.target.value)}>
                    <option value="">All projects</option>
                    {customerProjects.map(project => (
                      <option key={project.id} value={project.id}>{project.name}</option>
                    ))}
                  </select>
                </div>
                <div className="stats">
                  <div className="stat"><small>Projects</small><strong>{selectedProjectId ? 1 : customerProjects.length}</strong></div>
                  <div className="stat"><small>Active bookings</small><strong>{activeBookings.length}</strong></div>
                  <div className="stat"><small>Sale value</small><strong>{money(totalSale)}</strong></div>
                  <div className="stat"><small>Collected</small><strong>{money(totalCollected)}</strong></div>
                  <div className="stat"><small>Pending balance</small><strong>{money(pendingBalance)}</strong></div>
                </div>
                <Table
                  headers={['PB No', 'Project', 'Float', 'Area', 'Sale price', 'Collected', 'Status']}
                  rows={dashboardBookings.map(booking => [
                    booking.pbNo,
                    booking.projectName,
                    booking.floatNo,
                    `${booking.squareYards} sq. yards`,
                    money(booking.salePrice),
                    money(booking.collectedAmount),
                    <Status key={booking.id} value={booking.status} />
                  ])}
                />
              </>
            ) : <p className="muted">No project bookings found for this customer.</p>}
          </div>
        </>
      )}

    </section>
  );
}
