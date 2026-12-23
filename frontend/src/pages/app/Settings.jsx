import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, download } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { Mail, User, ShieldCheck, Download } from 'lucide-react';

// Atalhos de configuração dos provedores mais usados.
const PRESETS = {
  gmail: { smtpHost: 'smtp.gmail.com', smtpPort: 465, smtpSecure: true, hint: 'Use uma "senha de app" do Google (Conta Google > Segurança > Verificação em duas etapas > Senhas de app). Limite do Gmail: cerca de 500 e-mails/dia.' },
  outlook: { smtpHost: 'smtp-mail.outlook.com', smtpPort: 587, smtpSecure: false, hint: 'Use seu e-mail e senha do Outlook/Hotmail (ou senha de app, se tiver verificação em duas etapas).' },
  resend: { smtpHost: 'smtp.resend.com', smtpPort: 465, smtpSecure: true, smtpUser: 'resend', hint: 'Usuário "resend" e a sua API key como senha. Verifique seu domínio no painel do Resend.' },
  hostinger: { smtpHost: 'smtp.hostinger.com', smtpPort: 465, smtpSecure: true, hint: 'E-mail do seu domínio na Hostinger: usuário é o e-mail completo.' },
  outro: { hint: 'Pegue host, porta e segurança com o seu provedor de e-mail.' },
};

