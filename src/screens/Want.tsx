import { useEffect, useState } from 'react';
import { useI18n, safeGet, safeSet } from '../i18n';
import { useStore } from '../store';
import { Empty, MiniShirt, Money, PageHeader, PName, Reasons, usePlayer } from '../components/ui';
import { PlayerSearch } from '../components/PlayerSearch';
import { KeptPlayers, MoveRow, sendToPlanner, WantBusy, WantError } from '../components/WantParts';
import { WantGroup } from './WantGroup';
import { MAX_WANTED } from '../engine/group';
import type { TargetOption, TargetResult } from '../engine/target';

const goAll = (ids: number[]) => { window.location.hash = ids.length ? `#/more/want?id=${ids.join(',')}` : '#/more/want'; };
const go = (id: number | null) => goAll(id ? [id] : []);
const wantedIds = () => [...new Set((new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('id') ?? '').split(',').map(Number).filter((n) => n > 0))].slice(0, MAX_WANTED);

/** "I want this player": pick anyone (or up to three), get the best way to fit them into your squad. */
export function Want() {
  const { t, fmt } = useI18n();
  const { analysis: a, players, request } = useStore();
  const pl = usePlayer();
  const me = a?.me;
  const asked = wantedIds().filter((x) => players.has(x));
  const buyable = (x: number) => { const p = players.get(x)!; return p.canSelect && !p.removed && p.status !== 'u' && !me?.squad.some((m) => m.id === x); };
  // With several, plan for the ones you can still buy; a single one explains itself.
  const active = asked.length > 1 && asked.some(buyable) ? asked.filter(buyable) : asked.slice(0, 1);
  const several = active.length > 1;
  const id = active[0] ?? 0;
  const keepKey = `arkilo-keep-${me?.entry ?? 0}`;
  const [keep, setKeep] = useState<number[]>(() => { try { return JSON.parse(safeGet(keepKey) ?? '[]'); } catch { return []; } });
  const [res, setRes] = useState<TargetResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // `a` changes when the squad does (recorded transfers, league loaded), so ask again.
  useEffect(() => {
    if (!id || !me || several) return;
    let stale = false;
    setRes(null);
    setFailed(false);
    request<TargetResult>('target', { playerId: id, keep })
      .then((r) => { if (!stale) setRes(r); })
      .catch(() => { if (!stale) setFailed(true); });
    return () => { stale = true; };
  }, [id, several, keep, me, request, attempt]);

  const changeKeep = (next: number[]) => { safeSet(keepKey, JSON.stringify(next)); setKeep(next); };

  if (!a) return null;
  if (!me) return <><PageHeader title={t('want.title')} back="#/more" /><Empty>{t('tr.noSquad')}</Empty></>;

  const owned = new Set(me.squad.map((m) => m.id));
  const kept = keep.filter((k) => owned.has(k));
  const sum = (pid: number) => (a.players[pid]?.xp ?? []).slice(0, 6).reduce((s, x) => s + x, 0);
  const target = players.get(id);
  const blocked = [...players.keys()].filter((x) => active.includes(x) || !buyable(x));

  if (!target) {
    const popular = [...players.values()]
      .filter((p) => !owned.has(p.id) && p.canSelect && !p.removed && p.status !== 'u')
      .sort((x, y) => y.tin - x.tin)
      .slice(0, 8);
    return (
      <div>
        <PageHeader title={t('want.title')} sub={t('want.sub')} back="#/more" />
        <PlayerSearch placeholder={t('want.search')} exclude={[...owned]} onPick={go} />
        <h2 className="section-title">{t('want.popular')}</h2>
        <div className="card" style={{ padding: '4px 12px' }}>
          <div className="list">
            {popular.map((p) => (
              <button key={p.id} className="list-row search-row" onClick={() => go(p.id)}>
                <MiniShirt id={p.id} />
                <div className="grow" style={{ minWidth: 0, textAlign: 'start' }}>
                  <div className="name"><PName id={p.id} withTeam link={false} /></div>
                  <div className="sub">{t(`pos.${p.pos}`)} · <Money v={p.cost} /> · {t('fx.owned', { p: p.sel.toFixed(1) })}</div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div className="num" style={{ fontWeight: 700 }}>{fmt(sum(p.id))}</div>
                  <div className="tiny muted">{t('want.over', { n: 6 })}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (several) {
    return <WantGroup ids={active} skipped={asked.filter((x) => !active.includes(x))} keep={keep} changeKeep={changeKeep} onIds={goAll} sum={sum} blocked={blocked} />;
  }

  const name = pl.name(id);
  const best = res?.options[0];
  const rising = a.prices.some((p) => p.id === id && p.direction === 'rise');
  const verdictText = !res?.verdict ? '' : t(res.verdict === 'luxury' && res.cost < 1.5 ? 'want.t.luxuryFlat' : `want.t.${res.verdict}`, { name, cost: fmt(res.cost) });
  const tone = res?.verdict === 'bad' ? 'bad' : res?.verdict === 'luxury' ? 'warn' : 'good';

  return (
    <div>
      <PageHeader title={t('want.title')} back="#/more" />
      <section className="card glass">
        <div className="row between" style={{ alignItems: 'center' }}>
          <div className="row" style={{ minWidth: 0 }}>
            <MiniShirt id={id} />
            <div style={{ minWidth: 0 }}>
              <div className="name" style={{ fontSize: '1.15rem' }}><PName id={id} withTeam /></div>
              <div className="sub">{t(`pos.${target.pos}`)} · <Money v={target.cost} /> · {t('fx.owned', { p: target.sel.toFixed(1) })}</div>
            </div>
          </div>
          <button className="btn small ghost" onClick={() => go(null)}>{t('want.change')}</button>
        </div>
        {a.players[id] && <Reasons reasons={a.players[id].reasons} max={6} />}
      </section>

      {(!res || res.status !== 'owned') && <div style={{ marginTop: 10 }}><PlayerSearch placeholder={t('wg.addFirst')} exclude={blocked} onPick={(x) => goAll([id, x])} /></div>}

      <KeptPlayers kept={kept} onUnkeep={(k) => changeKeep(keep.filter((x) => x !== k))} />

      {failed ? (
        <WantError onRetry={() => setAttempt((n) => n + 1)} />
      ) : !res ? (
        <WantBusy />
      ) : res.status !== 'ok' || !best ? (
        <div className="card" style={{ marginTop: 12, lineHeight: 1.8 }}>
          <b>{t(`want.${res.status === 'ok' || res.status === 'noSquad' ? 'impossible' : res.status}`, { name })}</b>
          {res.status === 'impossible' && (
            <div className="small muted">
              {res.shortfall ? `${t('want.short', { m: (res.shortfall / 10).toFixed(1) })} ` : ''}{t('want.impossibleKeep')}{' '}
              <a href="#/more/wildcard" className="card-link">{t('wc.cta')}</a>
            </div>
          )}
        </div>
      ) : (
        <>
          <section className={`card glass ${tone === 'good' ? 'accent' : ''}`} style={{ marginTop: 12 }}>
            <div className={`display ${tone}`} style={{ fontSize: '1.25rem' }}>{t(`want.v.${res.verdict}`)}</div>
            <p style={{ margin: '6px 0 0', lineHeight: 1.8 }}>{verdictText}</p>
            <div className="facts">
              <span className={`fact ${best.startsIn ? '' : 'warn'}`}>{best.startsIn ? t('want.starts', { n: best.startsIn, of: res.horizon }) : t('want.bench')}</span>
              {best.captainIn > 0 && <span className="fact good">{t('want.captain', { n: best.captainIn })}</span>}
              {rising && <span className="fact warn">{t('want.rising')}</span>}
            </div>
            {res.better && (
              <div className="row between wrap" style={{ marginTop: 10, gap: 8 }}>
                <span className="small">{t('want.better', { name: pl.name(res.better.id), extra: fmt(res.better.extra) })}</span>
                <button className="btn small" onClick={() => go(res.better!.id)}>{t('want.seeBetter', { name: pl.name(res.better.id) })}</button>
              </div>
            )}
          </section>
          {res.options.map((o) => (
            <Route key={o.kind} option={o} target={id} horizon={res.horizon} gws={a.horizon} sum={sum} onKeep={(k) => changeKeep([...new Set([...keep, k])])} />
          ))}
          <p className="tiny muted" style={{ margin: '12px 0 0' }}>{t('want.note')}</p>
        </>
      )}
    </div>
  );
}

function Route({ option: o, target, horizon, gws, sum, onKeep }: {
  option: TargetOption; target: number; horizon: number; gws: number[]; sum: (id: number) => number; onKeep: (id: number) => void;
}) {
  const { t, fmt } = useI18n();
  const { analysis: a } = useStore();
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}`;
  // His own swap first, then the moves around it.
  const moves = [...o.plan.moves].sort((x, y) => Number(y.in === target) - Number(x.in === target));

  const apply = () => {
    const gw = o.timing === 'wait' ? gws[1] : gws[0];
    sendToPlanner(a!.me!.entry, a!.gw, o.plan.moves.map((m) => ({ gw, out: m.out, in: m.in })));
  };

  return (
    <section className={`card ${o.kind === 'best' ? 'accent' : ''}`} style={{ marginTop: 12 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="display" style={{ fontSize: '1.05rem' }}>{t(`want.k.${o.kind}`)}</div>
        <div style={{ textAlign: 'end' }}>
          <div className={`num ${o.plan.net >= 0 ? 'good' : 'bad'}`} style={{ fontWeight: 700, fontSize: '1.2rem' }} dir="ltr">{signed(o.plan.net)}</div>
          <div className="tiny muted">{t('want.over', { n: horizon })}</div>
        </div>
      </div>
      <div className="stack" style={{ gap: 10, marginTop: 8 }}>
        {moves.map((m) => (
          <MoveRow key={m.out} move={m} sum={sum} onKeep={onKeep} />
        ))}
      </div>
      {moves.length > 1 && <p className="small" style={{ margin: '8px 0 0' }}>{t(o.makesRoom ? 'want.room' : 'want.bonus')}</p>}
      <div className="facts">
        <span className={`fact ${o.plan.hitCost ? 'bad' : ''}`}>{o.plan.hitCost ? t('want.hit', { c: o.plan.hitCost }) : t('want.free')}</span>
        <span className="fact">{t('want.bank')} <b><Money v={o.plan.bankAfter} /></b></span>
      </div>
      <div className="row between wrap" style={{ marginTop: 10, gap: 8 }}>
        <span className="small">{o.timing === 'wait' ? t('want.wait', { gw: gws[1], later: signed(o.waitNet), now: signed(o.plan.net) }) : t('want.now')}</span>
        <button className={`btn small ${o.kind === 'best' ? 'primary' : ''}`} onClick={apply}>{t('want.apply')}</button>
      </div>
    </section>
  );
}
