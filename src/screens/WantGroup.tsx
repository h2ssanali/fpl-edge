import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { MiniShirt, Money, PageHeader, PName, usePlayer } from '../components/ui';
import { PlayerSearch } from '../components/PlayerSearch';
import { KeptPlayers, MoveRow, sendToPlanner, WantBusy, WantError } from '../components/WantParts';
import { MAX_WANTED, type GroupOption, type GroupResult } from '../engine/group';
import type { Move } from '../engine/optimizer';

/** Two or three wanted players together: who to sell, now or over two gameweeks, or who to leave. */
export function WantGroup({ ids, skipped, keep, changeKeep, onIds, sum, blocked }: {
  ids: number[]; skipped: number[]; keep: number[]; changeKeep: (next: number[]) => void;
  onIds: (ids: number[]) => void; sum: (id: number) => number; blocked: number[];
}) {
  const { t, fmt } = useI18n();
  const { analysis, players, request } = useStore();
  const pl = usePlayer();
  const a = analysis!;
  const me = a.me!;
  const [res, setRes] = useState<GroupResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const idKey = ids.join();

  useEffect(() => {
    let stale = false;
    setRes(null);
    setFailed(false);
    request<GroupResult>('group', { playerIds: idKey.split(',').map(Number), keep })
      .then((r) => { if (!stale) setRes(r); })
      .catch(() => { if (!stale) setFailed(true); });
    return () => { stale = true; };
  }, [idKey, keep, me, request, attempt]);

  const names = (list: number[]) => list.map((id) => pl.name(id)).join(t('wg.sep'));
  const best = res?.options[0];
  const mood = !best ? 'bad' : best.net >= 1.5 ? 'good' : best.net > -1.5 ? 'flat' : 'bad';
  const tone = res?.status !== 'ok' || mood === 'flat' ? 'warn' : mood;
  const kept = keep.filter((k) => me.squad.some((m) => m.id === k));

  return (
    <div>
      <PageHeader title={t('wg.title')} back="#/more" />
      <section className="card glass" style={{ padding: '4px 12px' }}>
        <div className="list">
          {ids.map((id) => {
            const p = players.get(id)!;
            return (
              <div key={id} className="list-row">
                <MiniShirt id={id} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="name"><PName id={id} withTeam /></div>
                  <div className="sub">{t(`pos.${p.pos}`)} · <Money v={p.cost} /> · <bdi>{t('wg.xp', { x: fmt(sum(id)), n: 6 })}</bdi></div>
                </div>
                <button className="btn small ghost" onClick={() => onIds(ids.filter((x) => x !== id))} aria-label={`${t('wg.remove')}: ${pl.name(id)}`}>×</button>
              </div>
            );
          })}
        </div>
      </section>
      {ids.length < MAX_WANTED && (
        <div style={{ marginTop: 10 }}><PlayerSearch placeholder={t('wg.add')} exclude={blocked} onPick={(id) => onIds([...ids, id])} /></div>
      )}
      {skipped.length > 0 && <p className="small muted" style={{ margin: '10px 0 0' }}>{t('wg.skipped', { names: names(skipped) })}</p>}
      <KeptPlayers kept={kept} onUnkeep={(k) => changeKeep(keep.filter((x) => x !== k))} />

      {failed ? <WantError onRetry={() => setAttempt((n) => n + 1)} /> : !res ? <WantBusy /> : !best ? (
        <div className="card" style={{ marginTop: 12, lineHeight: 1.8 }}>
          <b>{t('wg.none')}</b>
          <div className="small muted">
            {res.shortfall ? `${t('want.short', { m: (res.shortfall / 10).toFixed(1) })} ` : ''}{t('want.impossibleKeep')}{' '}
            <a href="#/more/wildcard" className="card-link">{t('wc.cta')}</a>
          </div>
        </div>
      ) : (
        <>
          <section className={`card glass ${tone === 'good' ? 'accent' : ''}`} style={{ marginTop: 12 }}>
            {res.status === 'partial' ? (
              <>
                <div className="display warn" style={{ fontSize: '1.25rem' }}>{t('wg.leave', { names: names(res.left) })}</div>
                <p style={{ margin: '6px 0 0', lineHeight: 1.8 }}>
                  {res.shortfall ? t('wg.whyMoney', { m: (res.shortfall / 10).toFixed(1) }) : t('wg.whyRoom')} {t('wg.rest', { names: names(res.wanted) })}
                </p>
              </>
            ) : (
              <>
                <div className={`display ${tone}`} style={{ fontSize: '1.25rem' }}>{t(`wg.v.${mood}`)}</div>
                <p style={{ margin: '6px 0 0', lineHeight: 1.8 }}>{t(`wg.t.${mood}`, { pts: fmt(Math.abs(best.net)), n: res.horizon })}</p>
              </>
            )}
            <div className="facts">
              {best.starts.map((s) => (
                <span key={s.id} className={`fact ${s.n ? '' : 'warn'}`}>{s.n ? t('wg.starts', { name: pl.name(s.id), n: s.n, of: res.horizon }) : t('wg.bench', { name: pl.name(s.id) })}</span>
              ))}
            </div>
            {res.tip && (
              <div className="row between wrap" style={{ marginTop: 10, gap: 8 }}>
                <span className="small">{t('wg.tip', { name: pl.name(res.tip.leave), extra: fmt(res.tip.extra) })}</span>
                <button className="btn small" onClick={() => onIds(ids.filter((x) => x !== res.tip!.leave))}>{t('wg.tipGo', { name: pl.name(res.tip.leave) })}</button>
              </div>
            )}
          </section>
          {res.options.map((o, i) => (
            <Plan key={i} option={o} wanted={res.wanted} best={i === 0} horizon={res.horizon} sum={sum} onKeep={(k) => changeKeep([...new Set([...keep, k])])} />
          ))}
          <p className="tiny muted" style={{ margin: '12px 0 0' }}>{t('want.note')}</p>
        </>
      )}
    </div>
  );
}

