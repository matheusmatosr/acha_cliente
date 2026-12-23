import { MapPin, MailCheck, MessageCircle, TrendingUp } from 'lucide-react';
import Logo from '../components/Logo';

export default function AuthSide() {
  return (
    <aside className="auth-side">
      <Logo light />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <h2>Descubra hoje quem chamar.</h2>
        <p>Empresas da sua região que precisam do que você vende, com o motivo de cada uma e a abordagem pronta.</p>
        <ul>
          <li><MapPin size={18} />Busca por raio em km, em qualquer cidade</li>
          <li><MailCheck size={18} />E-mails automáticos com lembrete</li>
          <li><MessageCircle size={18} />WhatsApp com mensagem pronta</li>
          <li><TrendingUp size={18} />Funil do primeiro contato ao fechado</li>
        </ul>
      </div>
      <small style={{ position: 'relative', zIndex: 1 }}>Usamos só o seu nome e e-mail. Nada é publicado nas suas contas.</small>
    </aside>
  );
}
