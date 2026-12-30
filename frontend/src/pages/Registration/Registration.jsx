import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download } from 'lucide-react';
import { request, say, today } from '../../services/api';
import { Table } from '../../components/Common';
import { downloadXlsx } from '../../utils/xlsxExport';

export default function Registration() {
  const [projects, setProjects] = useState([]);
  const [floats, setFloats] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [floatId, setFloatId] = useState('');
  const [registrationDate, setRegistrationDate] = useState(today());
  const [documentNumber, setDocumentNumber] = useState('');
  const [remarks, setRemarks] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [floatFilter, setFloatFilter] = useState('');
  const [documentFilter, setDocumentFilter] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadRegistrations() {
    try {
      setRegistrations(await request('/registrations'));
    } catch (error) {
      say(error.message);
    }
  }

  useEffect(() => {
    request('/projects').then(setProjects).catch(error => say(error.message));
    loadRegistrations();
  }, []);

  useEffect(() => {
    let active = true;
    setFloatId('');
    setFloats([]);
    if (!projectId) {
      return () => { active = false; };
    }

    request(`/projects/${projectId}/floats`)
      .then(projectFloats => {
        if (active) setFloats(projectFloats);
      })
      .catch(error => {
        if (active) {
          setFloats([]);
          say(error.message);
        }
      });

    return () => { active = false; };
  }, [projectId]);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const filterFloats = [...new Map(
    registrations
      .filter(registration => !projectFilter || String(registration.projectId) === projectFilter)
      .map(registration => [
        String(registration.floatId),
        { id: registration.floatId, number: registration.floatNumber }
      ])
  ).values()];
  const filteredRegistrations = dateRangeInvalid ? [] : registrations.filter(registration =>
    (!dateFrom || registration.registrationDate >= dateFrom)
    && (!dateTo || registration.registrationDate <= dateTo)
    && (!projectFilter || String(registration.projectId) === projectFilter)
    && (!floatFilter || String(registration.floatId) === floatFilter)
    && String(registration.documentNumber || '').toLowerCase().includes(documentFilter.trim().toLowerCase())
  );

  function clearSearch() {
    setDateFrom('');
    setDateTo('');
    setProjectFilter('');
    setFloatFilter('');
    setDocumentFilter('');
  }

  function downloadExcel() {
    const generatedAt = new Date().toLocaleString('en-IN');
    const selectedProjectName = projects.find(project => String(project.id) === projectFilter)?.name || 'All projects';
    const selectedFloatNumber = filterFloats.find(projectFloat => String(projectFloat.id) === floatFilter)?.number;
    const selectedFloatName = selectedFloatNumber ? `Float ${selectedFloatNumber}` : 'All floats';
    const reportRows = [
      ['Registration Report'],
      [`Date range: ${dateFrom || 'Any'} to ${dateTo || 'Any'}  |  Document number: ${documentFilter || 'All'}`],
      [`Project: ${selectedProjectName}  |  Float: ${selectedFloatName}`],
      [`Matching registrations: ${filteredRegistrations.length}  |  Generated: ${generatedAt}`],
      [],
      ['Registration date', 'Document number', 'Project', 'Float', 'Remarks'],
      ...filteredRegistrations.map(registration => [
        registration.registrationDate,
        registration.documentNumber,
        registration.projectName,
        `Float ${registration.floatNumber}`,
        registration.remarks || ''
      ]),
      [`EstateFlow | Registration report | ${filteredRegistrations.length} registrations`]
    ];
    const firstDataRow = 7;
    const lastDataRow = firstDataRow + filteredRegistrations.length - 1;
    downloadXlsx('registration-report.xlsx', [{
      name: 'Registrations',
      rows: reportRows,
      styles: {
        titleRows: [1],
        infoRows: [2, 3, 4],
        headerRows: [6],
        footerRows: [reportRows.length],
        alternateRowsFrom: firstDataRow,
        columnWidths: [18, 24, 28, 16, 48],
        freezeRows: 6,
        autoFilter: { fromRow: 6, toRow: lastDataRow, toColumn: 'E' },
        mergeCells: ['A1:E1', 'A2:E2', 'A3:E3', 'A4:E4', `A${reportRows.length}:E${reportRows.length}`]
      }
    }]);
  }

  function downloadPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const selectedProjectName = projects.find(project => String(project.id) === projectFilter)?.name || 'All';
    const selectedFloatNumber = filterFloats.find(projectFloat => String(projectFloat.id) === floatFilter)?.number;
    const selectedFloatName = selectedFloatNumber ? `Float ${selectedFloatNumber}` : 'All';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Registration Report', 14, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Date range: ${dateFrom || 'Any'} to ${dateTo || 'Any'}  |  Document number: ${documentFilter || 'All'}`, 14, 23);
    doc.text(`Project: ${selectedProjectName}  |  Float: ${selectedFloatName}`, 14, 28);
    doc.text(`Matching registrations: ${filteredRegistrations.length}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 14, 33);
    autoTable(doc, {
      startY: 39,
      head: [['Registration date', 'Document number', 'Project', 'Float', 'Remarks']],
      body: filteredRegistrations.map(registration => [
        registration.registrationDate,
        registration.documentNumber,
        registration.projectName,
        `Float ${registration.floatNumber}`,
        registration.remarks || ''
      ]),
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      margin: { left: 14, right: 14 }
    });

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setTextColor(104, 118, 111);
      doc.text(`EstateFlow • Registration report • Page ${page} of ${pageCount}`, 148.5, 204, { align: 'center' });
    }
    doc.save('registration-report.pdf');
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await request('/registrations', {
        method: 'POST',
        body: JSON.stringify({
          projectId: Number(projectId),
          floatId: Number(floatId),
          registrationDate,
          documentNumber: documentNumber.trim(),
          remarks: remarks.trim() || null
        })
      });
      await loadRegistrations();
      setProjectId('');
      setFloatId('');
      setRegistrationDate(today());
      setDocumentNumber('');
      setRemarks('');
      say('Registration saved');
    } catch (error) {
      say(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Registration</h2>
          <p>Record registration details for a project float</p>
        </div>
      </div>

      <form className="panel form" onSubmit={save}>
        <div className="field">
          <label htmlFor="registration-project">Project name</label>
          <select
            id="registration-project"
            required
            value={projectId}
            onChange={event => setProjectId(event.target.value)}
          >
            <option value="">Select project</option>
            {projects.map(project => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="registration-float">Float name</label>
          <select
            id="registration-float"
            required
            disabled={!projectId || !floats.length}
            value={floatId}
            onChange={event => setFloatId(event.target.value)}
          >
            <option value="">Select float</option>
            {floats.map(projectFloat => (
              <option key={projectFloat.id} value={projectFloat.id}>
                Float {projectFloat.floatNumber} — {projectFloat.squareYards} sq. yards
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="registration-date">Registration date</label>
          <input
            id="registration-date"
            required
            type="date"
            value={registrationDate}
            onChange={event => setRegistrationDate(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="registration-document-number">Registration document number</label>
          <input
            id="registration-document-number"
            required
            maxLength="100"
            value={documentNumber}
            onChange={event => setDocumentNumber(event.target.value)}
          />
        </div>
        <div className="field full">
          <label htmlFor="registration-remarks">Remarks</label>
          <textarea
            id="registration-remarks"
            maxLength="2000"
            rows="3"
            value={remarks}
            onChange={event => setRemarks(event.target.value)}
            placeholder="Optional remarks"
          />
        </div>
        <div className="full">
          <button type="submit" disabled={saving || !projects.length}>
            {saving ? 'Saving...' : 'Save registration'}
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="section-head">
          <div>
            <h3>Registration records</h3>
            <p>{filteredRegistrations.length} matching registrations</p>
          </div>
          <div className="inline">
            <button type="button" className="secondary" onClick={downloadExcel} disabled={!filteredRegistrations.length}>
              <Download size={15} /> Excel
            </button>
            <button type="button" className="primary" onClick={downloadPdf} disabled={!filteredRegistrations.length}>
              <Download size={15} /> PDF
            </button>
          </div>
        </div>
        <div className="form">
          <div className="field">
            <label htmlFor="registration-filter-from">From date</label>
            <input id="registration-filter-from" type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="registration-filter-to">To date</label>
            <input id="registration-filter-to" type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="registration-filter-project">Project</label>
            <select
              id="registration-filter-project"
              value={projectFilter}
              onChange={event => {
                setProjectFilter(event.target.value);
                setFloatFilter('');
              }}
            >
              <option value="">All projects</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="registration-filter-float">Float</label>
            <select
              id="registration-filter-float"
              value={floatFilter}
              onChange={event => setFloatFilter(event.target.value)}
              disabled={!filterFloats.length}
            >
              <option value="">All floats</option>
              {filterFloats.map(projectFloat => (
                <option key={projectFloat.id} value={projectFloat.id}>Float {projectFloat.number}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="registration-filter-document">Document number</label>
            <input
              id="registration-filter-document"
              type="search"
              value={documentFilter}
              onChange={event => setDocumentFilter(event.target.value)}
              placeholder="Search document number"
            />
          </div>
          <div className="full">
            <button type="button" className="secondary" onClick={clearSearch}>Clear filters</button>
          </div>
        </div>
        {dateRangeInvalid && <p className="error">From date must be on or before To date.</p>}
        <Table
          headers={['Registration date', 'Document number', 'Project', 'Float', 'Remarks']}
          rows={filteredRegistrations.map(registration => [
            registration.registrationDate,
            registration.documentNumber,
            registration.projectName,
            `Float ${registration.floatNumber}`,
            registration.remarks || '-'
          ])}
        />
      </div>
    </section>
  );
}
