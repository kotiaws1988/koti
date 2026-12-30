import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Activity, Award, CalendarCheck, Compass, Users, ArrowRight, Building2, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Droplets, ExternalLink, FileCheck, Globe, Grid3X3, Image as ImageIcon, Landmark, MapPin, Phone, Play, Route, Search, ShieldCheck, Trees, Video, X, Zap, Mail } from 'lucide-react';
import { API } from '../../services/api';
import './PublicSite.css';

const API_ORIGIN = API.replace(/\/api\/?$/, '');

function useCountUp(target, duration = 1400) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return undefined;
    }
    let frame;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = now => {
        const t = Math.min(1, (now - start) / duration);
        setValue(Math.round(target * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [target, duration]);
  return [ref, value];
}

function StatItem({ icon: Icon, value, suffix = '', label }) {
  const numeric = Number(value);
  const [ref, count] = useCountUp(Number.isFinite(numeric) ? numeric : 0);
  return (
    <div className="public-stat" ref={ref}>
      <span className="public-stat-icon"><Icon size={20} /></span>
      <div><strong>{Number.isFinite(numeric) ? count : value}{suffix && <sup>{suffix}</sup>}</strong><small>{label}</small></div>
    </div>
  );
}

const SQYD_PER_ACRE = 4840;
function formatAcres(sqYards) {
  const acres = Number(sqYards) / SQYD_PER_ACRE;
  return Number.isFinite(acres) && acres > 0 ? `${acres.toFixed(2)} acres` : '—';
}

function whatsappLink(company, message) {
  const digits = (String(company.whatsapp || '').match(/wa\.me\/(\d+)/)?.[1]) || String(company.whatsapp || company.phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

// Accepts "98765 43210", "+91 9876543210" or "09876543210"
function mobileNumber(value) {
  const digits = value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
}

async function sendEnquiry(body) {
  const response = await fetch(`${API}/public/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => null);
  if (response?.ok) return;
  const data = await response?.json().catch(() => null);
  throw new Error((response && response.status !== 404 && data?.message) || 'We could not send your request. Please call us instead.');
}

function ThankYou({ name, text, whatsapp }) {
  return (
    <div className="public-thanks" role="status">
      <span><CheckCircle2 size={34} /></span>
      <h3>Thank you, {name}!</h3>
      <p>{text}</p>
      {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer">Chat on WhatsApp</a>}
    </div>
  );
}

function VisitModal({ project, company, onClose }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', date: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentName, setSentName] = useState('');
  useEffect(() => {
    const onKey = event => event.key === 'Escape' && onClose();
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const phone = mobileNumber(form.phone);
    if (name.length < 2) return setError('Please enter your name.');
    if (!phone) return setError('Please enter a 10-digit mobile number.');
    setError('');
    setSending(true);
    try {
      await sendEnquiry({ type: 'SITE_VISIT', name, phone, email: form.email.trim(), projectName: project ? project.name : '', preferredDate: form.date || null });
      setSentName(name);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="public-modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <form className="public-modal" onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label="Book a site visit">
        <button type="button" className="public-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className="public-eyebrow">Free site visit</span>
        <h2>Book a site visit</h2>
        {project && <p className="public-modal-project"><MapPin size={15} />{project.name}, {project.location}</p>}
        <p className="public-modal-sub">Pick a date and we will arrange a guided visit, with pick-up and drop on request.</p>
        {sentName ? <ThankYou name={sentName} text="We will call you shortly to confirm your site visit." whatsapp={whatsappLink(company, `Hi, I am ${sentName}. I requested a site visit${project ? ` for ${project.name}` : ''}.`)} /> : <>
        <label>Full name<input value={form.name} onChange={set('name')} placeholder="Your name" autoFocus /></label>
        <label>Mobile number<input value={form.phone} onChange={set('phone')} inputMode="numeric" placeholder="10-digit mobile" /></label>
        <label><span>Email <small>(optional)</small></span><input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>
        <label>Preferred date<input type="date" value={form.date} min={new Date().toISOString().slice(0, 10)} onChange={set('date')} /></label>
        {error && <p className="public-modal-error" role="alert">{error}</p>}
        <button type="submit" className="public-gold-button" disabled={sending}>{sending ? 'Sending...' : 'Book My Site Visit'} <ArrowRight size={16} /></button>
        </>}
      </form>
    </div>
  );
}

function BrochureViewer({ project, company, images, onClose, onVisit }) {
  const [page, setPage] = useState(0);
  const [rotation, setRotation] = useState({ x: -4, y: -14 });
  const [flipped, setFlipped] = useState(false);
  const [reading, setReading] = useState(false);
  const drag = useRef(null);
  const approvals = project.approvals || [];
  const plots = project.floats || [];
  const pages = [
    { key: 'cover', label: 'Cover', body: (
      <div className="b3-cover" style={images[0] ? { backgroundImage: `linear-gradient(rgba(7,31,23,.25), rgba(7,31,23,.92)), url(${images[0]})` } : undefined}>
        <span className="b3-brand">{(company.name || 'Vijara').toUpperCase()}</span>
        <div>
          {project.type && <span className="b3-chip">{formatProjectType(project.type)}</span>}
          <h3>{project.name}</h3>
          <p><MapPin size={12} /> {project.location}</p>
          <div className="b3-seals">{approvals.map(a => <span key={a}>{approvalLabel(a, 'approved')}</span>)}</div>
        </div>
      </div>) },
    { key: 'overview', label: 'Overview', body: (
      <div className="b3-page">
        <span className="b3-kicker">Overview</span><h4>About {project.name}</h4>
        <p>{project.description || 'A premium plotted community with clear titles and verified approvals.'}</p>
        <dl>
          <div><dt>Plots</dt><dd>{plots.length || project.totalFloats || '—'}</dd></div>
          <div><dt>Layout area</dt><dd>{project.totalSquareYards != null ? formatAcres(project.totalSquareYards) : '—'}</dd></div>
          <div><dt>Starting from</dt><dd>{project.startingPrice != null ? formatPrice(project.startingPrice) : 'On request'}</dd></div>
          <div><dt>Status</dt><dd>{formatProjectStatus(project.status) || '—'}</dd></div>
        </dl>
      </div>) },
    { key: 'ready', label: 'Amenities', body: (
      <div className="b3-page">
        <span className="b3-kicker">Ready to build</span><h4>Infrastructure</h4>
        <ul>{['Wide internal roads', 'Water supply', 'Electricity & street lights', 'Parks & greenery', 'Gated security', 'Clear title', 'Registration support'].map(item => <li key={item}><CheckCircle2 size={13} />{item}</li>)}</ul>
      </div>) },
    { key: 'contact', label: 'Contact', body: (
      <div className="b3-page b3-contact">
        <span className="b3-kicker">Visit us</span><h4>{company.name || 'Vijara'}</h4>
        {company.address && <p><MapPin size={13} /> {company.address}</p>}
        {company.phone && <p><Phone size={13} /> {company.phone}</p>}
        {company.email && <p><Mail size={13} /> {company.email}</p>}
        <p className="b3-note">Book a free guided site visit with pick-up and drop on request.</p>
      </div>) }
  ];
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') { if (reading) setReading(false); else onClose(); }
      if (event.key === 'ArrowRight') setPage(p => Math.min(pages.length - 1, p + 1));
      if (event.key === 'ArrowLeft') setPage(p => Math.max(0, p - 1));
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [onClose, reading, pages.length]);
  const current = pages[page];
  return (
    <div className="b3-viewer" role="dialog" aria-modal="true" aria-label={`${project.name} 3D brochure`}>
      <div className="b3-top">
        <div><strong>{project.name}</strong><small>{project.location} · 3D Brochure</small></div>
        <span>Drag to rotate · Use arrows to turn pages</span>
        <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="b3-stage"
        onPointerDown={event => { drag.current = { x: event.clientX, y: event.clientY, start: rotation }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { if (!drag.current) return; setRotation({ y: drag.current.start.y + (event.clientX - drag.current.x) / 3, x: Math.max(-35, Math.min(35, drag.current.start.x - (event.clientY - drag.current.y) / 4)) }); }}
        onPointerUp={() => { drag.current = null; }}>
        <div className="b3-book" style={{ transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y + (flipped ? 180 : 0)}deg)` }}>
          <div className="b3-face b3-front" key={current.key}>{current.body}</div>
          <div className="b3-face b3-back"><Building2 size={42} /><strong>{company.name || 'Vijara'}</strong><small>Property developments</small></div>
        </div>
      </div>
      <div className="b3-controls">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page">‹</button>
        <span><i>{pages.map((p, i) => <b key={p.key} className={i === page ? 'on' : ''} />)}</i>{current.label}</span>
        <button type="button" disabled={page === pages.length - 1} onClick={() => setPage(page + 1)} aria-label="Next page">›</button>
        <em />
        <button type="button" onClick={() => setFlipped(f => !f)}>Flip</button>
        <button type="button" onClick={() => setReading(true)}>Read</button>
        <button type="button" className="gold" onClick={onVisit}><CalendarCheck size={15} /> Site Visit</button>
      </div>
      {reading && <div className="b3-reader" onClick={() => setReading(false)}><div className="b3-reader-page" onClick={event => event.stopPropagation()}>{current.body}</div><button type="button" aria-label="Close reader" onClick={() => setReading(false)}><X size={18} /></button></div>}
    </div>
  );
}

const splitLine = line => line.split('|').map(part => part.trim());

function EnquiryCard({ project, company }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentName, setSentName] = useState('');
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const phone = mobileNumber(form.phone);
    if (name.length < 2) return setError('Please enter your name.');
    if (!phone) return setError('Please enter a 10-digit mobile number.');
    setError('');
    setSending(true);
    try {
      await sendEnquiry({ type: 'ENQUIRY', name, phone, email: form.email.trim(), projectName: project.name });
      setSentName(name);
      setForm({ name: '', phone: '', email: '' });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <form className="public-enquiry" onSubmit={submit} noValidate>
      <header><h3>Get best price &amp; offers</h3><small>{project.name}, {project.location}</small></header>
      {sentName ? <ThankYou name={sentName} text="We will call you shortly with prices and offers." whatsapp={whatsappLink(company, `Hi, I am ${sentName}. I enquired about ${project.name}.`)} /> : <>
      <label>Full name<input value={form.name} onChange={set('name')} placeholder="Your name" /></label>
      <label>Mobile number<input value={form.phone} onChange={set('phone')} inputMode="numeric" placeholder="10-digit mobile" /></label>
      <label>Email <small>(optional)</small><input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>
      {error && <p className="public-modal-error" role="alert">{error}</p>}
      <button type="submit" className="public-gold-button" disabled={sending}>{sending ? 'Sending...' : 'Send Enquiry'} <ArrowRight size={16} /></button>
      <p className="public-enquiry-note">By submitting you agree to be contacted by {company.name || 'us'}.</p>
      </>}
    </form>
  );
}

