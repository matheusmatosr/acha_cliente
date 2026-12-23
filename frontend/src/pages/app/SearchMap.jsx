import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Circle, CircleMarker, Popup, useMap, useMapEvents } from 'react-leaflet';
import LeadDrawer from '../../components/LeadDrawer';
import { StatusBadge } from '../../components/StatusPills';
import { api, download } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { km } from '../../lib/format';
import { MapPinned } from 'lucide-react';

const DEFAULT_CENTER = [-15.7939, -47.8828];

function ClickToMove({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

// Enquadra o círculo do raio quando o centro ou o raio mudam.
function FitRadius({ center, radiusKm }) {
  const map = useMap();
  useEffect(() => {
    if (!center) return;
    const d = radiusKm / 111;
    map.fitBounds([[center[0] - d, center[1] - d * 1.1], [center[0] + d, center[1] + d * 1.1]], { padding: [20, 20] });
  }, [center, radiusKm, map]);
  return null;
}

function FlyTo({ point }) {
  const map = useMap();
  useEffect(() => { if (point) map.flyTo(point, Math.max(map.getZoom(), 15), { duration: 0.5 }); }, [point, map]);
  return null;
}

const FILTERS = [
  ['noWebsite', 'Sem site'],
  ['hasEmail', 'Com e-mail'],
  ['hasPhone', 'Com telefone'],
  ['lowRating', 'Nota abaixo de 4,2'],
  ['novos', 'Só novos no funil'],
];

export default function SearchMap() {
  const { account, setUsage } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [meta, setMeta] = useState({ niches: [], sources: {}, usage: null });
  const [sort, setSort] = useState('distance');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [center, setCenter] = useState(null);
  const [label, setLabel] = useState('');
  const [radiusKm, setRadiusKm] = useState(3);
  const [niche, setNiche] = useState('barbearia');
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState(null);
  const [busy, setBusy] = useState(false);
  const [enriching, setEnriching] = useState(null);
  const [filters, setFilters] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [openLead, setOpenLead] = useState(null);
  const [focus, setFocus] = useState(null);
  const debounce = useRef();

  useEffect(() => { api('/search/niches').then(setMeta).catch(() => {}); }, []);

  // Reabrir uma busca salva: /app/buscar?busca=ID
  useEffect(() => {
    const id = params.get('busca');
    if (!id) return;
    api('/search/searches').then((list) => {
      const s = list.find((x) => String(x.id) === id);
      if (!s) return;
      setSearch(s);
      setCenter([s.lat, s.lng]);
      setRadiusKm(s.radiusKm);
      setLabel(s.label || '');
      setQuery(s.label || '');
      if (s.term) setTerm(s.term); else setNiche(s.niche);
      api(`/leads?searchId=${s.id}&pageSize=500&sort=distance`).then((r) => setResults(r.rows));
    });
  }, [params]);

  // Começa na localização do navegador, se permitido.
  useEffect(() => {
    if (center || params.get('busca') || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => pick(p.coords.latitude, p.coords.longitude), () => {}, { timeout: 5000 });
  }, []); // eslint-disable-line

  const onQuery = (v) => {
    setQuery(v);
    clearTimeout(debounce.current);
    if (v.trim().length < 3) return setSuggestions([]);
    debounce.current = setTimeout(() => api(`/search/geocode?q=${encodeURIComponent(v)}`).then(setSuggestions).catch(() => setSuggestions([])), 450);
  };

  const pick = (lat, lng, text) => {
    setCenter([lat, lng]);
    setSuggestions([]);
    if (text) { setLabel(text); setQuery(text.split(',').slice(0, 3).join(',')); } else {
      api(`/search/reverse?lat=${lat}&lng=${lng}`).then((r) => { setLabel(r.label); setQuery(r.label); }).catch(() => {});
    }
  };

  const run = async () => {
    if (!center) return toast('Escolha um local: digite um endereço ou clique no mapa.', 'error');
    setBusy(true);
    setSelected(new Set());
    try {
      const r = await api('/search/search', { method: 'POST', body: { lat: center[0], lng: center[1], radiusKm, niche, term: term.trim() || undefined, label } });
      setResults(r.leads);
      setSearch(r.search);
      setUsage(r.usage);
      toast(r.leads.length ? `${r.leads.length} empresas encontradas, ${r.newCount} novas no seu funil.` : 'Nenhuma empresa nesse raio. Aumente o raio ou troque o segmento.');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const visible = useMemo(() => results.filter((l) => (
    (!filters.noWebsite || !l.hasWebsite) && (!filters.hasEmail || l.email) && (!filters.hasPhone || l.phone)
    && (!filters.lowRating || (l.rating && l.rating < 4.2)) && (!filters.novos || l.status === 'novo')
  )).sort((a, b) => (sort === 'score' ? (b.score || 0) - (a.score || 0) : (a.distanceKm ?? 0) - (b.distanceKm ?? 0))), [results, filters, sort]);

  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allSelected = visible.length > 0 && visible.every((l) => selected.has(l.id));

  // Busca e-mails nos sites em lotes de 6.
  const enrich = async () => {
    const ids = visible.filter((l) => selected.has(l.id) && !l.email && l.website && l.hasWebsite).map((l) => l.id);
    if (!ids.length) return toast('Nenhum selecionado com site próprio e sem e-mail.', 'error');
    let found = 0;
    setEnriching({ done: 0, total: ids.length });
    for (let i = 0; i < ids.length; i += 6) {
      try {
        const r = await api('/leads/enrich', { method: 'POST', body: { ids: ids.slice(i, i + 6) } });
        found += r.filter((x) => x.found).length;
        setResults((list) => list.map((l) => { const m = r.find((x) => x.id === l.id); return m?.email ? { ...l, email: m.email, emailStatus: m.emailStatus } : l; }));
      } catch (e) { toast(e.message, 'error'); break; }
      setEnriching({ done: Math.min(i + 6, ids.length), total: ids.length });
    }
    setEnriching(null);
    toast(`${found} e-mail(s) encontrado(s) em ${ids.length} site(s).`);
  };

  const saveSearch = async () => {
    if (!search) return;
    const name = prompt('Nome para esta busca:', `${search.nicheLabel} · ${km(search.radiusKm)} · ${(label || '').split(',')[0]}`);
    if (!name) return;
    try { setSearch(await api(`/search/searches/${search.id}`, { method: 'PATCH', body: { name, saved: true } })); toast('Busca salva. Você pode agendá-la em Buscas salvas.'); } catch (e) { toast(e.message, 'error'); }
  };

  const toCampaign = () => navigate(`/app/campanhas/nova?ids=${[...selected].join(',')}`);

  const updateLead = (u) => setResults((list) => list.map((l) => (l.id === u.id ? { ...l, ...u } : l)));

  return (
    <>
      <div className="page-head">
        <div><h1>Nova busca</h1><p>Marque o centro, ajuste o raio e escolha o segmento. Até {account?.limits?.maxPerSearch} empresas por busca no seu plano.</p></div>
        <span className="usage-pill">{account?.searchesUsed || 0} de {account?.limits?.searchesPerMonth} buscas este mês</span>
      </div>
      <div className="radar">
        <div className="radar-panel">
          <div className="radar-form">
            <div className="field suggest">
              <span>Local</span>
              <input className="input" placeholder="Endereço, bairro ou cidade" value={query} onChange={(e) => onQuery(e.target.value)} />
              {suggestions.length > 0 && (
                <div className="suggest-list">{suggestions.map((s, i) => <button key={`${i}-${s.lat}${s.lng}`} onClick={() => pick(s.lat, s.lng, s.label)}>{s.label}</button>)}</div>
              )}
            </div>
            <div className="field">
              <span className="row" style={{ justifyContent: 'space-between' }}>Raio <b style={{ color: 'var(--brand-dark)' }}>{km(radiusKm)}</b></span>
              <input type="range" className="range" min="0.5" max="50" step="0.5" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
            </div>
            <div className="grid-2" style={{ gap: 8 }}>
              <label className="field" style={{ marginBottom: 8 }}><span>Segmento</span>
                <select className="select" value={niche} disabled={!!term.trim()} onChange={(e) => setNiche(e.target.value)}>
                  {meta.niches.map((n) => <option key={n.key} value={n.key}>{n.label}</option>)}
                </select></label>
              <label className="field" style={{ marginBottom: 8 }}><span>ou termo livre</span><input className="input" placeholder="ex.: loja de bicicleta" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
            </div>
            <button className="btn btn-primary btn-block" onClick={run} disabled={busy}>{busy ? <><span className="spinner" />Buscando empresas...</> : 'Buscar empresas'}</button>
          </div>

          {results.length > 0 && (
            <div className="filters-bar">
              {FILTERS.map(([k, l]) => <button key={k} className={`chip ${filters[k] ? 'on' : ''}`} onClick={() => setFilters({ ...filters, [k]: !filters[k] })}>{l}</button>)}
              <select className="select" style={{ width: 'auto', marginLeft: 'auto', padding: '4px 8px', fontSize: 12 }} value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="distance">Mais perto primeiro</option><option value="score">Maior prioridade primeiro</option>
              </select>
            </div>
          )}

          <div className="radar-results">
            {!results.length && !busy && (
              <div className="empty"><div className="empty-icon"><MapPinned size={40} strokeWidth={1.6} /></div><h3>Comece pelo local</h3><p className="small">Digite um endereço ou clique no mapa para marcar o centro da busca.</p></div>
            )}
            {results.length > 0 && (
              <div className="result" style={{ background: '#fafbfc', cursor: 'default' }}>
                <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(visible.map((l) => l.id)))} />
                <div className="info small"><b>{visible.length}</b> de {results.length} empresas
                  {search && !search.saved && <> · <a href="#salvar" onClick={(e) => { e.preventDefault(); saveSearch(); }}>salvar busca</a></>}</div>
              </div>
            )}
            <div className="result-list">
            {visible.map((l) => (
              <div key={l.id} className={`result ${focus?.id === l.id ? 'on' : ''}`} onClick={() => setFocus(l)}>
                <input type="checkbox" checked={selected.has(l.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(l.id)} />
                <div className="info">
                  <div className="name">{l.name}</div>
                  <div className="meta">{[km(l.distanceKm), l.rating ? `★ ${String(l.rating).replace('.', ',')}` : null, l.phone].filter(Boolean).join(' · ')}</div>
                  <div className="reason">{l.reason}</div>
                  <div className="tags">
                    <span className="badge badge-brand" title="Prioridade calculada pelo que você vende">{l.score || 0}</span>
                    {!l.hasWebsite && <span className="badge badge-warn">Sem site</span>}
                    {l.email && <span className={`badge ${l.emailStatus === 'sem_mx' ? 'badge-err' : 'badge-ok'}`}>{l.emailStatus === 'sem_mx' ? 'E-mail inválido' : 'E-mail'}</span>}
                    <StatusBadge status={l.status} />
                    <button className="btn btn-ghost btn-sm" style={{ padding: '2px 8px', marginLeft: 'auto' }} onClick={(e) => { e.stopPropagation(); setOpenLead(l.id); }}>Abrir →</button>
                  </div>
                </div>
              </div>
            ))}
            </div>
            {selected.size > 0 && (
              <div className="selection-bar">
                <b>{selected.size} selecionado(s)</b>
                <span className="spacer" />
                <button className="btn btn-light" onClick={enrich} disabled={!!enriching}>{enriching ? `Buscando ${enriching.done}/${enriching.total}...` : 'Procurar e-mails'}</button>
                <button className="btn btn-light" onClick={toCampaign}>Criar campanha</button>
                <button className="btn btn-light" onClick={() => download(`/leads/export?ids=${[...selected].join(',')}`, 'leads.csv')}>Baixar CSV</button>
              </div>
            )}
          </div>
        </div>

        <div className="radar-map">
          {!center && <div className="map-hint">Clique no mapa para marcar o centro da busca</div>}
          <MapContainer center={DEFAULT_CENTER} zoom={4} scrollWheelZoom>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <ClickToMove onPick={(lat, lng) => pick(lat, lng)} />
            {center && (
              <>
                <FitRadius center={center} radiusKm={radiusKm} />
                <Circle center={center} radius={radiusKm * 1000} pathOptions={{ color: '#ff5a1f', fillColor: '#ff5a1f', fillOpacity: 0.08, weight: 2, dashArray: '6 6' }} />
                <CircleMarker center={center} radius={7} pathOptions={{ color: '#fff', fillColor: '#ffb800', fillOpacity: 1, weight: 3 }} />
              </>
            )}
            {focus && <FlyTo point={[focus.lat, focus.lng]} />}
            {visible.filter((l) => l.lat != null).map((l) => (
              <CircleMarker key={l.id} center={[l.lat, l.lng]} radius={focus?.id === l.id ? 10 : 7}
                pathOptions={{ color: '#fff', weight: 2, fillOpacity: 1, fillColor: l.hasWebsite ? '#64748b' : '#ff5a1f' }}
                eventHandlers={{ click: () => setFocus(l) }}>
                <Popup>
                  <b>{l.name}</b><br />{km(l.distanceKm)}{l.phone ? ` · ${l.phone}` : ''}<br />
                  <span style={{ color: '#64748b' }}>{l.hasWebsite ? 'Tem site' : 'Sem site próprio'}</span><br />
                  <a href="#abrir" onClick={(e) => { e.preventDefault(); setOpenLead(l.id); }}>Abrir ficha</a>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </div>
      {openLead && <LeadDrawer leadId={openLead} onClose={() => setOpenLead(null)} onChange={updateLead} onDelete={(id) => setResults((l) => l.filter((x) => x.id !== id))} />}
    </>
  );
}
