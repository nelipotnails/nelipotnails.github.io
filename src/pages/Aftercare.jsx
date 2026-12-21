import { useState } from 'react';
import { useApp } from '../lib/app.jsx';
import { Page } from '../components/ui.jsx';

export default function Aftercare() {
  const { settings, can, saveSettings, toast } = useApp();
  const isOwner = can('content_edit');
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(settings.aftercare || '');
  const tips = (settings.aftercare || '').split('\n').filter((t) => t.trim());
  return (
    <Page title="Aftercare" back actions={isOwner && <button className="btn sm" onClick={() => setEdit(!edit)}>{edit ? 'Cancel' : 'Edit'}</button>}>
      {edit ? (
        <div className="col">
          <div className="small muted">One tip per line.</div>
          <textarea style={{ minHeight: 260 }} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn gold" onClick={async () => { await saveSettings({ aftercare: text }); setEdit(false); toast('Aftercare tips saved'); }}>Save</button>
        </div>
      ) : (
        <div className="col">
          {tips.map((t, i) => (
            <div key={i} className="card row" style={{ alignItems: 'flex-start' }}>
              <div className="avatar teal" style={{ width: 32, height: 32, fontSize: '.8rem' }}>{i + 1}</div>
              <div className="grow">{t}</div>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