function formatPrice(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatProjectType(value) {
  return ({
    VILLA_PLOT: 'Villa plots',
    OPEN_PLOT: 'Open plots',
    OTHER: 'Other'
  })[value] || value;
}

function formatProjectStatus(value) {
  return value === 'ONGOING' ? 'Ongoing' : value === 'COMPLETED' ? 'Completed' : '';
}

function approvalLabel(value, suffix = 'Approved') {
  return /(approv|regist|title|converted)/i.test(value) ? value : `${value} ${suffix}`;
}

function isImageUrl(value) {
  try {
    return /\.(jpe?g|png|webp|avif|gif)$/i.test(new URL(value).pathname);
  } catch {
    return false;
  }
}

function isVideoUrl(value) {
  try {
    const url = new URL(value);
    return /\.(mp4|webm)$/i.test(url.pathname) ||
      ['youtube.com', 'www.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com'].includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function videoEmbedUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be' || host === 'youtube.com' || host === 'www.youtube.com') {
      const id = host === 'youtu.be'
        ? url.pathname.split('/').filter(Boolean)[0]
        : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
      return id && /^[\w-]+$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === 'vimeo.com' || host === 'www.vimeo.com') {
      const id = url.pathname.split('/').filter(Boolean).pop();
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function isDirectVideoFile(value) {
  try {
    return /\.(mp4|webm)$/i.test(new URL(value).pathname);
  } catch {
    return false;
  }
}

function layoutImageUrl(image) {
  if (!image?.url) return '';
  return image.url.startsWith('http') ? image.url : `${API_ORIGIN}${image.url}`;
}

export default function PublicSite({ projectId = null, projectsPage = false }) {
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedLayout, setSelectedLayout] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedApproval, setSelectedApproval] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [selectedProjectId, setSelectedProjectId] = useState(projectId);
  const [isProjectsPage, setIsProjectsPage] = useState(projectsPage);
  const [selectedFloat, setSelectedFloat] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [visitOpen, setVisitOpen] = useState(false);
  const [brochureOpen, setBrochureOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  useEffect(() => {
    if (!selectedProjectId) return undefined;
    const ids = ['overview', 'highlights', 'layout-plan', 'location', 'approvals', 'brochure'];
    const onScroll = () => {
      let current = ids[0];
      ids.forEach(id => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 170) current = id; });
      setActiveTab(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [selectedProjectId]);

  useEffect(() => {
    if (document.getElementById('public-site-fonts')) return;
    const link = document.createElement('link');
    link.id = 'public-site-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700;800&display=swap';
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    if (!selectedMedia) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setSelectedMedia(null);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedMedia]);

  useEffect(() => {
    let active = true;
    fetch(`${API}/public/site`, { headers: { Accept: 'application/json' } })
      .then(async response => {
        if (!response.ok) throw new Error('Public project information could not be loaded.');
        return response.json();
      })
      .then(data => {
        if (active) {
          setSite(data);
          setSelectedProjectId(projectId);
        }
      })
      .catch(() => {
        if (active) setError('We could not load the project listings right now. Please try again later.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [projectId]);

  const projects = [...(site?.projects || [])]
    .map(project => ({ ...project, brochureUrl: project.brochureUrl && project.brochureUrl.startsWith('/') ? `${API_ORIGIN}${project.brochureUrl}` : project.brochureUrl, galleryUrls: (project.galleryUrls || []).map(url => url.startsWith('/') ? `${API_ORIGIN}${url}` : url) }))
    .sort((a, b) => Number(a.id) - Number(b.id));
  const company = site?.company || {};
  const featuredProject = projects[0];
  const featuredImage = featuredProject?.galleryUrls?.find(isImageUrl);
  const slides = projects.filter(project => project.galleryUrls?.some(isImageUrl)).slice(0, 6);
  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = setInterval(() => setSlideIndex(index => (index + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length]);
  const selectedProject = projects.find(project => String(project.id) === String(selectedProjectId));

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${company.name || 'Vijara'} | Projects`;
    return () => { document.title = previousTitle; };
  }, [company.name]);

  useEffect(() => {
    const closeMenus = keep => document.querySelectorAll('.public-nav-dropdown[open]').forEach(menu => {
      if (!keep || !menu.contains(keep)) menu.removeAttribute('open');
    });
    const onPointerDown = event => closeMenus(event.target);
    const onKey = event => event.key === 'Escape' && closeMenus();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKey); };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const match = window.location.pathname.match(/^\/l\/vijara\/projects\/(\d+)\/?$/);
      setSelectedProjectId(match?.[1] || null);
      setIsProjectsPage(/^\/l\/vijara\/projects\/?$/.test(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (projectId && selectedProject) {
      window.scrollTo({ top: 0 });
    }
  }, [projectId, selectedProject?.id]);
  const [team, setTeam] = useState([]);
  useEffect(() => {
    fetch(`${API}/public/team`).then(response => (response.ok ? response.json() : [])).then(setTeam).catch(() => {});
  }, []);

  // A link such as /l/vijara#team arrives before the content exists, so jump again once it has loaded
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (loading || !id) return undefined;
    const jump = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    // The second jump corrects for pictures that change the page height as they load
    const timers = [setTimeout(jump, 50), setTimeout(jump, 600)];
    return () => timers.forEach(clearTimeout);
  }, [loading]);

  // The founder always comes first, then everyone else in display order
  const isFounder = member => member.name.trim().toLowerCase() === String(company.founderName || '').trim().toLowerCase();
  const teamAfterFounder = [...team.filter(isFounder), ...team.filter(member => !isFounder(member))];
  // If the founder was also added as a member, that entry (with its photo) replaces the plain card
  const showFounderCard = company.founderName ? !team.some(isFounder) : team.length === 0;
  const locations = useMemo(
    () => [...new Set(projects.map(project => project.location).filter(Boolean))].sort(),
    [projects]
  );
  const layouts = useMemo(
    () => [...new Set(projects.map(project => project.projectShape).filter(Boolean))].sort(),
    [projects]
  );
  const projectTypes = useMemo(
    () => [...new Set(projects.map(project => project.type).filter(Boolean))].sort(),
    [projects]
  );
  const approvals = useMemo(
    () => [...new Set(projects.flatMap(project => project.approvals || []))].sort(),
    [projects]
  );
  const visibleProjects = projects.filter(project => {
    const matchesText = `${project.name} ${project.location} ${project.description || ''} ${project.type || ''} ${project.status || ''} ${(project.approvals || []).join(' ')}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesLocation = !selectedLocation || project.location === selectedLocation;
    const matchesLayout = !selectedLayout || project.projectShape === selectedLayout;
    const matchesStatus = !selectedStatus || project.status === selectedStatus;
    const matchesType = !selectedType || project.type === selectedType;
    const matchesApproval = !selectedApproval || (project.approvals || []).includes(selectedApproval);
    const availableCount = (project.floats || []).filter(float => float.status === 'AVAILABLE').length;
    const matchesAvailability = availabilityFilter === 'all' ||
      (availabilityFilter === 'available' && availableCount > 0) ||
      (availabilityFilter === 'none' && (project.floats || []).length > 0 && availableCount === 0);
    return matchesText && matchesLocation && matchesLayout && matchesStatus &&
      matchesType && matchesApproval && matchesAvailability;
  });
  const totalUnits = projects.reduce((sum, project) => sum + Number(project.totalFloats || 0), 0);
  const availableUnits = projects.reduce(
    (sum, project) => sum + (project.floats || []).filter(float => float.status === 'AVAILABLE').length,
    0
  );
  const publishedMedia = projects.flatMap(project =>
    (project.galleryUrls || []).map(url => ({ project, url }))
  );
  const homeView = !isProjectsPage && !selectedProject;
  const to = id => (homeView ? `#${id}` : `/l/vijara#${id}`);
  const downloads = projects.filter(project => project.brochureUrl);
  const photos = publishedMedia.filter(media => isImageUrl(media.url));
  const videos = publishedMedia.filter(media => isVideoUrl(media.url) && !isImageUrl(media.url));

  function showProject(project) {
    setSelectedProjectId(project.id);
    setSelectedFloat(null);
    setGalleryIndex(0);
    setIsProjectsPage(false);
    window.history.pushState({}, '', `/l/vijara/projects/${project.id}`);
    window.scrollTo({ top: 0 });
  }

  function showAllProjects() {
    setSelectedProjectId(null);
    setSelectedFloat(null);
    setIsProjectsPage(true);
    window.history.pushState({}, '', '/l/vijara/projects');
    document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
  }

  function chooseStatus(status) {
    setSelectedStatus(status);
    showAllProjects();
  }

  function closeNavigationMenu(event) {
    event.currentTarget.closest('details')?.removeAttribute('open');
  }

  function clearProjectFilters() {
    setSearch('');
    setSelectedLocation('');
    setSelectedLayout('');
    setSelectedStatus('');
    setSelectedType('');
    setSelectedApproval('');
    setAvailabilityFilter('all');
  }

  const customAmenities = String(company.amenities || '').split(',').map(item => item.trim()).filter(Boolean);
  const testimonials = String(company.testimonials || '').split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const [name, ...rest] = line.split('|');
    return rest.length ? { name: name.trim(), quote: rest.join('|').trim() } : { name: '', quote: name.trim() };
  });
  const phoneLink = String(company.phone || '').replace(/[^\d+]/g, '');

  const renderProjectCard = project => {
              const available = (project.floats || []).filter(float => float.status === 'AVAILABLE').length;
              const preview = (project.galleryUrls || []).find(isImageUrl);
              return (
                <article className="public-project-card" key={project.id}>
                  <button className="public-project-visual" type="button" onClick={() => showProject(project)} aria-label={`View ${project.name}`}>
                    {preview
                      ? <img src={preview} alt="" loading="lazy" />
                      : <span className="public-project-placeholder"><Building2 size={34} /><small>Property project</small></span>}
                    <span className="public-card-badges">{formatProjectStatus(project.status) && <span className={`public-card-status ${project.status.toLowerCase()}`}>{project.status === 'ONGOING' ? <Zap size={12} /> : <CheckCircle2 size={12} />}{formatProjectStatus(project.status)}</span>}{(project.approvals || []).some(a => /rera/i.test(a)) && <span className="public-card-rera"><ShieldCheck size={12} />RERA</span>}</span>
                    <span className="public-project-location public-project-location-overlay"><MapPin size={14} />{project.location}</span>
                  </button>
                  <div className="public-project-card-body">
                    <h3>{project.name}</h3>
                    <p>{project.description || 'Discover plot details, layout, and current availability.'}</p>
                    <div className="public-card-stats">
                      <div><strong>{project.totalFloats || 0}</strong><span>Plots</span></div>
                      <div><strong>{project.totalSquareYards != null ? (Number(project.totalSquareYards) / SQYD_PER_ACRE).toFixed(2) : '—'}</strong><span>Acres</span></div>
                      <div><strong>{available}</strong><span>Available</span></div>
                    </div>
                    {(project.approvals || []).length > 0 && <div className="public-card-approvals">{project.approvals.slice(0, 3).map(a => <span key={a}><CheckCircle2 size={12} />{approvalLabel(a, 'approved')}</span>)}{project.approvals.length > 3 && <span className="public-card-more">+{project.approvals.length - 3} more</span>}</div>}
                    <div className="public-card-actions">
                      <button type="button" className="outline" onClick={() => showProject(project)}>Details</button>
                      <a className="solid" href="#contact">Enquire</a>
                    </div>
                  </div>
                </article>
              );
            };

  return (
    <div className="public-site">
      <header className={`public-nav ${selectedProject ? 'public-nav-solid' : ''}`}>
        <a className="public-brand" href={isProjectsPage ? '/l/vijara#about' : '#about'}>
          <span className="public-brand-icon"><Building2 size={22} /></span>
          <span>{company.name || 'Vijara'}<small>Property developments</small></span>
        </a>
        <nav aria-label="Public website navigation">
          <details className="public-nav-dropdown" name="public-nav">
            <summary>About <ChevronDown size={14} /></summary>
            <div className="public-nav-menu">
              <a href={to('about-us')} onClick={closeNavigationMenu}>About Us</a>
              <a href={to('achievements')} onClick={closeNavigationMenu}>Our Achievements</a>
              <a href={to('why-us')} onClick={closeNavigationMenu}>Why Choose Us</a>
            </div>
          </details>
          <details className="public-nav-dropdown" name="public-nav">
            <summary>Projects <ChevronDown size={14} /></summary>
            <div className="public-nav-menu public-mega">
              <div>
                <span className="public-nav-menu-label">Completed projects</span>
                {projects.filter(project => project.status === 'COMPLETED').map(project => (
                  <button type="button" className="public-mega-done" key={project.id} onClick={event => { showProject(project); closeNavigationMenu(event); }}><CheckCircle2 size={15} />{project.name}</button>
                ))}
                {!projects.some(project => project.status === 'COMPLETED') && <small className="public-mega-empty">No completed projects yet</small>}
              </div>
              <div>
                <span className="public-nav-menu-label">Ongoing projects</span>
                {projects.filter(project => project.status === 'ONGOING').map(project => {
                  const thumb = (project.galleryUrls || []).find(isImageUrl);
                  return (
                    <button type="button" className="public-mega-project" key={project.id} onClick={event => { showProject(project); closeNavigationMenu(event); }}>
                      {thumb ? <img src={thumb} alt="" /> : <span className="public-mega-thumb"><Building2 size={18} /></span>}
                      <span><strong>{project.name}</strong><small>{project.location}</small></span>
                    </button>
                  );
                })}
                {!projects.some(project => project.status === 'ONGOING') && <small className="public-mega-empty">No ongoing projects yet</small>}
                <button type="button" className="public-mega-all" onClick={event => { chooseStatus('ONGOING'); closeNavigationMenu(event); }}><ArrowRight size={15} />All ongoing</button>
              </div>
            </div>
          </details>
          <a href={to('nri')}>NRI Corner</a>
          <details className="public-nav-dropdown" name="public-nav">
            <summary>Media <ChevronDown size={14} /></summary>
            <div className="public-nav-menu">
              <a href={to('gallery')} onClick={closeNavigationMenu}>Photo Gallery</a>
              <a href={to(videos.length > 0 ? 'video-gallery' : 'gallery')} onClick={closeNavigationMenu}>Video Gallery</a>
            </div>
          </details>
          <a href={to('downloads')}>Downloads</a>
          <a href={to('team')}>Core Team</a>
          <a href={to('contact')}>Contact</a>
        </nav>
        <button type="button" className="public-nav-cta" onClick={() => setVisitOpen(true)}>
          <CalendarCheck size={16} /> Book a visit
        </button>
      </header>

      <main>
        {selectedProject ? null : isProjectsPage ? (
          <section className="public-projects-hero">
            <div className={`public-profile-background ${featuredImage ? 'has-image' : 'no-image'}`} aria-hidden="true">
              {featuredImage && <img src={featuredImage} alt="" />}
            </div>
            <div className="public-projects-hero-copy">
              <span className="public-breadcrumb">{company.name || 'Vijara'} <span>/</span> Projects</span>
              <span className="public-eyebrow"><span /> Project directory</span>
              <h1>Explore our<br /><em>projects and plots.</em></h1>
              <p>Browse published projects, filter by location and type, and review plot availability.</p>
            </div>
          </section>
        ) : (
          <section className="public-slider" id="about">
            {slides.length === 0 && <div className="public-slide active"><div className="public-slide-fallback" /></div>}
            {slides.map((project, index) => (
              <div key={project.id} className={`public-slide ${index === slideIndex % slides.length ? 'active' : ''}`}>
                <img src={project.galleryUrls.find(isImageUrl)} alt="" />
              </div>
            ))}
            <div className="public-slider-shade" />
            {(() => {
              const current = slides.length ? slides[slideIndex % slides.length] : featuredProject;
              const thumb = current && (current.galleryUrls || []).find(isImageUrl);
              return (
                <div className="public-slider-inner">
                  <div className="public-slider-copy">
                    {current ? <h1>Own a plot at <em>{current.name}</em></h1> : <h1>Approved plots in <em>growth corridors</em></h1>}
                    <p className="public-slider-lead">{current ? `${current.location}. ${current.description ? String(current.description).split('. ')[0].replace(/\.$/, '') + '.' : 'Approved plots with clear titles and ready infrastructure.'}` : 'Approved gated communities with clear titles and ready infrastructure.'}</p>
                    {approvals.length > 0 && <div className="public-hero-tags">{approvals.slice(0, 4).map(approval => <span key={approval}><CheckCircle2 size={14} />{approval}</span>)}</div>}
                    <div className="public-slider-actions">
                      {current ? <button type="button" className="public-gold-button" onClick={() => showProject(current)}>View {current.name} <ArrowRight size={16} /></button> : <a className="public-gold-button" href="/l/vijara/projects">Explore projects <ArrowRight size={16} /></a>}
                      <button type="button" className="public-ghost-button" onClick={() => setVisitOpen(true)}><CalendarCheck size={16} /> Book Free Site Visit</button>
                    </div>
                  </div>
                  {current && <a className="public-hero-side-card" href={`/l/vijara/projects/${current.id}`} onClick={event => { event.preventDefault(); showProject(current); }}>
                    {thumb && <img src={thumb} alt="" />}
                    <span className="public-hero-chip">{current.status === 'COMPLETED' ? 'Completed' : 'Now selling'}</span>
                    <h3>{current.name}</h3>
                    <small><MapPin size={13} /> {current.location}{(current.floats || []).length ? ` · ${(current.floats || []).length} plots` : ''}</small>
                  </a>}
                </div>
              );
            })()}
            {slides.length > 1 && <div className="public-slider-dots">{slides.map((project, index) => <button type="button" key={project.id} className={index === slideIndex % slides.length ? 'active' : ''} aria-label={`Show ${project.name}`} onClick={() => setSlideIndex(index)} />)}</div>}
          </section>
        )}

        

        {homeView && <section className="public-finder" aria-label="Find a project">
          <div className="public-finder-tabs" role="group" aria-label="Project status">
            {[['', 'All Projects'], ['ONGOING', 'Ongoing'], ['COMPLETED', 'Completed']].map(([value, label]) => (
              <button type="button" key={label} className={selectedStatus === value ? 'active' : ''} aria-pressed={selectedStatus === value} onClick={() => setSelectedStatus(value)}>{label}</button>
            ))}
          </div>
          <div className="public-finder-fields">
            <label><span><Building2 size={12} /> Project type</span><select value={selectedType} onChange={event => setSelectedType(event.target.value)}><option value="">All types</option>{projectTypes.map(type => <option key={type} value={type}>{formatProjectType(type)}</option>)}</select></label>
            <label><span><MapPin size={12} /> Location</span><select value={selectedLocation} onChange={event => setSelectedLocation(event.target.value)}><option value="">All locations</option>{locations.map(location => <option key={location} value={location}>{location}</option>)}</select></label>
            <label><span><Activity size={12} /> Status</span><select value={selectedStatus} onChange={event => setSelectedStatus(event.target.value)}><option value="">Any status</option><option value="ONGOING">Ongoing</option><option value="COMPLETED">Completed</option></select></label>
            <label><span><ShieldCheck size={12} /> Approval</span><select value={selectedApproval} onChange={event => setSelectedApproval(event.target.value)}><option value="">Any approval</option>{approvals.map(approval => <option key={approval} value={approval}>{approval}</option>)}</select></label>
            <button type="button" onClick={showAllProjects}><Search size={16} /> Search</button>
          </div>
        </section>}

        {homeView && <section className="public-portfolio-stats" id="achievements" aria-label="Portfolio statistics">
          {company.yearsExperience && <StatItem icon={Award} value={String(company.yearsExperience).replace(/\D/g, '') || company.yearsExperience} suffix="+" label="Years of experience" />}
          <StatItem icon={Building2} value={loading || error ? '—' : projects.length} label="Published projects" />
          <StatItem icon={Grid3X3} value={loading || error ? '—' : totalUnits} label="Total plots" />
          <StatItem icon={CheckCircle2} value={loading || error ? '—' : availableUnits} label="Available plots" />
          <StatItem icon={MapPin} value={loading || error ? '—' : locations.length} label="Project locations" />
        </section>}

        {homeView && <section className="public-section public-about-section" id="about-us">
          <div className="public-about-media">
            {photos[1] || photos[0] ? <img src={(photos[1] || photos[0]).url} alt="" loading="lazy" /> : <div className="public-project-placeholder"><Building2 size={40} /></div>}
          </div>
          <div className="public-about-copy">
            <span className="public-eyebrow">About {company.name || 'Vijara'}</span>
            <h2>Plots you can trust,<br /><em>communities that grow.</em></h2>
            <p>{company.description || 'We develop approved plotted communities and share clear project, layout and availability details so you can decide with confidence.'}</p>
            <ul className="public-about-points">
              <li><CheckCircle2 size={17} />Clear titles and verified approvals</li>
              <li><CheckCircle2 size={17} />Live plot availability for every project</li>
              <li><CheckCircle2 size={17} />Guided site visits and registration support</li>
            </ul>
            {company.founderQuote && <blockquote className="public-founder"><p>“{company.founderQuote}”</p>{company.founderName && <cite>— {company.founderName}</cite>}</blockquote>}
            <a className="public-gold-button" href="#contact">Talk to our team <ArrowRight size={16} /></a>
          </div>
        </section>}

        {homeView && <section className="public-section public-discovery-section" aria-labelledby="public-discovery-heading">
          <div className="public-section-heading">
            <div><span className="public-eyebrow">Explore with clarity</span><h2 id="public-discovery-heading">Your next step, made simpler</h2><p>Browse published projects, review plot information, and contact Vijara about a visit.</p></div>
          </div>
          <div className="public-discovery-grid">
            <article><span><Building2 size={20} /></span><h3>Find a project</h3><p>Compare published project locations, types, and verified approvals.</p></article>
            <article><span><Grid3X3 size={20} /></span><h3>Explore plot details</h3><p>Review the available inventory and layout information shared for each project.</p></article>
            <article><span><Phone size={20} /></span><h3>Plan a visit</h3><p>Contact the Vijara team to ask questions or arrange a site visit.</p></article>
          </div>
        </section>}

        {!selectedProject && <section className="public-section public-project-section" id="projects">
          <div className="public-section-heading">
            <div>
              <span className="public-eyebrow">Explore</span>
              <h2>Our projects</h2>
              <p>Find project details and check current plot availability.</p>
            </div>
            <div className="public-project-results-summary" aria-live="polite">
              <span>Showing {visibleProjects.length} of {projects.length}</span>
              <button type="button" onClick={clearProjectFilters}>Clear filters</button>
            </div>
          </div>
          <div className="public-project-filter-panel">
            <div className="public-project-status-tabs" role="group" aria-label="Filter projects by status">
              <button type="button" className={selectedStatus === '' ? 'active' : ''} aria-pressed={selectedStatus === ''} onClick={() => setSelectedStatus('')}>All <span>{projects.length}</span></button>
              <button type="button" className={selectedStatus === 'ONGOING' ? 'active' : ''} aria-pressed={selectedStatus === 'ONGOING'} onClick={() => setSelectedStatus('ONGOING')}>Ongoing <span>{projects.filter(project => project.status === 'ONGOING').length}</span></button>
              <button type="button" className={selectedStatus === 'COMPLETED' ? 'active' : ''} aria-pressed={selectedStatus === 'COMPLETED'} onClick={() => setSelectedStatus('COMPLETED')}>Completed <span>{projects.filter(project => project.status === 'COMPLETED').length}</span></button>
            </div>
            <div className="public-project-filter-fields">
              <label className="public-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search projects" /></label>
              <label className="public-select-field"><span>Project type</span><select aria-label="Filter by project type" value={selectedType} onChange={event => setSelectedType(event.target.value)}><option value="">All types</option>{projectTypes.map(type => <option key={type} value={type}>{formatProjectType(type)}</option>)}</select></label>
              <label className="public-select-field"><span>Location</span><select aria-label="Filter by location" value={selectedLocation} onChange={event => setSelectedLocation(event.target.value)}><option value="">All locations</option>{locations.map(location => <option key={location} value={location}>{location}</option>)}</select></label>
              <label className="public-select-field"><span>Approval</span><select aria-label="Filter by approval" value={selectedApproval} onChange={event => setSelectedApproval(event.target.value)}><option value="">All approvals</option>{approvals.map(approval => <option key={approval} value={approval}>{approval}</option>)}</select></label>
            </div>
            <details className="public-advanced-filters">
              <summary>More filters <ChevronDown size={14} /></summary>
              <div className="public-project-filter-fields">
                <label className="public-select-field"><span>Plot availability</span><select aria-label="Filter by plot availability" value={availabilityFilter} onChange={event => setAvailabilityFilter(event.target.value)}><option value="all">Any availability</option><option value="available">Available plots</option><option value="none">No plots available</option></select></label>
                <label className="public-select-field"><span>Layout shape</span><select aria-label="Filter by layout shape" value={selectedLayout} onChange={event => setSelectedLayout(event.target.value)}><option value="">All layouts</option>{layouts.map(layout => <option key={layout} value={layout}>{layout.replace(/_/g, ' ')}</option>)}</select></label>
              </div>
            </details>
          </div>

          {loading && <div className="public-state">Loading published projects…</div>}
          {!loading && error && <div className="public-state public-state-error" role="alert">{error}</div>}
          {!loading && !error && visibleProjects.length === 0 && (
            <div className="public-state">
              {projects.length === 0
                ? 'There are no published projects yet. Please check back soon.'
                : 'No projects match these filters. Try changing your search or filter selections.'}
            </div>
          )}

          <div className="public-project-grid">
            {visibleProjects.map(renderProjectCard)}
          </div>
        </section>}

        {!selectedProject && locations.length > 0 && (
          <section className="public-section public-locations-section" id="locations">
            <div className="public-section-heading">
              <div><span className="public-eyebrow">Explore nearby</span><h2>Projects by location</h2><p>Choose an area to see the Vijara projects listed there.</p></div>
            </div>
            <div className="public-location-grid">
              {locations.map(location => {
                const count = projects.filter(project => project.location === location).length;
                return (
                  <button className="public-location-card" key={location} type="button" onClick={() => {
                    setSelectedLocation(location);
                    showAllProjects();
                  }}>
                    <MapPin size={19} />
                    <span><strong>{location}</strong><small>{count} {count === 1 ? 'project' : 'projects'}</small></span>
                    <ArrowRight size={16} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {selectedProject && (
          <section className="public-section public-detail-section" id="project-details">
            {(() => {
              const images = (selectedProject.galleryUrls || []).filter(isImageUrl);
              const current = images[Math.min(galleryIndex, Math.max(images.length - 1, 0))];
              const units = selectedProject.floats || [];
              return (
                <>
                  <nav className="public-crumbs" aria-label="Breadcrumb">
                    <button type="button" onClick={() => { clearProjectFilters(); window.history.pushState({}, '', '/l/vijara'); setSelectedProjectId(null); setIsProjectsPage(false); window.scrollTo({ top: 0 }); }}>Home</button><span>/</span>
                    <button type="button" onClick={showAllProjects}>Projects</button><span>/</span>
                    <button type="button" onClick={() => chooseStatus(selectedProject.status)}>{formatProjectStatus(selectedProject.status) || 'All'}</button><span>/</span>
                    <em>{selectedProject.name}</em>
                  </nav>
                  <div className="public-detail-top">
                    <div className="public-detail-gallery">
                      <div className="public-detail-stage">
                        {current ? <img src={current} alt={selectedProject.name} onClick={() => setSelectedMedia({ project: selectedProject, url: current })} /> : <div className="public-project-placeholder"><Building2 size={40} /></div>}
                        {images.length > 1 && <button type="button" className="public-detail-next" aria-label="Next photo" onClick={() => setGalleryIndex(i => (i + 1) % images.length)}><ArrowRight size={18} /></button>}
                        {current && <button type="button" className="public-detail-zoom" aria-label="Enlarge photo" onClick={() => setSelectedMedia({ project: selectedProject, url: current })}><ExternalLink size={16} /></button>}
                        {images.length > 0 && <span className="public-detail-count">{Math.min(galleryIndex, images.length - 1) + 1} / {images.length}</span>}
                      </div>
                      {images.length > 1 && <div className="public-detail-thumbs">{images.map((url, index) => <button type="button" key={url} className={index === galleryIndex ? 'active' : ''} onClick={() => setGalleryIndex(index)}><img src={url} alt="" /></button>)}</div>}
                    </div>
                    <aside className="public-detail-card">
                      <div className="pdc-head">
                        <div className="public-project-details-tags">
                          {formatProjectStatus(selectedProject.status) && <span className={`public-status-badge ${selectedProject.status.toLowerCase()}`}>{formatProjectStatus(selectedProject.status)}</span>}
                          {selectedProject.type && <span className="public-type-badge">{formatProjectType(selectedProject.type)}</span>}
                        <a className="public-share-btn" href={`https://wa.me/?text=${encodeURIComponent(`${selectedProject.name} - ${selectedProject.location}\n${window.location.href}`)}`} target="_blank" rel="noreferrer"><Phone size={13} />Share</a>
                        </div>
                        <h2>{selectedProject.name}</h2>
                        <p className="public-detail-loc"><MapPin size={15} />{selectedProject.location}</p>
                        <div className="public-detail-price"><small>Starting from</small><strong>{selectedProject.startingPrice != null ? formatPrice(selectedProject.startingPrice) : 'Price on request'}</strong></div>
                      </div>
                      <div className="pdc-body">
                      {selectedProject.description && <p className="public-detail-desc">{selectedProject.description}</p>}
                      <dl className="public-detail-facts">
                        <div><dt>Total plots</dt><dd>{units.length || selectedProject.totalFloats || 'On request'}</dd></div>
                        {selectedProject.totalSquareYards != null && <div><dt>Layout area</dt><dd>{formatAcres(selectedProject.totalSquareYards)}</dd></div>}
                        {(selectedProject.approvals || []).length > 0 && <div className="public-detail-approvals"><dt>Approvals</dt><dd>{selectedProject.approvals.map(a => <span key={a} className="public-detail-approval"><CheckCircle2 size={14} />{a}</span>)}</dd></div>}
                      </dl>
                      <button type="button" className="public-gold-button public-detail-cta" onClick={() => setVisitOpen(true)}><CalendarCheck size={16} /> Book Site Visit</button>
                      <button type="button" className="public-green-button public-detail-cta" onClick={() => setBrochureOpen(true)}><BookOpen size={16} /> View 3D Brochure</button>
                      {selectedProject.brochureUrl && <a className="public-outline-gold public-detail-cta" href={selectedProject.brochureUrl} target="_blank" rel="noreferrer" download>Download Brochure</a>}
                      <div className="public-detail-contact">
                        {company.phone && <a href={`tel:${phoneLink}`}><Phone size={15} /> Call</a>}
                        {whatsappLink(company, `Hi, I am interested in ${selectedProject.name}, ${selectedProject.location}. Please share details.`) && <a href={whatsappLink(company, `Hi, I am interested in ${selectedProject.name}, ${selectedProject.location}. Please share details.`)} target="_blank" rel="noreferrer"><Mail size={15} /> WhatsApp</a>}
                      </div>
                      </div>
                    </aside>
                  </div>
                </>
              );
            })()}
            {(() => {
              const project = selectedProject;
              const highlights = project.highlights || [];
              const planRows = (project.layoutPlan || []).map(splitLine).map(([label, value, unit]) => ({ label, value: Number(String(value).replace(/,/g, '')), unit: unit || 'sq.m' })).filter(row => row.label && Number.isFinite(row.value));
              const planTotal = planRows.reduce((sum, row) => sum + row.value, 0);
              const nearbyGroups = (project.nearby || []).map(splitLine).filter(parts => parts[1]).reduce((groups, [group, place, mins]) => {
                const key = group || 'Nearby';
                (groups[key] = groups[key] || []).push({ place, mins });
                return groups;
              }, {});
              const progress = (project.progress || []).map(splitLine).filter(parts => parts[0]).map(([label, state, note]) => ({ label, state: /complete|done/i.test(state || '') ? 'done' : /progress|current|ongoing/i.test(state || '') ? 'current' : 'upcoming', note }));
              const enquiryMessage = `Hi, I am interested in ${project.name}, ${project.location}. Please share the brochure and pricing.`;
              const tabs = [['overview', 'Overview', true], ['highlights', 'Highlights', highlights.length > 0], ['layout-plan', 'Layout Plan', planRows.length > 0], ['location', 'Location', true], ['approvals', 'Approvals', (project.approvals || []).length > 0 || project.hmdaLpNo || project.reraNo], ['brochure', 'Brochure', true]].filter(tab => tab[2]);
              const similar = projects.filter(item => item.id !== project.id).slice(0, 3);
              return (
                <>
                  <div className="public-section-tabs" role="tablist">{tabs.map(([id, label]) => <a key={id} href={`#${id}`} className={activeTab === id ? 'active' : ''}>{label}</a>)}</div>
                  <div className="public-detail-body">
                    <div className="public-detail-main">
                      <section className="public-panel" id="overview">
                        <h2>About {project.name}</h2>
                        <p>{project.description || 'Discover plot details, layout and current availability for this project.'}</p>
                        {progress.length > 0 && <>
                          <h3>Project progress</h3>
                          <ol className="public-progress">{progress.map(step => <li key={step.label} className={step.state}><strong>{step.label}</strong><small>{step.state === 'done' ? 'Completed' : step.state === 'current' ? 'In progress' : 'Upcoming'}{step.note ? ` · ${step.note}` : ''}</small></li>)}</ol>
                        </>}
                      </section>
                      {highlights.length > 0 && <section className="public-panel" id="highlights">
                        <h2>Project highlights</h2>
                        <div className="public-highlight-grid">{highlights.map(item => <div key={item}><CheckCircle2 size={16} />{item}</div>)}</div>
                      </section>}
                      {planRows.length > 0 && <section className="public-panel" id="layout-plan">
                        <h2>Land development layout plan</h2>
                        <div className="public-plan">
                          <div className="public-plan-bars">{planRows.map((row, index) => {
                            const pct = planTotal ? (row.value / planTotal) * 100 : 0;
                            return <div key={row.label}><p><strong>{row.label}</strong><span>{row.value.toLocaleString('en-IN')} {row.unit} · {pct.toFixed(2)}%</span></p><i><b className={index % 2 ? 'gold' : ''} style={{ width: `${pct}%` }} /></i></div>;
                          })}</div>
                          <div className="public-plan-total"><small>Total layout area</small><strong>{planTotal.toLocaleString('en-IN')} {planRows[0].unit}</strong><span>{project.totalSquareYards != null ? `approx. ${formatAcres(project.totalSquareYards)}` : ''}</span><b>{(project.floats || []).length || project.totalFloats} plots</b></div>
                        </div>
                      </section>}
                      <section className="public-panel" id="location">
                        <h2>Everything is right around the corner</h2>
                        <div className="public-map"><iframe title="Project location" loading="lazy" src={project.latitude != null && project.longitude != null ? `https://www.google.com/maps?q=${project.latitude},${project.longitude}&output=embed` : `https://www.google.com/maps?q=${encodeURIComponent(project.location)}&output=embed`} /></div>
                        {Object.keys(nearbyGroups).length > 0 && <div className="public-nearby">{Object.entries(nearbyGroups).map(([group, items]) => <div key={group}><h4>{group}</h4><ul>{items.map(item => <li key={item.place}><span>{item.place}</span>{item.mins && <b>{item.mins} min</b>}</li>)}</ul></div>)}</div>}
                      </section>
                      {tabs.some(tab => tab[0] === 'approvals') && <section className="public-panel" id="approvals">
                        <h2>Approvals &amp; legal</h2>
                        <div className="public-approval-chips">{(project.approvals || []).map(a => <span key={a}><CheckCircle2 size={14} />{approvalLabel(a)}</span>)}</div>
                        <dl className="public-legal">
                          {project.hmdaLpNo && <div><dt>HMDA LP No.</dt><dd>{project.hmdaLpNo}</dd></div>}
                          {project.reraNo && <div><dt>RERA No.</dt><dd>{project.reraNo}</dd></div>}
                        </dl>
                      </section>}
                      <section className="public-panel public-brochure-box" id="brochure">
                        <div><h2>Brochure, layout &amp; price list</h2><p>Flip through the interactive 3D brochure right here, or get the {project.name} details and current pricing on WhatsApp.</p></div>
                        <div className="public-brochure-actions">
                          <button type="button" className="public-green-button" onClick={() => setBrochureOpen(true)}><BookOpen size={16} /> View 3D Brochure</button>
                          {project.brochureUrl && <a className="public-gold-button" href={project.brochureUrl} target="_blank" rel="noreferrer" download>Download Brochure</a>}
                          {whatsappLink(company, enquiryMessage) && <a className="public-outline-dark" href={whatsappLink(company, enquiryMessage)} target="_blank" rel="noreferrer">WhatsApp us</a>}
                        </div>
                      </section>
                    </div>
                    <aside className="public-detail-side">
                      <EnquiryCard project={project} company={company} />
                      <div className="public-detail-contact">
                        {company.phone && <a href={`tel:${phoneLink}`}><Phone size={15} /> Call</a>}
                        {whatsappLink(company, enquiryMessage) && <a href={whatsappLink(company, enquiryMessage)} target="_blank" rel="noreferrer"><Mail size={15} /> WhatsApp</a>}
                      </div>
                    </aside>
                  </div>
                  {similar.length > 0 && <div className="public-similar"><h2>Similar <em>projects</em></h2><div className="public-project-grid">{similar.map(renderProjectCard)}</div></div>}
                </>
              );
            })()}
            <div className="public-inventory-summary">
              <div><small>Total plots</small><strong>{selectedProject.floats?.length || 0}</strong></div>
              <div><small>Available</small><strong>{selectedProject.floats?.filter(float => float.status === 'AVAILABLE').length || 0}</strong></div>
              <div><small>Booked</small><strong>{selectedProject.floats?.filter(float => float.status === 'BOOKED').length || 0}</strong></div>
              <div><small>Project area</small><strong>{selectedProject.totalSquareYards != null ? formatAcres(selectedProject.totalSquareYards) : '—'}</strong></div>
            </div>
            <div className="public-layout-panel">
              <div className="public-layout-heading">
                <div><span className="public-eyebrow">Availability</span><h3>Explore plot layout</h3></div>
                <div className="public-plot-legend"><span><i className="available" />Available</span><span><i className="booked" />Booked</span><span><i className="inactive" />Inactive</span></div>
              </div>
              <PublicPlotLayout project={selectedProject} selectedFloat={selectedFloat} onSelect={setSelectedFloat} />
              <p className="public-layout-disclaimer">Availability is informational and may change. Generated arrangements are conceptual previews, not surveyed land maps.</p>
              {selectedFloat && <div className="public-selected-plot" role="status"><CheckCircle2 size={17} /><span>Plot {selectedFloat.floatNumber}</span><span>{selectedFloat.squareYards} sq. yards</span><strong>{selectedFloat.status}</strong></div>}
            </div>
          </section>
        )}

        {homeView && <section className="public-section public-why-section" id="why-us">
          <div className="public-section-heading"><div><span className="public-eyebrow">Why choose us</span><h2>Built on transparency</h2><p>What you can expect when you buy with {company.name || 'us'}.</p></div></div>
          <div className="public-why-grid">
            {[['01', 'Approved projects', 'Projects are listed with their approvals so you know what you are buying.'],
              ['02', 'Transparent availability', 'See which plots are available or booked straight from the layout.'],
              ['03', 'Guided site visits', 'Visit the land with our team and get every question answered.'],
              ['04', 'Smooth registration', 'We support you through booking, payments and registration.']].map(([n, title, text]) => (
              <article key={n}><b>{n}</b><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </section>}

        {homeView && <section className="public-section public-amenities-section" id="amenities">
          <div className="public-section-heading"><div><span className="public-eyebrow">Infrastructure</span><h2>Amenities in our communities</h2><p>Typical infrastructure provided across our plotted developments.</p></div></div>
          <div className="public-amenity-grid">
            {customAmenities.length > 0 ? customAmenities.map(label => <div key={label}><CheckCircle2 size={22} /><span>{label}</span></div>) : [[Route, 'Wide internal roads'], [Droplets, 'Water supply'], [Zap, 'Electricity & street lights'], [Trees, 'Parks & greenery'], [ShieldCheck, 'Gated security'], [Landmark, 'Clear title'], [FileCheck, 'Registration support'], [Building2, 'Home-loan assistance']].map(([Icon, label]) => (
              <div key={label}><Icon size={22} /><span>{label}</span></div>
            ))}
          </div>
        </section>}

        {homeView && testimonials.length > 0 && <section className="public-section public-testimonials-section" id="testimonials">
          <div className="public-section-heading"><div><span className="public-eyebrow">Testimonials</span><h2>What our customers say</h2></div></div>
          <div className="public-why-grid">
            {testimonials.map((item, index) => <article key={index}><p>“{item.quote}”</p>{item.name && <h3>{item.name}</h3>}</article>)}
          </div>
        </section>}

        {homeView && <section className="public-section public-nri-section" id="nri">
          <div>
            <span className="public-eyebrow">NRI corner</span>
            <h2>Buying from abroad?</h2>
            <p>We make it easy to invest remotely, with virtual site visits and guidance on documentation.</p>
            <ul className="public-about-points">
              <li><Video size={17} />Video site visits</li>
              <li><FileCheck size={17} />Power-of-attorney registration</li>
              <li><Landmark size={17} />Home-loan and NRE/NRO guidance</li>
            </ul>
          </div>
          <a className="public-gold-button" href="#contact"><Globe size={16} />Book a video visit</a>
        </section>}

        <section className="public-section public-gallery-section" id="gallery">
          <div className="public-section-heading">
            <div><span className="public-eyebrow">A closer look</span><h2>Project gallery</h2><p>Photos and videos shared for published projects.</p></div>
          </div>
          {publishedMedia.length === 0 ? (
            <div className="public-gallery-empty"><ImageIcon size={22} /><span>Project photos and videos will appear here when added.</span></div>
          ) : (
            <div className="public-gallery-groups">
              {photos.length > 0 && (
                <section className="public-gallery-group" aria-labelledby="public-photo-heading">
                  <h3 id="public-photo-heading"><ImageIcon size={18} /> Photos and renders <span>({photos.length})</span></h3>
                  <div className="public-gallery-grid">
                    {photos.map(({ project, url }) => (
                      <button className="public-gallery-item" key={`${project.id}-${url}`} type="button" onClick={() => setSelectedMedia({ project, url })} aria-label={`View photo for ${project.name}`}>
                        <img src={url} alt={`${project.name} project`} loading="lazy" />
                        <span><strong>{project.name}</strong><small>View photo</small></span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {videos.length > 0 && (
                <section className="public-gallery-group" id="video-gallery" aria-labelledby="public-video-heading">
                  <h3 id="public-video-heading"><Play size={18} /> Project videos <span>({videos.length})</span></h3>
                  <div className="public-gallery-grid">
                    {videos.map(({ project, url }) => (
                      <button className="public-video-card" key={`${project.id}-${url}`} type="button" onClick={() => setSelectedMedia({ project, url, kind: 'video' })}>
                        <span className="public-video-tile"><Play size={28} /><span>Watch project video</span><ExternalLink size={15} /></span>
                        <span><strong>{project.name}</strong><small>Play video</small></span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>

        <section className="public-section public-team-section" id="team">
          <div className="public-section-heading"><div><span className="public-eyebrow">Core team</span><h2>The people behind {company.name || 'us'}</h2></div></div>
          <div className="public-team-grid">
            {showFounderCard && <article className="public-team-card">
              <span className="public-team-avatar">{String(company.founderName || company.name || 'V').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
              <h3>{company.founderName || company.name || 'Our team'}</h3>
              <small>Chairman &amp; Managing Director</small>
              {company.founderQuote && <p>“{company.founderQuote}”</p>}
            </article>}
            {teamAfterFounder.map(member => (
              <article className="public-team-card" key={member.id}>
                {member.photoUrl
                  ? <img className="public-team-photo" src={`${API_ORIGIN}${member.photoUrl}`} alt={member.name} />
                  : <span className="public-team-avatar">{member.name.split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase()}</span>}
                <h3>{member.name}</h3>
                <small>{member.designation}</small>
                {member.bio && <p>{member.bio}</p>}
              </article>
            ))}
          </div>
        </section>

        <section className="public-section public-downloads-section" id="downloads">
          <div className="public-section-heading"><div><span className="public-eyebrow">Downloads</span><h2>Brochures &amp; documents</h2></div></div>
          {downloads.length === 0 ? <div className="public-gallery-empty"><FileCheck size={22} /><span>Project brochures will appear here when added.</span></div> : (
            <div className="public-downloads-grid">
              {downloads.map(project => (
                <a key={project.id} href={project.brochureUrl} target="_blank" rel="noreferrer" download>
                  <span><FileCheck size={22} /></span>
                  <strong>{project.name}</strong><small>{project.location} · Brochure</small>
                  <em>Download <ArrowRight size={14} /></em>
                </a>
              ))}
            </div>
          )}
        </section>

        {homeView && <section className="public-cta-band">
          <h2>Ready to schedule a site visit?</h2>
          <div>
            <a className="public-gold-button" href="#contact">Book a visit <ArrowRight size={16} /></a>
            {company.phone && <a className="public-outline-button" href={`tel:${phoneLink}`}><Phone size={16} />Call us</a>}
          </div>
        </section>}

        <section className="public-contact-section" id="contact">
          <div className="public-contact-copy">
            <span className="public-eyebrow">Let’s talk</span>
            <h2>Find the right plot<br />for your next step.</h2>
            <p>Contact {company.name || 'our team'} to learn more about published projects and availability.</p>
            {company.address && <span className="public-contact-address"><MapPin size={16} />{company.address}</span>}
          </div>
          <div className="public-contact-actions">
            {company.phone && <a href={`tel:${phoneLink}`}><Phone size={17} />Call {company.phone}</a>}
            {company.email && <a href={`mailto:${company.email}`}><ExternalLink size={17} />Email us</a>}
            {company.whatsapp && <a href={company.whatsapp} target="_blank" rel="noreferrer"><ExternalLink size={17} />WhatsApp</a>}
            {company.website && <a href={company.website} target="_blank" rel="noreferrer"><ExternalLink size={17} />Company website</a>}
            {!company.phone && !company.email && !company.whatsapp && !company.website && <p>Company contact details will be added soon.</p>}
          </div>
        </section>
      </main>
      {visitOpen && <VisitModal project={selectedProject} company={company} onClose={() => setVisitOpen(false)} />}
      {brochureOpen && selectedProject && <BrochureViewer project={selectedProject} company={company} images={(selectedProject.galleryUrls || []).filter(isImageUrl)} onClose={() => setBrochureOpen(false)} onVisit={() => { setBrochureOpen(false); setVisitOpen(true); }} />}

      <footer className="public-footer">
        <div className="public-footer-main">
          <div className="public-footer-grid">
            <div>
              <a className="public-brand" href={to('about')}><span className="public-brand-icon"><Building2 size={26} /></span><span>{company.name || 'Vijara'}<small>Property developments</small></span></a>
              <p className="public-footer-about">{company.description ? String(company.description).slice(0, 170) : 'We build approved gated plot communities with clear titles and immediate registration.'}</p>
              {approvals.length > 0 && <div className="public-footer-badges">{approvals.slice(0, 5).map(approval => <span key={approval}>{approval}</span>)}</div>}
              <div className="public-footer-social">
                {whatsappLink(company, 'Hi') && <a href={whatsappLink(company, 'Hi')} target="_blank" rel="noreferrer" aria-label="WhatsApp"><Phone size={16} /></a>}
                {company.email && <a href={`mailto:${company.email}`} aria-label="Email"><Mail size={16} /></a>}
                {company.website && <a href={company.website} target="_blank" rel="noreferrer" aria-label="Website"><Globe size={16} /></a>}
              </div>
            </div>
            <div>
              <h5>Quick Links</h5>
              <ul className="public-footer-links">
                {[['About Us', 'about-us'], ['Core Team', 'team'], ['NRI Corner', 'nri'], ['Photo Gallery', 'gallery'], ['Downloads', 'downloads'], ['Contact Us', 'contact']].map(([label, id]) => <li key={id}><a href={to(id)}><ChevronRight size={12} />{label}</a></li>)}
                <li><a href="/l/vijara/projects"><ChevronRight size={12} />All Projects</a></li>
              </ul>
            </div>
            <div>
              <h5>Ongoing Projects</h5>
              <ul className="public-footer-links">
                {projects.filter(project => project.status === 'ONGOING').map(project => <li key={project.id}><a href={`/l/vijara/projects/${project.id}`} onClick={event => { event.preventDefault(); showProject(project); }}><ChevronRight size={12} />{project.name}</a></li>)}
                <li><a href="/l/vijara/projects" onClick={event => { event.preventDefault(); chooseStatus('COMPLETED'); }}><ChevronRight size={12} />Completed Projects</a></li>
              </ul>
            </div>
            <div>
              <h5>Contact Us</h5>
              <ul className="public-footer-contact">
                {company.address && <li><MapPin size={15} /><span>{company.address}</span></li>}
                {company.phone && <li><Phone size={15} /><a href={`tel:${phoneLink}`}>{company.phone}</a></li>}
                {company.email && <li><Mail size={15} /><a href={`mailto:${company.email}`}>{company.email}</a></li>}
                {!company.address && !company.phone && !company.email && <li><span>Contact details will be added soon.</span></li>}
              </ul>
            </div>
          </div>
        </div>
        <div className="public-footer-bottom"><div>
          <span>© {new Date().getFullYear()} {company.name || 'Vijara'}. All rights reserved.</span>
          <span>Project information is for general guidance. Availability and prices are subject to confirmation.</span>
        </div></div>
      </footer>

      {selectedMedia && (
        <div className="public-lightbox" role="presentation" onClick={() => setSelectedMedia(null)}>
          <div className="public-lightbox-content" role="dialog" aria-modal="true" aria-label={`${selectedMedia.project.name} ${selectedMedia.kind === 'video' ? 'video' : 'photo'}`} onClick={event => event.stopPropagation()}>
            <button type="button" className="public-lightbox-close" onClick={() => setSelectedMedia(null)} aria-label={`Close ${selectedMedia.kind === 'video' ? 'video' : 'photo'}`}><X size={20} /></button>
            {selectedMedia.kind === 'video'
              ? isDirectVideoFile(selectedMedia.url)
              ? <video className="public-lightbox-video" src={selectedMedia.url} controls playsInline />
                : <iframe className="public-lightbox-video" src={videoEmbedUrl(selectedMedia.url) || selectedMedia.url} title={`${selectedMedia.project.name} project video`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
              : <img src={selectedMedia.url} alt={`${selectedMedia.project.name} project`} />}
            <p>{selectedMedia.project.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PublicPlotLayout({ project, selectedFloat, onSelect }) {
  const floats = project.floats || [];
  const hasSavedLayout = Array.isArray(project.layout?.boundary) &&
    project.layout.boundary.length >= 3 &&
    floats.some(float => Array.isArray(float.polygon) && float.polygon.length >= 3);

  if (hasSavedLayout) {
    return (
      <svg className="public-saved-layout" viewBox="0 0 1000 1000" role="img" aria-label={`Saved plot layout for ${project.name}`}>
        {project.layout?.image?.url && <image href={layoutImageUrl(project.layout.image)} x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid meet" opacity={Number(project.layout.image.opacity ?? 55) / 100} />}
        <polygon className="public-map-boundary" points={project.layout.boundary.map(point => `${point.x},${point.y}`).join(' ')} />
        {(project.layout.roads || []).map((road, index) => (
          <polygon key={road.id || `road-${index}`} className="public-map-road" points={(road.points || []).map(point => `${point.x},${point.y}`).join(' ')} />
        ))}
        {floats.map(float => {
          if (!Array.isArray(float.polygon) || float.polygon.length < 3) return null;
          const center = float.polygon.reduce((result, point) => ({ x: result.x + Number(point.x || 0) / float.polygon.length, y: result.y + Number(point.y || 0) / float.polygon.length }), { x: 0, y: 0 });
          return (
            <g
              key={float.floatNumber}
              className="public-map-plot"
              onClick={() => onSelect(float)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(float);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`Plot ${float.floatNumber}, ${float.status}`}
            >
              <polygon className={`public-map-plot-shape ${String(float.status).toLowerCase()} ${selectedFloat?.floatNumber === float.floatNumber ? 'selected' : ''}`} points={float.polygon.map(point => `${point.x},${point.y}`).join(' ')} />
              <text x={center.x} y={center.y} textAnchor="middle" dominantBaseline="middle">{float.floatNumber}</text>
            </g>
          );
        })}
      </svg>
    );
  }

  return (
    <div className="public-plot-grid">
      {floats.map(float => (
        <button
          className={`public-plot-tile ${String(float.status).toLowerCase()} ${selectedFloat?.floatNumber === float.floatNumber ? 'selected' : ''}`}
          key={float.floatNumber}
          type="button"
          onClick={() => onSelect(float)}
        >
          <strong>{float.floatNumber}</strong>
          <span>{float.squareYards} sq. yds</span>
          <small>{float.status}</small>
        </button>
      ))}
    </div>
  );
}
