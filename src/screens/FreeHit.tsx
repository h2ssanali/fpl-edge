import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { MiniShirt, Money, PageHeader, PName, Reasons, Seg, usePlayer } from '../components/ui';
import { Pitch } from '../components/Pitch';
import { IconArrowDown, IconArrowUp } from '../components/icons';
import { squadGwValue } from '../engine/squad';
import type { WildcardKind, WildcardOption } from '../engine/wildcard';

interface Result { budget: number; options: WildcardOption[] }

const POS = ['', 'GKP', 'DEF', 'MID', 'FWD'];
/** Reasons tied to this week's fixture: wrong for a later gameweek, so hidden there. */
const WEEK_KEYS = new Set(['fixture', 'blank', 'double', 'cs']);

/** The gameweek in the hash, e.g. #/more/freehit?gw=17. */
const gwFromHash = () => Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('gw')) || null;

/**
 * Free Hit planner: several one-week squads for the chosen gameweek, each with its reasoning.
 * Opened from the Free Hit card on the chips screen.
 */
export function FreeHit() {
  const { t, fmt } = useI18n();
  const { analysis: a, phase2, players, request } = useStore();
  const pl = usePlayer();
  const fhChip = phase2?.chips?.find((c) => c.chip === 'freehit');
  const windowGws = (a?.horizon ?? []).filter((g) => !fhChip?.window || (g >= fhChip.window[0] && g <= fhChip.window[1]));
  const [gw, setGw] = useState<number | null>(() => gwFromHash());
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [kind, setKind] = useState<WildcardKind>('best');

  const target = gw ?? fhChip?.best?.gw ?? windowGws[0] ?? a?.horizon[0] ?? null;
  const gi = a && target != null ? a.horizon.indexOf(target) : -1;
  const xp = (id: number) => (gi >= 0 ? a?.players[id]?.xp[gi] ?? 0 : 0);

  const build = async (another = false) => {
    if (target == null) return;
    setBusy(true);
    try {
      const avoid = another && res ? [...new Set(res.options.flatMap((o) => o.squad.map((m) => m.id)))] : [];
      const seed = Math.floor(Math.random() * 2 ** 31);
      const r = await request<Result>('freehit', { gw: target, locked: [], excluded: [], seed, avoid });
      setRes(r);
      setKind((k) => (another ? k : recommended ?? 'best'));
    } finally { setBusy(false); }
  };
  // Build straight away: the user tapped the Free Hit card to see squads, not a form.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (a?.me && target != null) { setRes(null); build(); } }, [target, !!a?.me]);

  if (!a) return null;
  const me = a.me;
  // Leading the league → the safe template; chasing → the differential.
  const mode = a.league?.mode.mode;
  const recommended: WildcardKind | null = mode === 'protect' ? 'template' : mode === 'attack' ? 'differential' : null;
  const current = me ? squadGwValue(me.squad, xp, 0) : 0;
  const best = res?.options.find((o) => o.kind === 'best');
  const opt = res?.options.find((o) => o.kind === kind) ?? best;
  const fixtures = (id: number) => {
    const team = players.get(id)?.team ?? 0;
    const fx = a.grid[team]?.[gi] ?? [];
    return fx.map((f) => `${pl.teamShort(f.opp)} (${t(f.home ? 'H' : 'A')})`).join(' + ') || t('r.blank');
  };
  const doubles = (o: WildcardOption) => o.xi.filter((id) => (a.grid[players.get(id)?.team ?? 0]?.[gi] ?? []).length >= 2).length;
  const why = (o: WildcardOption): string => {
    if (o.sameAs) return t('wc.same', { name: t(`fh.kind.${o.sameAs}`) });
    const base = { pts: fmt(o.value), gw: target ?? '', gain: `${o.value >= current ? '+' : '−'}${fmt(Math.abs(o.value - current))}`, cur: fmt(current), out: o.outs.length, diff: fmt((best?.value ?? 0) - o.value), own: fmt(o.avgOwnership, 0), ownBest: fmt(best?.avgOwnership ?? 0, 0) };
    const dgw = doubles(o) ? ` ${t('fh.whyDgw', { n: doubles(o) })}` : '';
    if (o.kind === 'differential') return t('fh.whyDiff', base) + dgw;
    if (o.kind === 'template') return t('fh.whyTemplate', base) + dgw;
    return t('fh.whyBest', base) + dgw;
  };
  const highlights = opt ? [...opt.squad].sort((x, y) => xp(y.id) - xp(x.id)).slice(0, 4) : [];

  return (
    <div>
      <PageHeader title={t('fh.title')} back="#/more/chips" />
      <div className="card"><p style={{ margin: 0, lineHeight: 1.8 }}>{t('fh.explain')}</p></div>

      {!me ? <div className="card" style={{ marginTop: 12 }}><p style={{ margin: 0 }}>{t('tr.noSquad')}</p></div> : (
        <>
          {windowGws.length > 1 && (
            <>
              <h2 className="section-title">{t('fh.pickGw')}</h2>
              <div className="row wrap" style={{ gap: 6 }}>
                {windowGws.slice(0, 8).map((g) => {
                  const v = fhChip?.values.find((x) => x.gw === g);
                  return (
                    <button key={g} className={`btn small ${g === target ? 'primary' : ''}`} onClick={() => { setGw(g); window.history.replaceState(null, '', `#/more/freehit?gw=${g}`); }}>
                      {t('gwShort')}{g}{v ? <span className="tiny" style={{ marginInlineStart: 4, opacity: 0.8 }}>+{fmt(v.value, 0)}</span> : null}
                      {g === fhChip?.best?.gw ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>
              <p className="tiny muted" style={{ margin: '6px 2px 0' }}>{t('fh.gwNote')}</p>
            </>
          )}

          <div className="kv" style={{ marginTop: 12 }}>
            <div><div className="k">{t('wc.budget')}</div><div className="v"><Money v={res?.budget ?? me.squad.reduce((s, m) => s + m.sell, 0) + me.bank} /></div></div>
            <div><div className="k">{t('fh.yourTeam')}</div><div className="v">{fmt(current)}</div></div>
            <div><div className="k">{t('wc.horizon')}</div><div className="v">{t('gwShort')}{target}</div></div>
          </div>

          {!res ? (
            <div className="card" style={{ marginTop: 12 }}><div className="skeleton" style={{ height: 120 }} /><p className="small muted">{t('fh.building')}</p></div>
          ) : opt && (
            <>
              <h2 className="section-title">{t('fh.results', { n: res.options.length })}</h2>
              <div className="table-scroll">
                <table className="data">
                  <thead><tr><th /><th>{t('wc.colPts')}</th><th>{t('fh.colGain')}</th><th>{t('wc.colBank')}</th><th>{t('wc.colOwn')}</th></tr></thead>
                  <tbody>
                    {res.options.map((o) => (
                      <tr key={o.kind} className={o.kind === kind ? 'me' : ''} onClick={() => setKind(o.kind)} style={{ cursor: 'pointer' }}>
                        <td><b>{t(`fh.kind.${o.kind}`)}</b>{o.kind === recommended ? ' ★' : ''}</td>
                        <td className="num">{fmt(o.value)}</td>
                        <td className={`num ${o.value >= current ? 'good' : 'bad'}`} dir="ltr">{o.value >= current ? '+' : '−'}{fmt(Math.abs(o.value - current))}</td>
                        <td className="num">£{(o.bankLeft / 10).toFixed(1)}m</td>
                        <td className="num">{fmt(o.avgOwnership, 0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {recommended && <p className="small" style={{ margin: '6px 2px 0' }}>★ {t(`fh.rec.${recommended}`)}</p>}
              <button className="btn small" style={{ width: '100%', marginTop: 8 }} disabled={busy} onClick={() => build(true)}>{busy ? t('fh.building') : t('wc.another')}</button>
              <div style={{ marginTop: 10 }}>
                <Seg full value={kind} onChange={setKind} options={res.options.map((o) => ({ value: o.kind, label: t(`fh.kind.${o.kind}`) }))} />
              </div>

              <section className="card accent glass" style={{ marginTop: 12 }}>
                <div className="display" style={{ fontSize: '1.1rem' }}>{t('wc.whyTitle', { name: t(`fh.kind.${opt.kind}`) })}</div>
                <p style={{ margin: '6px 0 0', lineHeight: 1.8 }}>{why(opt)}</p>
                {opt.captain && <p className="small" style={{ margin: '6px 0 0' }}>{t('fh.captain', { name: pl.name(opt.captain), v: fmt(xp(opt.captain)) })}</p>}
              </section>

              <div style={{ marginTop: 12 }}>
                <Pitch
                  xi={opt.xi.map((id) => ({ id, label: fmt(xp(id)), captain: id === opt.captain, selected: opt.kept.includes(id) }))}
                  bench={opt.bench.map((id) => ({ id, label: fmt(xp(id)), selected: opt.kept.includes(id) }))}
                />
                <p className="tiny muted" style={{ margin: '6px 2px 0' }}>{t('fh.pitchNote', { gw: target ?? '' })}</p>
              </div>

              {(opt.outs.length > 0 || opt.ins.length > 0) && (
                <>
                  <h2 className="section-title">{t('fh.changes', { n: opt.outs.length })}</h2>
                  <div className="grid-2">
                    <div className="card" style={{ padding: '8px 12px' }}>
                      <div className="card-label bad">{t('fh.out')}</div>
                      {opt.outs.map((id) => <div key={id} className="move small" style={{ marginTop: 4 }}><IconArrowDown width={14} className="out" /><span className="out"><PName id={id} /></span></div>)}
                    </div>
                    <div className="card" style={{ padding: '8px 12px' }}>
                      <div className="card-label good">{t('fh.in')}</div>
                      {opt.ins.map((id) => <div key={id} className="move small" style={{ marginTop: 4 }}><IconArrowUp width={14} className="in" /><span className="in"><PName id={id} /></span> <span className="faint"><Money v={players.get(id)?.cost ?? 0} /></span></div>)}
                    </div>
                  </div>
                  <p className="tiny muted" style={{ margin: '6px 2px 0' }}>{t('fh.revertNote')}</p>
                </>
              )}

              <h2 className="section-title">{t('wc.keyPicks')}</h2>
              <div className="stack">
                {highlights.map((m) => (
                  <div key={m.id} className="card" style={{ padding: '10px 14px' }}>
                    <div className="row between">
                      <div className="row" style={{ minWidth: 0 }}><MiniShirt id={m.id} /><div style={{ minWidth: 0 }}><div className="name"><PName id={m.id} withTeam /></div><div className="sub">{POS[m.pos]} · <Money v={players.get(m.id)?.cost ?? 0} /> · {t('fx.owned', { p: (players.get(m.id)?.sel ?? 0).toFixed(1) })}</div></div></div>
                      <div style={{ textAlign: 'end' }}><div className="num accent-text" style={{ fontWeight: 700, fontSize: '1.15rem' }}>{fmt(xp(m.id))}</div><div className="tiny muted">{t('wc.ptsShort')}</div></div>
                    </div>
                    <div className="small muted" style={{ marginTop: 4 }}>{t('fh.fx', { gw: target ?? '', fx: fixtures(m.id) })}</div>
                    {a.players[m.id] && <Reasons reasons={gi === 0 ? a.players[m.id].reasons : a.players[m.id].reasons.filter((r) => !WEEK_KEYS.has(r.key))} max={4} />}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
