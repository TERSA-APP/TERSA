import { useMemo } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import { describe, makeCtx } from '../lib/describe.js';
import { timeOf } from '../lib/format.js';
import { Empty } from './ui.jsx';
import { askConfirm } from './confirm.jsx';

const TONE = { in: ['var(--in)', 'var(--in-soft)'], out: ['var(--out)', 'var(--out-soft)'], acc: ['var(--accent)', 'var(--accent-soft)'] };

export default function Timeline({ list, empty = 'Rien pour le moment.', showTime = true }) {
  const { items, remove, notify } = useStore();
  const { openAdd } = useUI();
  const ctx = useMemo(() => makeCtx(items), [items]);
  if (!list.length) return <Empty>{empty}</Empty>;
  return (
    <div className="col">
      {list.map((x) => {
        const d = describe(x, ctx);
        if (!d) return null;
        const [c, bg] = TONE[d.tone];
        const open = async () => {
          if (x.kind !== 'prayer') return openAdd(null, x);
          if (await askConfirm('Décocher cette prière ?', 'Décocher')) { await remove(x.id); notify('Prière décochée'); }
        };
        return (
          <button key={x.id} className="item" onClick={open}>
            {showTime && <span className="small muted" style={{ width: 38, flexShrink: 0 }}>{timeOf(x.data.date)}</span>}
            <span className="ico" style={{ background: bg, color: c }}>{d.sign}</span>
            <span className="grow"><span className="t" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>{d.sub && <span className="small muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.sub}</span>}</span>
            <span className="v" style={{ color: c }}>{d.value}</span>
          </button>
        );
      })}
    </div>
  );
}
