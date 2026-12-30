import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  LayoutDashboard,
  Map,
  ReceiptText,
  Search,
  Users,
  CalendarCheck,
  FileText,
  Plus,
  ChevronDown,
  LogOut,
  History,
  Inbox
} from 'lucide-react';
import { request } from './services/api';
import Loader from './components/Loader';
import PublicSite from './pages/PublicSite/PublicSite';
const Dashboard = lazy(() => import('./components/Dashboard'));
const Project = lazy(() => import('./pages/Project/Project'));
const Booking = lazy(() => import('./pages/Booking/Booking'));
const Receipt = lazy(() => import('./pages/Receipt/Receipt'));
const Registration = lazy(() => import('./pages/Registration/Registration'));
const Customer = lazy(() => import('./pages/Customer/Customer'));
const PlotLayout = lazy(() => import('./pages/PlotLayout/PlotLayout'));
const Reports = lazy(() => import('./pages/Reports/Reports'));
const Audit = lazy(() => import('./pages/Audit/Audit'));
const Enquiries = lazy(() => import('./pages/Enquiries/Enquiries'));
const CustomerPortal = lazy(() => import('./pages/CustomerPortal/CustomerPortal'));
import './style.css';
import './redesign.css';

export default function App() {
  const publicProjectMatch = window.location.pathname.match(/^\/l\/vijara\/projects\/(\d+)\/?$/);
  const publicProjectsPage = /^\/l\/vijara\/projects\/?$/.test(window.location.pathname);
  if (/^\/l\/vijara\/?$/.test(window.location.pathname) || publicProjectsPage || publicProjectMatch) {
    return <PublicSite projectId={publicProjectMatch?.[1] || null} projectsPage={publicProjectsPage} />;
  }
  return <OperationsApp />;
}

function OperationsApp() {
  const [tab, setTab] = useState('Dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [auth, setAuth] = useState(null);
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [newEnquiries, setNewEnquiries] = useState(0);

  const refresh = () => request('/dashboard').then(setDashboard).catch(e => console.error(e));
  useEffect(() => {
    const username = sessionStorage.getItem('estate_username');
    const password = sessionStorage.getItem('estate_password');
    if (username && password) {
      request('/auth/me').then(setAuth).catch(() => {
        sessionStorage.removeItem('estate_username');
        sessionStorage.removeItem('estate_password');
      });
    }
  }, []);

  useEffect(() => {
    if (auth?.authenticated) refresh();
  }, [auth]);

  const staffSignedIn = Boolean(auth?.authenticated) && !auth.roles?.includes('ROLE_CUSTOMER');
  const loadEnquiryCount = () => request('/enquiries/new-count', { silent: true }).then(result => setNewEnquiries(result.count)).catch(() => {});
  useEffect(() => {
    if (!staffSignedIn) return undefined;
    loadEnquiryCount();
    const timer = setInterval(loadEnquiryCount, 30000);
    return () => clearInterval(timer);
  }, [staffSignedIn]);

  async function login(event) {
    event.preventDefault();
    setLoginError('');
    sessionStorage.setItem('estate_username', loginName.trim());
    sessionStorage.setItem('estate_password', loginPassword);
    try {
      const result = await request('/auth/me');
      setAuth(result);
    } catch {
      sessionStorage.removeItem('estate_username');
      sessionStorage.removeItem('estate_password');
      setLoginError('Invalid username or password.');
    }
  }

  function logout() {
    sessionStorage.removeItem('estate_username');
    sessionStorage.removeItem('estate_password');
    setAuth(null);
  }

  const tabs = auth?.roles?.includes('ROLE_CUSTOMER') ? [
    { name: 'My Account', icon: Users }
  ] : [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Enquiries', icon: Inbox, badge: newEnquiries },
    { name: 'Project', icon: Building2 },
    { name: 'Customer', icon: Users },
    { name: 'Booking', icon: CalendarCheck },
    { name: 'Receipt', icon: ReceiptText },
    { name: 'Registration', icon: FileText },
    { name: 'Plot Layout', icon: Map },
    { name: 'Reports', icon: FileText },
    ...(auth?.roles?.includes('ROLE_ADMIN') ? [{ name: 'Audit', icon: History }] : [])
  ];

  if (!auth?.authenticated) {
    return (
      <main className="login-shell">
        <Loader />
        <form className="login-card" onSubmit={login}>
          <div className="login-brand"><span><Building2 size={22}/></span><div><b>EstateFlow</b><small>Property operations</small></div></div>
          <h1>Sign in</h1>
          <p>Use your EstateFlow administrator or staff account.</p>
          <label>Username<input required autoFocus value={loginName} onChange={event => setLoginName(event.target.value)} /></label>
          <label>Password<input required type="password" value={loginPassword} onChange={event => setLoginPassword(event.target.value)} /></label>
          {loginError && <div className="login-error">{loginError}</div>}
          <button type="submit" className="primary">Sign in</button>
        </form>
      </main>
    );
  }

  return (
    <div className="app">
      <Loader />
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => setTab('Dashboard')}>
          <span className="brand-icon"><Building2 size={21} strokeWidth={2.2} /></span>
          <span><b>EstateFlow</b><small>Property operations</small></span>
        </button>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <span className="nav-label">Workspace</span>
          {tabs.map(({ name, icon: Icon, badge }) => (
            <button
              key={name}
              className={tab === name ? 'nav active' : 'nav'}
              onClick={() => setTab(name)}
              type="button"
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{name}{badge > 0 ? ` (${badge})` : ''}</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <div className="side-user">
            <div className="avatar">{String(auth?.username || 'U').slice(0, 2).toUpperCase()}</div>
            <div><b>{auth?.username}</b><small>{auth?.roles?.includes('ROLE_ADMIN') ? 'Administrator' : 'Staff'}</small></div>
            <button type="button" className="side-logout" onClick={logout} title="Sign out"><LogOut size={15}/></button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="page-title">
            <small>REAL ESTATE / {tab.toUpperCase()}</small>
            <h1>{tab}</h1>
          </div>

          <div className="topbar-actions">
            <label className="global-search">
              <Search size={17} />
              <input aria-label="Search" placeholder="Search customer or PB" />
            </label>
            <button className="icon-button" type="button" aria-label="Notifications">
              <Bell size={18} />
            </button>
            <button className="primary topbar-primary" type="button" onClick={() => setTab('Booking')}>
              <Plus size={17} />
              New booking
              <ChevronDown size={15} />
            </button>
          </div>
        </header>

        <Suspense fallback={<div className="page-loading">Loading workspace...</div>}>
          {auth?.roles?.includes('ROLE_CUSTOMER') && <CustomerPortal />}
          {!auth?.roles?.includes('ROLE_CUSTOMER') && tab === 'Dashboard' && <Dashboard data={dashboard} canEditCompanyName={auth?.roles?.includes('ROLE_ADMIN')} />}
          {!auth?.roles?.includes('ROLE_CUSTOMER') && tab === 'Project' && <Project refresh={refresh} />}
          {tab === 'Enquiries' && <Enquiries onChange={loadEnquiryCount} />}
          {tab === 'Customer' && <Customer />}
          {tab === 'Booking' && <Booking refresh={refresh} />}
          {tab === 'Receipt' && <Receipt refresh={refresh} />}
          {tab === 'Registration' && <Registration />}
          {tab === 'Plot Layout' && <PlotLayout />}
          {tab === 'Reports' && <Reports />}
          {tab === 'Audit' && <Audit />}
        </Suspense>
      </main>
    </div>
  );
}
