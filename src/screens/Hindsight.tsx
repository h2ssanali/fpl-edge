import { useState } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Empty, Explain, PageHeader, PName } from '../components/ui';
import { CountUp } from '../components/viz';
import { CLOSE_GAP } from '../engine/backtest';

const RECENT = 6; // gameweeks shown before "show all"

/** "How right were we?": what we expected each gameweek next to what really happened, misses included. */
export function Hindsight() {
  const { t, fmt } = useI18n();
  const { phase2, raw } = useStore();
  const [all, setAll] = useState(false);
  const bt = phase2?.backtest;
  if (!phase2) return <><PageHeader title={t('hs.title')} back="#/more" /><div className="skeleton" style={{ height: 240 }} /></>;
  if (!bt || !bt.gws.length) return <><PageHeader title={t('hs.title')} back="#/more" /><Empty>{t('hs.none')}</Empty></>;
  const rank = (r: number | null) => (r == null ? '—' : r.toLocaleString('en'));
  const { trust, accuracy } = bt;
  const n = bt.gws.length;
  const max = Math.max(...bt.gws.flatMap((g) => [g.yours, g.expected]), 1);
  const width = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  const seasonGap = trust.actual - trust.expected;
  const lineupGain = bt.totals.edgeLineup - bt.totals.yours;
  const signed = (v: number) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), 0)}`;
  return (
    <div>
      <PageHeader title={t('hs.title')} sub={t('hs.sub')} back="#/more" />

      <section className="card glass accent">
        <div className="card-label">{t('hs.season')}</div>
        <div className="grid-2" style={{ marginTop: 6 }}>
          <div><div className="big-num"><CountUp value={Math.round(trust.expected)} /></div><div className="small muted">{t('hs.weSaid')}</div></div>
          <div><div className="big-num accent-text"><CountUp value={trust.actual} /></div><div className="small muted">{t('hs.youGot')}</div></div>
        </div>
        <p style={{ margin: '10px 0 0', lineHeight: 1.8 }}>
          {t(seasonGap >= 0 ? 'hs.gapUp' : 'hs.gapDown', { d: fmt(Math.abs(seasonGap), 0) })}{' '}
          {t('hs.close', { n: trust.close, of: n, gap: CLOSE_GAP })}
        </p>
        {raw?.meta.mode === 'demo' && <p className="small muted" style={{ margin: '4px 0 0' }}>{t('hs.demo')}</p>}
      </section>

      <Explain>
        <p>{t('hs.how1')}</p>
        <p>{t('hs.how2')}</p><p>{t('hs.how3')}</p>
      </Explain>

      <h2 className="section-title">{t('hs.byGw')}</h2>
      <div className="card" style={{ padding: '4px 14px' }}>
        <div className="row small muted" style={{ gap: 14, padding: '8px 0 2px' }}>
          <span className="row" style={{ gap: 5 }}><i className="key-dot" style={{ background: 'var(--faint)' }} />{t('hs.weSaid')}</span>
          <span className="row" style={{ gap: 5 }}><i className="key-dot" style={{ background: 'var(--accent)' }} />{t('hs.youGot')}</span>
        </div>
        <div className="list">
          {[...bt.gws].reverse().slice(0, all ? undefined : RECENT).map((g) => {
            const d = g.yours - Math.round(g.expected);
            const close = Math.abs(g.yours - g.expected) <= CLOSE_GAP;
            return (
              <div key={g.gw} className="list-row">
                <span className="small" style={{ width: 46, flex: 'none' }}>{t('gwShort')}<b className="num">{g.gw}</b></span>
                <div className="grow">
                  {([[g.expected, 'var(--faint)'], [g.yours, 'var(--accent)']] as const).map(([v, c], i) => (
                    <div key={i} className="row" style={{ gap: 8 }}>
                      <div className="grow" style={{ height: 8 }}><i style={{ display: 'block', height: '100%', width: width(v), background: c, borderRadius: 4 }} /></div>
                      <b className="num" style={{ width: 26, textAlign: 'end' }}>{fmt(v, 0)}</b>
                    </div>
                  ))}
                </div>
                <span className={`pill ${close ? 'good' : ''}`} style={{ minWidth: 62, justifyContent: 'center' }}>{close ? t('hs.near') : <bdi dir="ltr" className="num">{signed(d)}</bdi>}</span>
              </div>
            );
          })}
        </div>
        {!all && n > RECENT && <button className="btn small ghost" style={{ width: '100%', margin: '6px 0 10px' }} onClick={() => setAll(true)}>{t('hs.all', { n })}</button>}
      </div>
      <p className="tiny muted" style={{ margin: '6px 2px 0' }}>{t('hs.byGwNote', { gap: CLOSE_GAP })}</p>

      {bt.buckets.length > 0 && (
        <>
          <h2 className="section-title">{t('hs.buckets')}</h2>
          <p className="small muted" style={{ marginTop: -4 }}>{t('hs.bucketsSub')}</p>
          <div className="card" style={{ padding: '4px 14px' }}>
            <table className="data">
              <thead><tr><th>{t('hs.colGroup')}</th><th>{t('hs.colSaid')}</th><th>{t('hs.colGot')}</th></tr></thead>
              <tbody>
                {bt.buckets.map((b) => (
                  <tr key={b.from}>
                    <td>{b.to === null ? t('hs.groupTop', { a: b.from }) : t('hs.group', { a: b.from, b: b.to })}<div className="tiny muted">{t('hs.cases', { n: b.n.toLocaleString('en') })}</div></td>
                    <td className="num">{fmt(b.xp)}</td>
                    <td className="num accent-text" style={{ fontWeight: 700 }}>{fmt(b.actual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tiny muted" style={{ margin: '6px 2px 0' }}>{t('hs.mae', { mae: fmt(accuracy.mae) })}</p>
        </>
      )}

      <h2 className="section-title">{t('hs.misses')}</h2>
      <p className="small muted" style={{ marginTop: -4 }}>{t('hs.missesSub')}</p>
      <div className="card" style={{ padding: '4px 14px' }}>
        <div className="list">
          {bt.misses.slice(0, 8).map((m) => (
            <div key={`${m.gw}-${m.id}`} className="list-row">
              <span className="num faint" style={{ width: 40 }}>{t('gwShort')}{m.gw}</span>
              <div className="grow name"><PName id={m.id} /></div>
              <span className="small">{t('hs.missLine', { xp: fmt(m.xp), act: m.actual })}</span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="section-title">{t('hs.follow')}</h2>
      <p className="small muted" style={{ marginTop: -4 }}>
        {t(lineupGain >= 0 ? 'hs.followUp' : 'hs.followDown', { d: fmt(Math.abs(lineupGain), 0) })}{' '}
        {t('hs.capWins', { n: accuracy.captainWins, of: accuracy.captainGws })}
      </p>
      <div className="card" style={{ padding: '4px 14px' }}>
        <div className="list">
          {([['yours', bt.totals.yours, bt.ranks.yours], ['lineup', bt.totals.edgeLineup, bt.ranks.edgeLineup], ['autopilot', bt.totals.autopilot, bt.ranks.autopilot]] as const).map(([k, pts, r]) => (
            <div key={k} className="list-row">
              <div className="grow"><div style={{ fontWeight: 600 }}>{t(`hs.${k}`)}</div><div className="sub">{t(`hs.${k}Sub`)}</div></div>
              <div style={{ textAlign: 'end' }}><div className="mid-num">{pts}</div><div className="tiny muted">{t('hs.rank')} <span className="num">{rank(r)}</span></div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
