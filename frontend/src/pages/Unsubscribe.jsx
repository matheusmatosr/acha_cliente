import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { CheckCircle2, MailX } from 'lucide-react';

export default function Unsubscribe() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/public/unsubscribe/${token}`).then(setInfo).catch((e) => setError(e.message)); }, [token]);

  const confirm = async () => {
    setBusy(true);
    try { await api(`/public/unsubscribe/${token}`, { method: 'POST' }); setInfo({ ...info, done: true }); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="simple-page">
      <div className="card">
        {error ? <><h2>Link inválido</h2><p className="muted">{error}</p></> : !info ? <span className="spinner" /> : info.done ? (
          <><div className="big-ico" style={{ color: 'var(--ok)' }}><CheckCircle2 size={44} strokeWidth={1.6} /></div><h2>Pronto, você saiu da lista.</h2><p className="muted">O endereço {info.email} não vai mais receber e-mails deste remetente.</p></>
        ) : (
          <><div className="big-ico" style={{ color: 'var(--brand)' }}><MailX size={44} strokeWidth={1.6} /></div><h2>Sair da lista de e-mails?</h2><p className="muted">O endereço {info.email} deixará de receber mensagens deste remetente.</p>
            <button className="btn btn-primary btn-lg" onClick={confirm} disabled={busy}>{busy && <span className="spinner" />}Confirmar descadastro</button></>
        )}
      </div>
    </div>
  );
}