export default function Settings() {
  const { user, account, setUser, setAccount, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [pass, setPass] = useState('');
  const [preset, setPreset] = useState('');
  const [busy, setBusy] = useState('');
  const [profile, setProfile] = useState({ name: user.name, accountName: account.name, currentPassword: '', newPassword: '' });
  const owner = user.role === 'owner';

  useEffect(() => { api('/settings').then(setS); }, []);
  const set = (k) => (e) => setS({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async () => {
    setBusy('save');
    try { setS(await api('/settings', { method: 'PUT', body: { ...s, smtpPass: pass || undefined } })); setPass(''); toast('Configurações salvas.'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const test = async () => {
    setBusy('test');
    try { await save(); const r = await api('/settings/test-email', { method: 'POST' }); toast(`Tudo certo! Enviamos um teste para ${r.to}.`); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const saveProfile = async () => {
    try {
      // Senha só vai junto quando o usuário digitou uma nova.
      const body = { name: profile.name, accountName: profile.accountName, ...(profile.newPassword ? { currentPassword: profile.currentPassword, newPassword: profile.newPassword } : {}) };
      const r = await api('/auth/me', { method: 'PUT', body });
      setUser(r.user); setAccount(r.account);
      setProfile({ ...profile, currentPassword: '', newPassword: '' });
      toast('Perfil atualizado.');
    } catch (e) { toast(e.message, 'error'); }
  };
  const deleteAccount = async () => {
    if (prompt('Isso apaga a conta e TODOS os dados, sem volta. Digite EXCLUIR para confirmar.') !== 'EXCLUIR') return;
    try { await api('/account', { method: 'DELETE' }); logout(); navigate('/'); } catch (e) { toast(e.message, 'error'); }
  };

  if (!s) return <div className="page-loading"><span className="spinner" /></div>;
  return (
    <>
      <div className="page-head"><div><h1>Configurações</h1><p>Seu perfil, o que você vende e o e-mail que envia as campanhas.</p></div></div>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div>
          <div className="card mb">
            <div className="card-title"><span className="ct"><Mail size={17} /> E-mail de envio (SMTP)</span></div>
            {!owner && <div className="alert alert-info">Só o dono da conta altera estas configurações.</div>}
            <label className="field"><span>Provedor</span>
              <select className="select" value={preset} onChange={(e) => { const p = PRESETS[e.target.value]; setPreset(e.target.value); if (p) { const { hint, ...cfg } = p; setS({ ...s, ...cfg }); } }}>
                <option value="">Escolha para preencher automaticamente</option><option value="gmail">Gmail</option><option value="outlook">Outlook / Hotmail</option><option value="resend">Resend</option><option value="hostinger">Hostinger</option><option value="outro">Outro</option>
              </select>{preset && <small>{PRESETS[preset].hint}</small>}</label>
            <div className="grid-2">
              <label className="field"><span>Servidor (host)</span><input className="input" value={s.smtpHost || ''} onChange={set('smtpHost')} placeholder="smtp.seuprovedor.com" /></label>
              <label className="field"><span>Porta</span><input className="input" type="number" value={s.smtpPort || ''} onChange={set('smtpPort')} placeholder="465 ou 587" /></label>
              <label className="field"><span>Usuário</span><input className="input" value={s.smtpUser || ''} onChange={set('smtpUser')} /></label>
              <label className="field"><span>Senha {s.hasSmtpPass && <span className="badge badge-ok">salva</span>}</span><input className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={s.hasSmtpPass ? '•••••• (deixe vazio para manter)' : ''} autoComplete="new-password" /></label>
            </div>
            <label className="check mb"><input type="checkbox" checked={!!s.smtpSecure} onChange={set('smtpSecure')} />Conexão segura SSL/TLS (porta 465)</label>
            <div className="grid-2">
              <label className="field"><span>Nome do remetente</span><input className="input" value={s.senderName || ''} onChange={set('senderName')} placeholder="Seu nome ou empresa" /></label>
              <label className="field"><span>E-mail do remetente</span><input className="input" value={s.senderEmail || ''} onChange={set('senderEmail')} placeholder="igual ao usuário, se vazio" /></label>
            </div>
            <label className="field"><span>Responder para (opcional)</span><input className="input" value={s.replyTo || ''} onChange={set('replyTo')} /></label>
            <label className="field"><span>Assinatura</span><textarea className="textarea" style={{ minHeight: 70 }} value={s.signature || ''} onChange={set('signature')} placeholder={'Seu nome\n(11) 99999-9999'} /></label>
            <label className="field"><span>Identificação da empresa (rodapé)</span><input className="input" value={s.companyInfo || ''} onChange={set('companyInfo')} placeholder="Nome da empresa · CNPJ · cidade" /><small>Boa prática e exigência anti-spam: quem recebe deve saber quem enviou.</small></label>
            <div className="row"><button className="btn btn-primary" onClick={save} disabled={!owner || !!busy}>{busy === 'save' && <span className="spinner" />}Salvar</button><button className="btn btn-light" onClick={test} disabled={!owner || !!busy}>{busy === 'test' && <span className="spinner" />}Salvar e enviar teste</button></div>
          </div>
        </div>
        <div>
          <div className="card mb">
            <div className="card-title">O que você vende</div>
            <label className="field"><span>Seu serviço</span>
              <select className="select" value={s.offer || 'outro'} onChange={set('offer')} disabled={!owner}>
                <option value="site">Sites e presença online</option><option value="ia">IA / chatbot / automação</option><option value="marketing">Marketing e tráfego</option><option value="sistema">Sistemas e softwares de gestão</option><option value="outro">Outro serviço ou produto</option>
              </select><small>Muda o "por que abordar" e a prioridade calculada nas próximas buscas.</small></label>
            <label className="field"><span>Descrição curta</span><textarea className="textarea" style={{ minHeight: 70 }} placeholder="ex.: sites rápidos para pequenos negócios" value={s.offerDescription || ''} onChange={set('offerDescription')} disabled={!owner} /><small>Entra nas mensagens pela variável {'{minha_oferta}'}. Escreva como continuação de "Trabalho com...".</small></label>
            <button className="btn btn-light" onClick={save} disabled={!owner}>Salvar</button>
          </div>
          <div className="card mb">
            <div className="card-title"><span className="ct"><User size={17} /> Perfil</span></div>
            <label className="field"><span>Seu nome</span><input className="input" autoComplete="off" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
            {owner && <label className="field"><span>Nome da conta / empresa</span><input className="input" autoComplete="off" value={profile.accountName} onChange={(e) => setProfile({ ...profile, accountName: e.target.value })} /></label>}
            <div className="grid-2">
              <label className="field"><span>Senha atual</span><input className="input" type="password" autoComplete="new-password" value={profile.currentPassword} onChange={(e) => setProfile({ ...profile, currentPassword: e.target.value })} /></label>
              <label className="field"><span>Nova senha</span><input className="input" type="password" autoComplete="new-password" placeholder="deixe vazio para manter" value={profile.newPassword} onChange={(e) => setProfile({ ...profile, newPassword: e.target.value })} /></label>
            </div>
            <button className="btn btn-primary" onClick={saveProfile}>Salvar perfil</button>
          </div>
          {owner && (
            <div className="card">
              <div className="card-title"><span className="ct"><ShieldCheck size={17} /> Seus dados (LGPD)</span></div>
              <p className="small muted">Baixe tudo o que a sua conta guarda ou apague a conta de vez.</p>
              <div className="row"><button className="btn btn-light" onClick={() => download('/account/export', 'meus-dados-acha-cliente.json')}><Download size={15} /> Exportar meus dados</button><button className="btn btn-danger" onClick={deleteAccount}>Excluir conta</button></div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
