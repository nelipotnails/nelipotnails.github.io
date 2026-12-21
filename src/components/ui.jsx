import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUrl } from '../lib/app.jsx';

export function Page({ title, back, actions, children }) {
  const nav = useNavigate();
  return (
    <div className="page">
      {title && (
        <div className="page-title">
          {back && <span className="back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back">‹</span>}
          <h1>{title}</h1>
          <div className="grow" />
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={wide ? { maxWidth: 820 } : null} role="dialog" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children, hint }) => (
  <label className="f">{label}{children}{hint && <span className="tiny muted">{hint}</span>}</label>
);

export const Toggle = ({ checked, onChange, label }) => (
  <label className="row" style={{ cursor: 'pointer' }}>
    <span className="switch"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} /><span /></span>
    {label && <span>{label}</span>}
  </label>
);

export const Empty = ({ icon = '✨', children }) => (
  <div className="center muted" style={{ padding: '28px 10px' }}><div style={{ fontSize: '2rem' }}>{icon}</div>{children}</div>
);

export function Avatar({ name = '?', teal }) {
  const ini = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <div className={'avatar' + (teal ? ' teal' : '')}>{ini || '?'}</div>;
}

export function Img({ path, alt = '', ...rest }) {
  const url = useUrl(path);
  return url ? <img src={url} alt={alt} loading="lazy" {...rest} /> : <div style={{ width: '100%', height: '100%', background: 'var(--card2)' }} />;
}

export const Status = ({ s, map }) => <span className={'pill ' + (map[s]?.cls || '')}>{map[s]?.label || s}</span>;

export function Section({ title, right, children, className = '' }) {
  return (
    <div className={'card ' + className}>
      {(title || right) && <div className="row between mb"><h2 style={{ margin: 0 }}>{title}</h2>{right}</div>}
      {children}
    </div>
  );
}

export function FilePick({ accept, multiple, onFiles, children, className = 'btn', capture }) {
  return (
    <label className={className} style={{ cursor: 'pointer' }}>
      {children}
      <input type="file" accept={accept} multiple={multiple} capture={capture} style={{ display: 'none' }} onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onFiles(f); }} />
    </label>
  );
}

export const Brand = () => (
  <div className="footer-brand">Nelipot Nails and Beauty app · built by <b>The Butcher Apps</b></div>
);