function Plan({ option: o, wanted, best, horizon, sum, onKeep }: { option: GroupOption; wanted: number[]; best: boolean; horizon: number; sum: (id: number) => number; onKeep: (id: number) => void }) {
  const { t, fmt } = useI18n();
  const { analysis } = useStore();
  const pl = usePlayer();
  const a = analysis!;
  const [gw, nextGw] = a.horizon;
  const rising = o.next.filter((m) => a.prices.some((p) => p.id === m.in && p.direction === 'rise')).map((m) => pl.name(m.in));
  const week = (n: number, moves: Move[]) => moves.length > 0 && (
    <div style={{ marginTop: 10 }}>
      <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>{t('wg.gw', { gw: n })}</div>
      <div className="stack" style={{ gap: 10 }}>{moves.map((m) => (
        <div key={m.out}>
          {!wanted.includes(m.in) && <div className="tiny warn">{t('wg.helper')}</div>}
          <MoveRow move={m} sum={sum} onKeep={onKeep} />
        </div>
      ))}</div>
    </div>
  );
  const apply = () => sendToPlanner(a.me!.entry, a.gw, [...o.now.map((m) => ({ gw, out: m.out, in: m.in })), ...o.next.map((m) => ({ gw: nextGw, out: m.out, in: m.in }))]);
  return (
    <section className={`card ${best ? 'accent' : ''}`} style={{ marginTop: 12 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          {best && <div className="tiny muted">{t('want.k.best')}</div>}
          <div className="display" style={{ fontSize: '1.05rem' }}>{t(`wg.k.${o.timing}`, { gw: nextGw })}</div>
        </div>
        <div style={{ textAlign: 'end' }}>
          <div className={`num ${o.net >= 0 ? 'good' : 'bad'}`} style={{ fontWeight: 700, fontSize: '1.2rem' }} dir="ltr">{o.net >= 0 ? '+' : '−'}{fmt(Math.abs(o.net))}</div>
          <div className="tiny muted">{t('want.over', { n: horizon })}</div>
        </div>
      </div>
      {week(gw, o.now)}
      {week(nextGw, o.next)}
      {rising.length > 0 && <p className="small warn" style={{ margin: '10px 0 0' }}>{t('wg.rising', { names: rising.join(t('wg.sep')) })}</p>}
      <div className="row between wrap" style={{ marginTop: 10, gap: 8 }}>
        <div className="facts" style={{ margin: 0 }}>
          <span className={`fact ${o.hitCost ? 'bad' : ''}`}>{o.hitCost ? t('want.hit', { c: o.hitCost }) : t('want.free')}</span>
          <span className="fact">{t('want.bank')} <b><Money v={o.bankAfter} /></b></span>
        </div>
        <button className={`btn small ${best ? 'primary' : ''}`} onClick={apply}>{t('want.apply')}</button>
      </div>
    </section>
  );
}
