import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import Landing from './pages/Landing';
import Plans from './pages/Plans';
import Login from './pages/Login';
import Register from './pages/Register';
import Legal from './pages/Legal';
import RemoveBusiness from './pages/RemoveBusiness';
import Unsubscribe from './pages/Unsubscribe';
import NotFound from './pages/NotFound';
const AppLayout = lazy(() => import('./components/AppLayout'));
const Dashboard = lazy(() => import('./pages/app/Dashboard'));
const SearchMap = lazy(() => import('./pages/app/SearchMap'));
const Searches = lazy(() => import('./pages/app/Searches'));
const Leads = lazy(() => import('./pages/app/Leads'));
const WhatsappQueue = lazy(() => import('./pages/app/WhatsappQueue'));
const Campaigns = lazy(() => import('./pages/app/Campaigns'));
const CampaignNew = lazy(() => import('./pages/app/CampaignNew'));
const CampaignDetail = lazy(() => import('./pages/app/CampaignDetail'));
const Templates = lazy(() => import('./pages/app/Templates'));
const Team = lazy(() => import('./pages/app/Team'));
const MyPlan = lazy(() => import('./pages/app/MyPlan'));
const Settings = lazy(() => import('./pages/app/Settings'));
const Admin = lazy(() => import('./pages/app/Admin'));

const Loading = () => <div className="page-loading"><span className="spinner" /></div>;

function Private({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loading"><span className="spinner" /></div>;
  return user ? children : <Navigate to="/entrar" replace />;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/app" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/planos" element={<Plans />} />
      <Route path="/entrar" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/criar-conta" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/termos" element={<Legal kind="termos" />} />
      <Route path="/privacidade" element={<Legal kind="privacidade" />} />
      <Route path="/remover-meu-negocio" element={<RemoveBusiness />} />
      <Route path="/descadastrar/:token" element={<Unsubscribe />} />
      <Route path="/app" element={<Private><Suspense fallback={<Loading />}><AppLayout /></Suspense></Private>}>
        <Route index element={<Dashboard />} />
        <Route path="buscar" element={<SearchMap />} />
        <Route path="buscas" element={<Searches />} />
        <Route path="funil" element={<Leads />} />
        <Route path="whatsapp" element={<WhatsappQueue />} />
        <Route path="campanhas" element={<Campaigns />} />
        <Route path="campanhas/nova" element={<CampaignNew />} />
        <Route path="campanhas/:id" element={<CampaignDetail />} />
        <Route path="modelos" element={<Templates />} />
        <Route path="equipe" element={<Team />} />
        <Route path="plano" element={<MyPlan />} />
        <Route path="config" element={<Settings />} />
        <Route path="admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
