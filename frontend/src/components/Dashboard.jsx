
import React, { useEffect, useState } from 'react';
import { Building2, Grid3X3, CalendarCheck, ReceiptText, BadgeIndianRupee, CircleDollarSign, Pencil, Check, X, ExternalLink, Users } from 'lucide-react';
import { money, request, say } from '../services/api';
import { Table, Status } from './Common';
import ProjectSalesComparison from './ProjectSalesComparison';
import TeamManager from './TeamManager';
import './Dashboard.css';

function Dashboard({ data, canEditCompanyName = false }) {
  const [companyName, setCompanyName] = useState('Vijara');
  const [companyStyle, setCompanyStyle] = useState('modern');
  const [companyNameDraft, setCompanyNameDraft] = useState('');
  const [companyProfile, setCompanyProfile] = useState({ description: '', address: '', phone: '', email: '', website: '', whatsapp: '', yearsExperience: '', amenities: '', founderName: '', founderQuote: '', testimonials: '' });
  const [companyProfileDraft, setCompanyProfileDraft] = useState({ description: '', address: '', phone: '', email: '', website: '', whatsapp: '', yearsExperience: '', amenities: '', founderName: '', founderQuote: '', testimonials: '' });
  const [editingCompanyName, setEditingCompanyName] = useState(false);
  const [savingCompanyName, setSavingCompanyName] = useState(false);
  const [savingCompanyStyle, setSavingCompanyStyle] = useState(false);

  useEffect(() => {
    let active = true;
    request('/settings/company-name')
      .then(result => {
        if (active) {
          if (result.name) setCompanyName(result.name);
          if (result.style) setCompanyStyle(result.style);
          setCompanyProfile({
            description: result.description || '',
            address: result.address || '',
            phone: result.phone || '',
            email: result.email || '',
            website: result.website || '',
            whatsapp: result.whatsapp || '',
            yearsExperience: result.yearsExperience || '',
            amenities: result.amenities || '',
            founderName: result.founderName || '',
            founderQuote: result.founderQuote || '',
            testimonials: result.testimonials || ''
          });
        }
      })
      .catch(error => say(error.message));
    return () => { active = false; };
  }, []);

  const saleValue = Number(data?.totalSaleValue || 0);
  const collected = Number(data?.totalReceipts || 0);
  const collectionRate = saleValue > 0 ? Math.round((collected / saleValue) * 100) : 0;

  const cards = [
    ['Active projects', data?.totalProjects, Building2, 'Portfolio'],
    ['Total inventory', data?.totalFloats, Grid3X3, `${data?.availableFloats ?? 0} available`],
    ['Active bookings', data?.totalBookings, CalendarCheck, `${data?.cancelledBookings ?? 0} cancelled`],
    ['Receipts collected', money(collected), ReceiptText, `${collectionRate}% of sales`],
    ['Pending balance', money(data?.pendingBalance), CircleDollarSign, 'Outstanding'],
    ['Total sale value', money(saleValue), BadgeIndianRupee, 'Booked revenue']
  ];

  function startCompanyNameEdit() {
    setCompanyNameDraft(companyName);
    setCompanyProfileDraft(companyProfile);
    setEditingCompanyName(true);
  }

  async function saveCompanyName(event) {
    event.preventDefault();
    const name = companyNameDraft.trim();
    if (!name) {
      say('Company name cannot be empty.');
      return;
    }

    setSavingCompanyName(true);
    try {
      const result = await request('/settings/company-name', {
        method: 'PUT',
        body: JSON.stringify({ name, style: companyStyle, ...companyProfileDraft })
      });
      setCompanyName(result.name);
      setCompanyStyle(result.style || companyStyle);
      setCompanyProfile({
        description: result.description || '',
        address: result.address || '',
        phone: result.phone || '',
        email: result.email || '',
        website: result.website || '',
        whatsapp: result.whatsapp || '',
            yearsExperience: result.yearsExperience || '',
            amenities: result.amenities || '',
            founderName: result.founderName || '',
            founderQuote: result.founderQuote || '',
            testimonials: result.testimonials || ''
      });
      setEditingCompanyName(false);
      say('Company name updated.');
    } catch (error) {
      say(error.message);
    } finally {
      setSavingCompanyName(false);
    }
  }

  async function changeCompanyStyle(event) {
    const style = event.target.value;
    setSavingCompanyStyle(true);
    try {
      const result = await request('/settings/company-name', {
        method: 'PUT',
        body: JSON.stringify({ name: companyName, style, ...companyProfile })
      });
      setCompanyStyle(result.style);
    } catch (error) {
      say(error.message);
    } finally {
      setSavingCompanyStyle(false);
    }
  }

  return (
    <section className="dashboard-page">
      <header className={`dashboard-brand dashboard-brand--${companyStyle}`}>
        <div className="dashboard-brand-content">
          <span className="dashboard-brand-icon"><Building2 size={30} strokeWidth={1.7} /></span>
          {editingCompanyName ? (
            <form className="dashboard-company-editor" onSubmit={saveCompanyName}>
              <label htmlFor="dashboard-company-name">Company name</label>
              <input
                id="dashboard-company-name"
                autoFocus
                maxLength="100"
                value={companyNameDraft}
                onChange={event => setCompanyNameDraft(event.target.value)}
              />
              <details className="dashboard-public-profile-fields">
                <summary>Public website details</summary>
                <label>Company introduction<textarea rows={3} maxLength={500} value={companyProfileDraft.description} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, description: event.target.value })} /></label>
                <label>Business address<input maxLength={300} value={companyProfileDraft.address} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, address: event.target.value })} /></label>
                <label>Phone<input maxLength={50} value={companyProfileDraft.phone} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, phone: event.target.value })} /></label>
                <label>Email<input type="email" maxLength={150} value={companyProfileDraft.email} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, email: event.target.value })} /></label>
                <label>Website URL<input type="url" maxLength={300} placeholder="https://..." value={companyProfileDraft.website} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, website: event.target.value })} /></label>
                <label>WhatsApp URL<input type="url" maxLength={300} placeholder="https://wa.me/..." value={companyProfileDraft.whatsapp} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, whatsapp: event.target.value })} /></label>
                <label>Years of experience<input maxLength={20} placeholder="e.g. 15+" value={companyProfileDraft.yearsExperience} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, yearsExperience: event.target.value })} /></label>
                <label>Amenities (comma separated)<textarea rows={3} maxLength={900} placeholder="Wide roads, Water supply, Parks" value={companyProfileDraft.amenities} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, amenities: event.target.value })} /></label>
                <label>Founder name<input maxLength={100} value={companyProfileDraft.founderName} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, founderName: event.target.value })} /></label>
                <label>Founder quote<textarea rows={3} maxLength={500} value={companyProfileDraft.founderQuote} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, founderQuote: event.target.value })} /></label>
                <label>Testimonials (one per line: Name | quote)<textarea rows={3} maxLength={900} value={companyProfileDraft.testimonials} onChange={event => setCompanyProfileDraft({ ...companyProfileDraft, testimonials: event.target.value })} /></label>
              </details>
              <div className="dashboard-company-actions">
                <button type="submit" className="dashboard-company-save" disabled={savingCompanyName}>
                  <Check size={15} /> {savingCompanyName ? 'Saving...' : 'Save'}
                </button>
                <button type="button" className="dashboard-company-cancel" onClick={() => setEditingCompanyName(false)} disabled={savingCompanyName}>
                  <X size={15} /> Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="dashboard-brand-copy">
              <h2>{companyName}</h2>
            </div>
          )}
        </div>
        {canEditCompanyName && !editingCompanyName && (
          <div className="dashboard-brand-tools">
            <select
              aria-label="Company name style"
              value={companyStyle}
              onChange={changeCompanyStyle}
              disabled={savingCompanyStyle}
            >
              <option value="modern">Modern</option>
              <option value="elegant">Elegant</option>
              <option value="classic">Classic</option>
              <option value="minimal">Minimal</option>
            </select>
            <button type="button" className="dashboard-brand-edit" onClick={startCompanyNameEdit}>
              <Pencil size={14} /> Edit name
            </button>
            <button type="button" className="dashboard-brand-edit" onClick={() => document.getElementById('core-team')?.scrollIntoView({ behavior: 'smooth' })}>
              <Users size={14} /> Core team
            </button>
            <a className="dashboard-brand-edit dashboard-public-site-link" href="/l/vijara" target="_blank" rel="noreferrer">
              <ExternalLink size={14} /> View public site
            </a>
          </div>
        )}
      </header>

      <div className="section-head dashboard-overview-head">
        <div>
          <h2>Dashboard overview</h2>
          <p>Your business at a glance</p>
        </div>
      </div>

      <div className="stats">

        {cards.map(([label, value, Icon, context]) => (
          <div className="stat" key={label}>
            <span className="kpi-icon"><Icon size={17} strokeWidth={1.9} /></span>
            <small>{label}</small>
            <strong>{value ?? '—'}</strong>
            <em>{context}</em>
          </div>
        ))}

      </div>

      <ProjectSalesComparison />

      {canEditCompanyName && <TeamManager />}

      <div className="panel">
        <h3>Recent bookings</h3>

        <Table
          headers={[
            'PB No',
            'Customer',
            'Project',
            'Float',
            'Sale price',
            'Status'
          ]}
          rows={(data?.recentBookings || []).map(b => [
            b.pbNo,
            b.customerName,
            b.projectName,
            b.floatNo,
            money(b.salePrice),
            <Status key={b.id} value={b.status} />
          ])}
        />
      </div>

      <div className="panel">
        <h3>Recent receipts</h3>

        <Table
          headers={[
            'Date',
            'PB No',
            'Customer',
            'Project',
            'Float',
            'Amount'
          ]}
          rows={(data?.recentReceipts || []).map(r => [
            r.receiptDate,
            r.pbNo,
            r.customerName,
            r.projectName,
            r.floatNo,
            money(r.amount)
          ])}
        />
      </div>

    </section>
  );
}

export default Dashboard;
