import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Lock } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../lib/auth';

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  return (
    <header className="site-header">
      <div className="container">
        <Logo />
        <nav className={`site-nav ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
          <a href="/#como">Como funciona</a>
          <a href="/#recursos">Recursos</a>
          <a href="/#para-quem">Para quem</a>
          <Link to="/planos">Planos</Link>
          <a href="/#perguntas">Perguntas</a>
        </nav>
        <div className="actions">
          {user ? <Link className="btn btn-primary" to="/app">Abrir o painel</Link> : (
            <>
              <Link className="btn btn-ghost hide-sm" to="/entrar">Entrar</Link>
              <Link className="btn btn-primary" to="/criar-conta">Começar grátis</Link>
            </>
          )}
          <button className="icon-btn menu-toggle" aria-label="Menu" onClick={() => setOpen(!open)}><Menu size={20} /></button>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="cols">
          <div>
            <Logo light />
            <p style={{ marginTop: 14, maxWidth: 380 }}>Encontra os negócios da sua região que precisam do que você vende, explica o motivo e deixa a abordagem pronta por e-mail e WhatsApp.</p>
          </div>
          <div>
            <h4>Produto</h4>
            <a href="/#como">Como funciona</a>
            <Link to="/planos">Planos e preços</Link>
            <Link to="/entrar">Entrar</Link>
            <Link to="/criar-conta">Criar conta grátis</Link>
          </div>
          <div>
            <h4>Documentos</h4>
            <Link to="/termos">Termos de Uso</Link>
            <Link to="/privacidade">Política de Privacidade</Link>
            <Link to="/remover-meu-negocio">Remover meu negócio</Link>
          </div>
        </div>
        <div className="bottom">
          <span>© {new Date().getFullYear()} Acha Cliente. Todos os direitos reservados.</span>
          <span><Lock size={13} style={{ verticalAlign: -2 }} /> HTTPS · LGPD · Sem disparo em massa no WhatsApp</span>
        </div>
      </div>
    </footer>
  );
}
