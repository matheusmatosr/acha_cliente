import { STATUSES, statusOf } from '../lib/format';

export function StatusBadge({ status }) {
  const s = statusOf(status);
  return <span className="badge" style={{ background: `${s.color}18`, color: s.color }}><span className="dot" style={{ background: s.color }} />{s.label}</span>;
}

export default function StatusPills({ value, onChange }) {
  return (
    <div className="status-pills">
      {STATUSES.map((s) => (
        <button key={s.key} type="button" className={`status-pill ${value === s.key ? 'on' : ''}`} style={value === s.key ? { background: s.color } : undefined} onClick={() => onChange(s.key)}>
          {value !== s.key && <span className="dot" style={{ background: s.color }} />}{s.label}
        </button>
      ))}
    </div>
  );
}
