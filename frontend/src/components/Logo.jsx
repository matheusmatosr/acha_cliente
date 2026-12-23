import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';

export default function Logo({ light, to = '/' }) {
  return (
    <Link to={to} className={`logo ${light ? 'logo-light' : ''}`}>
      <span className="logo-mark"><MapPin size={18} strokeWidth={2.6} /></span>
      <span>Acha<b>Cliente</b></span>
    </Link>
  );
}
