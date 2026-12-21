import { useNavigate } from 'react-router-dom';
import { useApp, useRows } from '../../lib/app.jsx';
import { CAPS, CLIENT_FIXED, LEVELS, VISIBILITY, levelOf } from '../../lib/permissions.js';
import { Page } from '../../components/ui.jsx';

const RANK = { public: 0, clients: 1, staff: 2 };

export default function Permissions() {
  const { settings, saveSettings, toast } = useApp();
  const nav = useNavigate();
  const [roles] = useRows('roles', { order: ['sort'] });
  async function set(key, level) { await saveSettings({ permissions: { ...(settings.permissions || {}), [key]: level } }); toast('Permission updated'); }
  const sees = (key, col) => (col === 'staff' ? true : RANK[col] >= RANK[levelOf(settings, key)]) && !(key === 'prices' && settings.price_list_visible === false && col !== 'staff');

  return (
    <Page title="Permissions" back>
      <h2 className="cat-title" style={{ fontSize: '1.8rem' }}>What visitors and clients see</h2>
      {VISIBILITY.map((s) => (
        <div key={s.key} className="card" style={{ marginBottom: 8, padding: 12 }}>
          <div className="row between wrap">
            <b className="grow" style={{ minWidth: 180 }}>{s.label}</b>
            <div className="chips" style={{ paddingBottom: 0 }}>{s.options.map((o) => <span key={o} className={'chip' + (levelOf(settings, s.key) === o ? ' on' : '')} onClick={() => set(s.key, o)}>{LEVELS.find((l) => l.key === o).label}</span>)}</div>
          </div>
        </div>
      ))}
      <div className="card small" style={{ marginBottom: 8 }}><b>Always for signed-in clients</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{CLIENT_FIXED.map((t) => <li key={t}>{t}</li>)}</ul></div>

      <div className="card mt goldline">
        <h2>Summary – who sees what</h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="table"><thead><tr><th>Section</th><th className="center">Anyone</th><th className="center">Clients</th><th className="center">Staff</th></tr></thead>
            <tbody>{VISIBILITY.map((s) => <tr key={s.key}><td>{s.label}</td>{['public', 'clients', 'staff'].map((c) => <td key={c} className="center">{sees(s.key, c) ? <span style={{ color: 'var(--ok)' }}>✓</span> : <span className="muted">–</span>}</td>)}</tr>)}</tbody></table>
        </div>
      </div>

      <div className="card mt goldline">
        <div className="row between"><h2 style={{ margin: 0 }}>What each role can do</h2><button className="btn sm gold" onClick={() => nav('/team')}>Edit roles</button></div>
        <div style={{ overflowX: 'auto' }} className="mt">
          <table className="table"><thead><tr><th>Permission</th><th className="center">Karin</th>{roles.map((r) => <th key={r.key} className="center">{r.name.split(' ')[0]}</th>)}</tr></thead>
            <tbody>{CAPS.flatMap((g) => [<tr key={g.group}><td colSpan={2 + roles.length} style={{ color: 'var(--teal)', fontWeight: 600 }}>{g.group}</td></tr>, ...g.items.map(([k, l]) => <tr key={k}><td>{l}</td><td className="center" style={{ color: 'var(--ok)' }}>✓</td>{roles.map((r) => <td key={r.key} className="center">{r.perms.includes(k) ? <span style={{ color: 'var(--ok)' }}>✓</span> : <span className="muted">–</span>}</td>)}</tr>)])}</tbody></table>
        </div>
      </div>
    </Page>
  );
}
