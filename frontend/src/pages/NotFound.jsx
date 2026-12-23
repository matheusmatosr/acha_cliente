import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="simple-page">
      <div className="card"><div className="big-ico" style={{ color: 'var(--brand)' }}><Compass size={44} strokeWidth={1.6} /></div><h2>Página não encontrada</h2><p className="muted">O endereço que você abriu não existe.</p><Link className="btn btn-primary" to="/">Voltar para o início</Link></div>
    </div>
  );
}
