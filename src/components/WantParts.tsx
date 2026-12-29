import { useI18n, safeGet, safeSet } from '../i18n';
import type { Move } from '../engine/optimizer';
import { IconArrowDown, IconArrowUp } from './icons';
import { PName, usePlayer } from './ui';

/** Shared by the one-player and several-player versions of "I want this player". */

/** Who to sell and who to buy, with the reason and a way to protect the one being sold. */
export function MoveRow({ move: m, sum, onKeep }: { move: Move; sum: (id: number) => number; onKeep: (id: number) => void }) {
  const { t, fmt } = useI18n();
  const pl = usePlayer();
  return (
    <div>
      <div className="row between" style={{ gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div className="move"><IconArrowDown width={16} className="out" /><span className="small muted">{t('want.sell')}</span> <span className="out"><PName id={m.out} withTeam /></span></div>
          <div className="move"><IconArrowUp width={16} className="in" /><span className="small muted">{t('want.buy')}</span> <span className="in"><PName id={m.in} withTeam /></span></div>
        </div>
        <button className="btn small ghost" onClick={() => onKeep(m.out)} aria-label={`${t('want.keep')}: ${pl.name(m.out)}`}>{t('want.keep')}</button>
      </div>
      <div className="tiny muted" style={{ marginTop: 2 }}>{t('want.outWhy', { x: fmt(sum(m.out)), y: fmt(sum(m.in)), name: pl.name(m.in) })}</div>
    </div>
  );
}

export function KeptPlayers({ kept, onUnkeep }: { kept: number[]; onUnkeep: (id: number) => void }) {
  const { t } = useI18n();
  const pl = usePlayer();
  if (!kept.length) return null;
  return (
    <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
      <span className="small muted">{t('want.kept')}:</span>
      {kept.map((k) => (
        <button key={k} className="btn small" onClick={() => onUnkeep(k)} aria-label={`${t('want.unkeep')}: ${pl.name(k)}`}>
          <bdi dir="ltr">{pl.name(k)}</bdi> ×
        </button>
      ))}
    </div>
  );
}

export function WantError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="card" style={{ marginTop: 12 }} role="alert">
      <p style={{ margin: '0 0 8px' }}>{t('want.error')}</p>
      <button className="btn small primary" onClick={onRetry}>{t('want.retry')}</button>
    </div>
  );
}

export function WantBusy() {
  const { t } = useI18n();
  return (
    <div className="card" style={{ marginTop: 12 }} role="status">
      <div className="small muted" style={{ marginBottom: 8 }}>{t('want.busy')}</div>
      <div className="skeleton" style={{ height: 120 }} />
    </div>
  );
}

/** Hand the moves to the Transfers screen, which reads its plan from storage when it opens. */
export function sendToPlanner(entry: number, planGw: number, moves: { gw: number; out: number; in: number }[]) {
  const key = `fpl-edge-plan-${entry}-${planGw}`;
  let plan: { gw: number; out: number; in: number }[] = [];
  try { plan = JSON.parse(safeGet(key) ?? '[]'); } catch { /* start fresh */ }
  // Later moves were planned for a different squad; keep only the weeks before this one.
  const from = Math.min(...moves.map((m) => m.gw));
  safeSet(key, JSON.stringify([...plan.filter((x) => x.gw < from), ...moves]));
  window.location.hash = '#/transfers?go=plan';
}
