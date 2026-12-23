import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthSide from './AuthSide';
import GoogleButton, { googleEnabled } from '../components/GoogleButton';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import Logo from '../components/Logo';
import { Clock } from 'lucide-react';

export default function Register() {
  const { applySession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState('');

  // Conta nova fica pendente; com sessão (admin/antigas) entra direto.
  const done = (r) => { if (r.pending) setPending(r.message); else { applySession(r); navigate('/app'); } };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      done(await api('/auth/register', { method: 'POST', body: form }));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const onGoogle = useCallback(async (credential) => {
    try {
      done(await api('/auth/google', { method: 'POST', body: { credential } }));
    } catch (err) { if (/aguardando/.test(err.message)) setPending(err.message); else setError(err.message); }
  }, [applySession, navigate]); // eslint-disable-line

  return (
    <div className="auth">
      <AuthSide />
      <main className="auth-main">
        <div className="auth-box">
          <div className="auth-mobile-logo"><Logo /></div>
          {pending ? (
            <div className="center">
              <div className="big-ico" style={{ margin: '0 auto 14px' }}><Clock size={40} strokeWidth={1.6} /></div>
              <h1>Cadastro recebido!</h1>
              <p className="muted">{pending}</p>
              <Link className="btn btn-light btn-block mt" to="/">Voltar ao início</Link>
            </div>
          ) : <>
          <h1>Criar conta</h1>
          <p className="muted">Depois do cadastro, seu acesso é liberado pela nossa equipe. Não pedimos cartão.</p>
          {googleEnabled && <><GoogleButton onCredential={onGoogle} text="signup_with" /><div className="divider">ou com e-mail</div></>}
          {error && <div className="alert alert-err">{error}</div>}
          <form onSubmit={submit}>
            <label className="field"><span>Seu nome</span><input className="input" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field"><span>E-mail</span><input className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="field"><span>Senha</span><input className="input" type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /><small>Pelo menos 6 caracteres.</small></label>
            <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <span className="spinner" />}Solicitar acesso</button>
          </form>
          <p className="center small mt">Já tem conta? <Link to="/entrar">Entrar</Link></p>
          <p className="center tiny muted">Ao continuar você concorda com os <Link to="/termos">Termos de Uso</Link> e a <Link to="/privacidade">Política de Privacidade</Link>.</p>
          </>}
        </div>
      </main>
    </div>
  );
}
