import { useState } from 'react';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';
import { api } from '../lib/api';

export default function RemoveBusiness() {
  const [form, setForm] = useState({ name: '', phone: '', email: '', website: '', city: '', message: '' });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api('/public/optout', { method: 'POST', body: form }); setDone(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <>
      <PublicHeader />
      <div className="legal">
        <h1>Remover meu negócio</h1>
        <p>Se você é responsável por uma empresa e não quer que ela apareça nas buscas do Acha Cliente, preencha abaixo. Removemos o negócio da base de todas as contas e bloqueamos buscas futuras.</p>
        {done ? <div className="alert alert-ok">Pedido recebido. Seu negócio foi removido e não aparecerá em novas buscas.</div> : (
          <form className="card" onSubmit={submit}>
            {error && <div className="alert alert-err">{error}</div>}
            <label className="field"><span>Nome do negócio *</span><input className="input" required value={form.name} onChange={set('name')} /></label>
            <div className="grid-2">
              <label className="field"><span>Telefone</span><input className="input" value={form.phone} onChange={set('phone')} /></label>
              <label className="field"><span>E-mail</span><input className="input" type="email" value={form.email} onChange={set('email')} /></label>
              <label className="field"><span>Site</span><input className="input" value={form.website} onChange={set('website')} /></label>
              <label className="field"><span>Cidade</span><input className="input" value={form.city} onChange={set('city')} /></label>
            </div>
            <label className="field"><span>Observação</span><textarea className="textarea" value={form.message} onChange={set('message')} /></label>
            <p className="small muted">Informe pelo menos telefone, e-mail ou site para identificarmos o negócio.</p>
            <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" />}Pedir remoção</button>
          </form>
        )}
      </div>
      <PublicFooter />
    </>
  );
}
