import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download } from 'lucide-react';
import { request, money, today, ask, say } from '../../services/api';
import { Actions, Table, Status, Modal } from '../../components/Common';
import { downloadXlsx } from '../../utils/xlsxExport';

export default function Receipt({ refresh }) {
  const [customers, setCustomers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptDate, setReceiptDate] = useState(today());
  const [paymentMode, setPaymentMode] = useState('');
  const [otherPaymentMode, setOtherPaymentMode] = useState('');
  const [comments, setComments] = useState('');
  const [rows, setRows] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [pbFilter, setPbFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  async function load() {
    try {
      const [customerRows, bookingRows, receiptRows] = await Promise.all([
        request('/customers'),
        request('/bookings'),
        request('/receipts')
      ]);
      setCustomers(customerRows);
      setBookings(bookingRows);
      setRows(receiptRows);
    } catch (e) {
      say(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const normalizedSearch = customerSearch.trim().toLowerCase();
  const filteredCustomers = customers.filter(customer =>
    `${customer.name || ''} ${customer.cid || ''}`.toLowerCase().includes(normalizedSearch)
  );
  const selectedCustomer = customers.find(customer => String(customer.id) === customerId);
  const customerBookings = selectedCustomer
    ? bookings.filter(booking =>
      booking.customerName?.trim().toLowerCase() === selectedCustomer.name?.trim().toLowerCase()
      && booking.status === 'BOOKED'
    )
    : [];
  const projectsById = new Map();
  customerBookings.forEach(booking => {
    projectsById.set(String(booking.projectId), {
      id: booking.projectId,
      name: booking.projectName
    });
  });
  const customerProjects = [...projectsById.values()];
  const projectBookings = customerBookings.filter(booking => String(booking.projectId) === projectId);
  const selectedBooking = projectBookings.find(booking => String(booking.id) === bookingId);
  const balanceBeforeReceipt = selectedBooking
    ? Math.max(0, Number(selectedBooking.salePrice || 0) - Number(selectedBooking.collectedAmount || 0))
    : 0;
  const receiptAmount = Number(amount || 0);
  const pendingAfterReceipt = Math.max(0, balanceBeforeReceipt - receiptAmount);
  const amountExceedsBalance = Boolean(selectedBooking && receiptAmount > balanceBeforeReceipt);
  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const customerOptions = [...new Set(rows.map(receipt => receipt.customerName).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
  const projectOptions = [...new Set(rows.map(receipt => receipt.projectName).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
  const filteredRows = dateRangeInvalid ? [] : rows.filter(receipt =>
    (!dateFrom || receipt.receiptDate >= dateFrom)
    && (!dateTo || receipt.receiptDate <= dateTo)
    && String(receipt.pbNo || '').toLowerCase().includes(pbFilter.trim().toLowerCase())
    && (!customerFilter || receipt.customerName === customerFilter)
    && (!projectFilter || receipt.projectName === projectFilter)
    && (!paymentModeFilter || receipt.paymentMode === paymentModeFilter)
  );
  const filteredTotal = filteredRows.reduce((total, receipt) => total + Number(receipt.amount || 0), 0);

  function clearFilters() {
    setDateFrom('');
    setDateTo('');
    setPbFilter('');
    setCustomerFilter('');
    setProjectFilter('');
    setPaymentModeFilter('');
  }

  function formatPaymentMode(receipt) {
    if (!receipt.paymentMode) return '-';
    const mode = receipt.paymentMode.toLowerCase();
    const label = mode.charAt(0).toUpperCase() + mode.slice(1);
    return receipt.paymentMode === 'OTHER' && receipt.otherPaymentMode
      ? `${label}: ${receipt.otherPaymentMode}`
      : label;
  }

  function downloadExcel() {
    const generatedAt = new Date().toLocaleString('en-IN');
    const reportRows = [
      ['Receipt Report'],
      [`Date range: ${dateFrom || 'Any'} to ${dateTo || 'Any'}  |  PB No: ${pbFilter || 'All'}`],
      [`Customer: ${customerFilter || 'All'}  |  Project: ${projectFilter || 'All'}  |  Payment mode: ${paymentModeFilter || 'All'}`],
      [`Receipts: ${filteredRows.length}  |  Total amount: Rs. ${filteredTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}  |  Generated: ${generatedAt}`],
      [],
      ['Receipt ID', 'Date', 'PB No', 'Customer', 'Project', 'Float', 'Amount', 'Payment mode', 'Comments', 'Booking status'],
      ...filteredRows.map(receipt => [
        receipt.id,
        receipt.receiptDate,
        receipt.pbNo,
        receipt.customerName,
        receipt.projectName,
        receipt.floatNo,
        Number(receipt.amount || 0),
        formatPaymentMode(receipt),
        receipt.comments || '',
        receipt.bookingStatus
      ]),
      [`EstateFlow | Receipt report | ${filteredRows.length} receipts`]
    ];
    const firstDataRow = 7;
    const lastDataRow = firstDataRow + filteredRows.length - 1;
    downloadXlsx('receipt-report.xlsx', [{
      name: 'Receipt Report',
      rows: reportRows,
      styles: {
        titleRows: [1],
        infoRows: [2, 3, 4],
        headerRows: [6],
        footerRows: [reportRows.length],
        alternateRowsFrom: firstDataRow,
        amountColumns: [6],
        columnWidths: [12, 14, 14, 22, 22, 12, 16, 20, 30, 18],
        freezeRows: 6,
        autoFilter: { fromRow: 6, toRow: lastDataRow, toColumn: 'J' },
        mergeCells: ['A1:J1', 'A2:J2', 'A3:J3', 'A4:J4', `A${reportRows.length}:J${reportRows.length}`]
      }
    }]);
  }

  function downloadPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Receipt Report', 14, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Date range: ${dateFrom || 'Any'} to ${dateTo || 'Any'}  |  PB No: ${pbFilter || 'All'}`, 14, 23);
    doc.text(`Customer: ${customerFilter || 'All'}  |  Project: ${projectFilter || 'All'}  |  Payment mode: ${paymentModeFilter || 'All'}`, 14, 28);
    doc.text(`Receipts: ${filteredRows.length}  |  Total amount: Rs. ${filteredTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 14, 33);
    autoTable(doc, {
      startY: 39,
      head: [['Receipt ID', 'Date', 'PB No', 'Customer', 'Project', 'Float', 'Amount', 'Payment mode', 'Comments', 'Booking status']],
      body: filteredRows.map(receipt => [
        receipt.id,
        receipt.receiptDate,
        receipt.pbNo,
        receipt.customerName,
        receipt.projectName,
        receipt.floatNo,
        `Rs. ${Number(receipt.amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        formatPaymentMode(receipt),
        receipt.comments || '',
        receipt.bookingStatus
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      margin: { left: 14, right: 14 }
    });

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setTextColor(104, 118, 111);
      doc.text(`EstateFlow • Receipt report • Page ${page} of ${pageCount}`, 148.5, 204, { align: 'center' });
    }
    doc.save('receipt-report.pdf');
  }

  function changeCustomerSearch(event) {
    setCustomerSearch(event.target.value);
    setCustomerId('');
    setProjectId('');
    setBookingId('');
    setAmount('');
    setError('');
  }

  function selectCustomer(event) {
    setCustomerId(event.target.value);
    setProjectId('');
    setBookingId('');
    setAmount('');
    setError('');
  }

  function selectProject(event) {
    setProjectId(event.target.value);
    setBookingId('');
    setAmount('');
    setError('');
  }

  function selectBooking(event) {
    setBookingId(event.target.value);
    setAmount('');
    setError('');
  }

  async function save(event) {
    event.preventDefault();
    if (!selectedBooking) {
      setError('Select a customer, project, and booked float before saving a receipt.');
      return;
    }
    if (selectedBooking.status !== 'BOOKED') {
      setError('A receipt can only be added to an active booking.');
      return;
    }
    if (receiptAmount <= 0 || !Number.isFinite(receiptAmount)) {
      setError('Enter a receipt amount greater than zero.');
      return;
    }
    if (amountExceedsBalance) {
      setError('Receipt amount cannot exceed the pending balance.');
      return;
    }
    if (!paymentMode || (paymentMode === 'OTHER' && !otherPaymentMode.trim())) {
      setError(paymentMode === 'OTHER' ? 'Enter the other payment mode.' : 'Select a payment mode.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await request('/receipts', {
        method: 'POST',
        body: JSON.stringify({
          pbNo: selectedBooking.pbNo,
          amount: receiptAmount,
          receiptDate,
          paymentMode,
          otherPaymentMode: paymentMode === 'OTHER' ? otherPaymentMode.trim() : null,
          comments
        })
      });
      say('Receipt saved');
      setAmount('');
      setPaymentMode('');
      setOtherPaymentMode('');
      setComments('');
      await load();
      if (refresh) refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function view(receipt) {
    setRecord(receipt);
  }

  function editReceipt(receipt) {
    setEditDraft({
      id: receipt.id,
      pbNo: receipt.pbNo,
      amount: receipt.amount,
      receiptDate: receipt.receiptDate,
      paymentMode: receipt.paymentMode || '',
      otherPaymentMode: receipt.otherPaymentMode || '',
      comments: receipt.comments || ''
    });
  }

  async function saveEdit(event) {
    event.preventDefault();
    const numericAmount = Number(editDraft.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      say('Please enter a valid receipt amount greater than zero.');
      return;
    }
    if (!editDraft.paymentMode || (editDraft.paymentMode === 'OTHER' && !editDraft.otherPaymentMode.trim())) {
      say(editDraft.paymentMode === 'OTHER' ? 'Enter the other payment mode.' : 'Select a payment mode.');
      return;
    }

    try {
      await request(`/receipts/${editDraft.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          pbNo: editDraft.pbNo,
          amount: numericAmount,
          receiptDate: editDraft.receiptDate,
          paymentMode: editDraft.paymentMode,
          otherPaymentMode: editDraft.paymentMode === 'OTHER' ? editDraft.otherPaymentMode.trim() : null,
          comments: editDraft.comments
        })
      });
      setEditDraft(null);
      await load();
      if (refresh) refresh();
      say('Receipt updated');
    } catch (e) {
      say(e.message);
    }
  }

  async function del(receipt) {
    if (!ask(`Delete receipt ${receipt.id} for ${money(receipt.amount)}? This changes collected and pending totals.`)) return;
    try {
      await request(`/receipts/${receipt.id}`, { method: 'DELETE' });
      say('Receipt deleted');
      await load();
      if (refresh) refresh();
    } catch (e) {
      say(e.message);
    }
  }

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Receipt</h2>
          <p>Find a customer, select a booked project and float, then record a payment</p>
        </div>
      </div>

      <form className="panel form" onSubmit={save}>
        <div className="field">
          <label htmlFor="receipt-customer-search">Search customer by name or CID</label>
          <input
            id="receipt-customer-search"
            type="search"
            value={customerSearch}
            onChange={changeCustomerSearch}
            placeholder="Enter customer name or CID"
          />
        </div>
        <div className="field">
          <label htmlFor="receipt-customer">Customer</label>
          <select id="receipt-customer" required value={customerId} onChange={selectCustomer}>
            <option value="">Select customer</option>
            {filteredCustomers.map(customer => (
              <option key={customer.id} value={customer.id}>{customer.name} ({customer.cid})</option>
            ))}
          </select>
        </div>

        {selectedCustomer && (
          <div className="details full">
            <div><small>CID</small><strong>{selectedCustomer.cid || '-'}</strong></div>
            <div><small>Phone</small><strong>{selectedCustomer.phone || '-'}</strong></div>
            <div><small>Email</small><strong>{selectedCustomer.email || '-'}</strong></div>
          </div>
        )}

        <div className="field">
          <label htmlFor="receipt-project">Booked project</label>
          <select id="receipt-project" required value={projectId} onChange={selectProject} disabled={!customerProjects.length}>
            <option value="">Select project</option>
            {customerProjects.map(project => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="receipt-float">Booked float</label>
          <select id="receipt-float" required value={bookingId} onChange={selectBooking} disabled={!projectId || !projectBookings.length}>
            <option value="">Select booked float</option>
            {projectBookings.map(booking => (
              <option key={booking.id} value={booking.id}>
                Float {booking.floatNo} — {booking.squareYards} sq. yards
              </option>
            ))}
          </select>
        </div>

        {selectedCustomer && !customerProjects.length && (
          <p className="muted full">This customer has no active booked projects.</p>
        )}

        {selectedBooking && (
          <>
            <div className="details full">
              <div><small>Sale price</small><strong>{money(selectedBooking.salePrice)}</strong></div>
              <div><small>Previously collected</small><strong>{money(selectedBooking.collectedAmount)}</strong></div>
              <div><small>Balance before receipt</small><strong>{money(balanceBeforeReceipt)}</strong></div>
              <div><small>Pending after receipt</small><strong>{money(pendingAfterReceipt)}</strong></div>
            </div>
            <div className="field">
              <label htmlFor="receipt-amount">Receipt amount (₹)</label>
              <input
                id="receipt-amount"
                required
                type="number"
                min=".01"
                max={balanceBeforeReceipt}
                step=".01"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                disabled={balanceBeforeReceipt <= 0}
              />
            </div>
            <div className="field">
              <label htmlFor="receipt-date">Receipt date</label>
              <input
                id="receipt-date"
                required
                type="date"
                value={receiptDate}
                onChange={event => setReceiptDate(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="receipt-payment-mode">Mode of payment</label>
              <select
                id="receipt-payment-mode"
                required
                value={paymentMode}
                onChange={event => {
                  setPaymentMode(event.target.value);
                  setOtherPaymentMode('');
                }}
              >
                <option value="">Select payment mode</option>
                <option value="ONLINE">Online</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="OTHER">Others</option>
              </select>
            </div>
            {paymentMode === 'OTHER' && (
              <div className="field">
                <label htmlFor="receipt-other-payment-mode">Enter payment mode</label>
                <input
                  id="receipt-other-payment-mode"
                  required
                  maxLength="100"
                  value={otherPaymentMode}
                  onChange={event => setOtherPaymentMode(event.target.value)}
                  placeholder="Enter payment mode"
                />
              </div>
            )}
            <div className="field full">
              <label htmlFor="receipt-comments">Comments</label>
              <textarea
                id="receipt-comments"
                maxLength="1000"
                rows="3"
                value={comments}
                onChange={event => setComments(event.target.value)}
                placeholder="Add comments (optional)"
              />
            </div>
            {amountExceedsBalance && <p className="error full">Receipt amount cannot exceed the pending balance.</p>}
          </>
        )}

        {error && <p className="error full">{error}</p>}

        <div className="full">
          <button disabled={!selectedBooking || balanceBeforeReceipt <= 0 || amountExceedsBalance || saving}>
            {saving ? 'Saving...' : 'Save receipt'}
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="section-head">
          <div>
            <h3>Receipt dashboard</h3>
            <p>{filteredRows.length} receipts · Total {money(filteredTotal)}</p>
          </div>
          <div className="inline">
            <button type="button" className="secondary" onClick={downloadExcel} disabled={!filteredRows.length}>
              <Download size={15} /> Excel
            </button>
            <button type="button" className="primary" onClick={downloadPdf} disabled={!filteredRows.length}>
              <Download size={15} /> PDF
            </button>
          </div>
        </div>
        <div className="form">
          <div className="field">
            <label htmlFor="receipt-filter-date-from">From date</label>
            <input id="receipt-filter-date-from" type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="receipt-filter-date-to">To date</label>
            <input id="receipt-filter-date-to" type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="receipt-filter-pb">PB number</label>
            <input id="receipt-filter-pb" type="search" value={pbFilter} onChange={event => setPbFilter(event.target.value)} placeholder="Filter by PB number" />
          </div>
          <div className="field">
            <label htmlFor="receipt-filter-customer">Customer</label>
            <select id="receipt-filter-customer" value={customerFilter} onChange={event => setCustomerFilter(event.target.value)}>
              <option value="">All customers</option>
              {customerOptions.map(customer => <option key={customer} value={customer}>{customer}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="receipt-filter-project">Project</label>
            <select id="receipt-filter-project" value={projectFilter} onChange={event => setProjectFilter(event.target.value)}>
              <option value="">All projects</option>
              {projectOptions.map(project => <option key={project} value={project}>{project}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="receipt-filter-payment-mode">Mode of payment</label>
            <select id="receipt-filter-payment-mode" value={paymentModeFilter} onChange={event => setPaymentModeFilter(event.target.value)}>
              <option value="">All payment modes</option>
              <option value="ONLINE">Online</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Others</option>
            </select>
          </div>
          <div className="full">
            <button type="button" className="secondary" onClick={clearFilters}>Clear filters</button>
          </div>
        </div>
        {dateRangeInvalid && <p className="error">From date must be on or before To date.</p>}
        <Table
          headers={['Receipt date', 'PB No', 'Customer', 'Project', 'Float', 'Amount', 'Payment mode', 'Actions']}
          rows={filteredRows.map(receipt => [
            receipt.receiptDate,
            receipt.pbNo,
            receipt.customerName,
            receipt.projectName,
            receipt.floatNo,
            money(receipt.amount),
            formatPaymentMode(receipt),
            <Actions
              key={receipt.id}
              onView={() => view(receipt)}
              onEdit={() => editReceipt(receipt)}
              onDelete={() => del(receipt)}
            />
          ])}
        />
      </div>

      <Modal open={Boolean(record)} title={`Receipt ${record?.id || ''}`} subtitle={record?.pbNo || ''} onClose={() => setRecord(null)} footer={<button type="button" className="secondary" onClick={() => setRecord(null)}>Close</button>}>
        {record && <div className="modal-detail-grid">
          <div className="modal-detail"><small>PB number</small><strong>{record.pbNo}</strong></div>
          <div className="modal-detail"><small>Customer</small><strong>{record.customerName}</strong></div>
          <div className="modal-detail"><small>Project</small><strong>{record.projectName}</strong></div>
          <div className="modal-detail"><small>Float</small><strong>{record.floatNo}</strong></div>
          <div className="modal-detail"><small>Receipt date</small><strong>{record.receiptDate}</strong></div>
          <div className="modal-detail"><small>Amount</small><strong>{money(record.amount)}</strong></div>
          <div className="modal-detail"><small>Mode of payment</small><strong>{formatPaymentMode(record)}</strong></div>
          <div className="modal-detail"><small>Comments</small><strong>{record.comments || '-'}</strong></div>
          <div className="modal-detail"><small>Booking status</small><Status value={record.bookingStatus} /></div>
        </div>}
      </Modal>

      <Modal open={Boolean(editDraft)} title="Edit receipt" subtitle={editDraft?.pbNo || ''} onClose={() => setEditDraft(null)} footer={<><button type="button" className="secondary" onClick={() => setEditDraft(null)}>Cancel</button><button type="submit" form="receipt-edit-form">Save changes</button></>}>
        {editDraft && <form id="receipt-edit-form" className="modal-edit-form" onSubmit={saveEdit}>
          <div className="field"><label>Amount (₹)</label><input required type="number" min=".01" step=".01" value={editDraft.amount} onChange={event => setEditDraft({ ...editDraft, amount: event.target.value })} /></div>
          <div className="field"><label>Receipt date</label><input required type="date" value={editDraft.receiptDate} onChange={event => setEditDraft({ ...editDraft, receiptDate: event.target.value })} /></div>
          <div className="field">
            <label htmlFor="receipt-edit-payment-mode">Mode of payment</label>
            <select id="receipt-edit-payment-mode" required value={editDraft.paymentMode} onChange={event => setEditDraft({ ...editDraft, paymentMode: event.target.value, otherPaymentMode: '' })}>
              <option value="">Select payment mode</option>
              <option value="ONLINE">Online</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Others</option>
            </select>
          </div>
          {editDraft.paymentMode === 'OTHER' && (
            <div className="field">
              <label htmlFor="receipt-edit-other-payment-mode">Enter payment mode</label>
              <input id="receipt-edit-other-payment-mode" required maxLength="100" value={editDraft.otherPaymentMode} onChange={event => setEditDraft({ ...editDraft, otherPaymentMode: event.target.value })} />
            </div>
          )}
          <div className="field full">
            <label htmlFor="receipt-edit-comments">Comments</label>
            <textarea id="receipt-edit-comments" maxLength="1000" rows="3" value={editDraft.comments} onChange={event => setEditDraft({ ...editDraft, comments: event.target.value })} />
          </div>
        </form>}
      </Modal>
    </section>
  );
}
