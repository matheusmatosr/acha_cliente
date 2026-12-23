import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { LayoutDashboard, Radar, History, KanbanSquare, Mail, MessageCircle, FileText, Users, Gem, Settings, Wrench, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

const NAV = [
  { to: '/app', icon: LayoutDashboard, label: 'Início', end: true },
  { group: 'Encontrar' },
  { to: '/app/buscar', icon: Radar, label: 'Nova busca' },
  { to: '/app/buscas', icon: History, label: 'Buscas salvas' },
  { to: '/app/funil', icon: KanbanSquare, label: 'Funil' },
  { group: 'Contatar' },
  { to: '/app/campanhas', icon: Mail, label: 'Campanhas de e-mail' },
  { to: '/app/whatsapp', icon: MessageCircle, label: 'Fila do WhatsApp' },
  { to: '/app/modelos', icon: FileText, label: 'Modelos' },
  { group: 'Conta' },
  { to: '/app/equipe', icon: Users, label: 'Equipe' },
  { to: '/app/plano', icon: Gem, label: 'Meu plano' },
  { to: '/app/config', icon: Settings, label: 'Configurações' },
];

export default function AppLayout() {
  const { user, account, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('acha_menu') === 'min');
  const toggleMenu = () => setCollapsed((c) => { localStorage.setItem('acha_menu', c ? 'full' : 'min'); return !c; });
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location.pathname]);
  const [pending, setPending] = useState(0);
  // Admin: atualiza o contador de cadastros pendentes a cada troca de página.
  useEffect(() => { if (user?.isAdmin) api('/admin/pending').then((r) => setPending(r.count)).catch(() => {}); }, [location.pathname, user?.isAdmin]);

  const limit = account?.limits?.searchesPerMonth || 1;
  const used = account?.searchesUsed || 0;
  const pct = Math.min(100, (used / limit) * 100);

  return (
    <div className={`app ${collapsed ? 'menu-min' : ''}`}>
      {open && <div className="side-backdrop" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand"><Logo to="/app" /><button className="icon-btn menu-pin" onClick={toggleMenu} title={collapsed ? 'Abrir menu' : 'Recolher menu'} aria-label={collapsed ? 'Abrir menu' : 'Recolher menu'}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button></div>
        <nav className="side-nav">
          {NAV.map((n) => (n.group
            ? <div key={n.group} className="group">{n.group}</div>
            : <NavLink key={n.to} to={n.to} end={n.end} title={collapsed ? n.label : undefined}><span className="i"><n.icon size={18} /></span><span className="lbl">{n.label}</span></NavLink>))}
          {user?.isAdmin && <NavLink to="/app/admin" title={collapsed ? 'Administração' : undefined}><span className="i"><Wrench size={18} /></span><span className="lbl">Administração</span>{pending > 0 && <span className="nav-count">{pending}</span>}</NavLink>}
        </nav>
        <div className="side-foot">
          <NavLink to="/app/plano" className="usage-mini" title={`Buscas do mês: ${used} de ${limit}`}>{used}/{limit}</NavLink>
          <div className="usage-box">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="small muted">Buscas do mês</span>
              <span className="badge badge-brand">{account?.planName}</span>
            </div>
            <div className="n">{used}<small> de {limit}</small></div>
            <div className="usage-bar"><i style={{ width: `${pct}%` }} /></div>
            <NavLink to="/app/plano" className="tiny">Ver planos</NavLink>
          </div>
          <div className="user-chip">
            <div className="avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div className="who"><b>{user?.name}</b><span>{user?.role === 'owner' ? 'Dono da conta' : 'Equipe'}</span></div>
            <button className="icon-btn" title="Sair" onClick={() => { logout(); navigate('/'); }}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={20} /></button>
          <Logo to="/app" />
          <span className="usage-pill">{used}/{limit} buscas</span>
        </div>
        <main className="content"><Suspense fallback={<div className="page-loading"><span className="spinner" /></div>}><Outlet /></Suspense></main>
      </div>
      <nav className="mobile-nav">
        <NavLink to="/app" end><span className="i"><LayoutDashboard size={20} /></span>Início</NavLink>
        <NavLink to="/app/buscar"><span className="i"><Radar size={20} /></span>Buscar</NavLink>
        <NavLink to="/app/funil"><span className="i"><KanbanSquare size={20} /></span>Funil</NavLink>
        <NavLink to="/app/campanhas"><span className="i"><Mail size={20} /></span>E-mails</NavLink>
        <NavLink to="/app/whatsapp"><span className="i"><MessageCircle size={20} /></span>WhatsApp</NavLink>
      </nav>
    </div>
  );
}
