import { useState } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Empty, Explain, MiniShirt, PageHeader, PName, Reasons, Seg, usePlayer } from '../components/ui';
import { CountUp, RangeBar } from '../components/viz';
import type { CaptainOption } from '../engine/analyze';

type Mode = 'safe' | 'upside';

/**
 * Safe = the highest floor (worst-10% and median points).
 * Upside = a captain your rivals mostly don't have, with a high ceiling: if he hauls you
 * jump past them; if the popular pick hauls instead, you lose ground. That's the risk.
 */
function score(c: CaptainOption, mode: Mode): number {
  if (mode === 'safe') return c.safe;
  const othersCaptain = Math.min(200, c.leagueEo || c.topEo * 2); // % of rivals' effective captaincy
  const differential = 1 - othersCaptain / 200;
  return 0.4 * c.capDist.p90 + 15 * c.dist.p10plus + 0.6 * c.capDist.mean * differential;
}

export function Captain() {
  const { t, pct, fmt } = useI18n();
  const { analysis: a } = useStore();
  const pl = usePlayer();
  const [mode, setMode] = useState<Mode>('safe');
  const me = a?.me;
  if (!a || !me) return <><PageHeader title={t('cap.title')} /><Empty>{t('tr.noSquad')}</Empty></>;
  const options = [...me.captains].sort((x, y) => score(y, mode) - score(x, mode));
  const scale = Math.max(...options.map((c) => c.capDist.p90), 10);
  return (
    <div>
      <PageHeader title={t('cap.title')} sub={t('cap.sub', { gw: a.gw })} />
      <Seg full value={mode} onChange={setMode} options={[{ value: 'safe', label: t('cap.safe') }, { value: 'upside', label: t('cap.upside') }]} />
      <p className="small muted" style={{ margin: '10px 2px 12px' }} key={`hint-${mode}`}>{t(mode === 'safe' ? 'cap.safeExplain' : 'cap.upsideExplain')}</p>
      <div className="stack" key={mode}>
        {options.map((c, i) => {
          const ps = a.players[c.id];
          const fx = ps?.fx ?? [];
          const others = c.leagueEo || c.topEo * 2;
          return (
            <article key={c.id} className={`card ${i === 0 ? 'accent glass' : ''}`} style={{ animation: `page-in .35s ${i * 40}ms both` }}>
              <div className="row between">
                <div className="row" style={{ minWidth: 0 }}>
                  <span className="num faint" style={{ fontSize: '1.3rem', width: 22 }}>{i + 1}</span>
                  <MiniShirt id={c.id} />
                  <div style={{ minWidth: 0 }}>
                    <div className="name"><PName id={c.id} /> {i === 0 && <span className="pill accent">{mode === 'safe' ? t('cap.pickSafe') : t('cap.pickUpside')}</span>}</div>
                    <div className="sub">
                      {fx.length > 0 && t('home.vs', { fx: '' })}{fx.map((f) => `${pl.teamShort(f.opp)} (${t(f.home ? 'H' : 'A')})`).join(' + ') || t('r.blank')}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <CountUp value={c.capDist.mean} decimals={1} className="mid-num accent-text" />
                  <div className="tiny muted">{t('cap.mean')}</div>
                </div>
              </div>
              <RangeBar low={c.capDist.p10} mid={c.capDist.median} high={c.capDist.p90} scale={scale} />
              {i === 0 && options[1] && <p className="small" style={{ margin: '10px 0 0', lineHeight: 1.7 }}>{t(mode === 'safe' ? 'cap.whyBeatSafe' : 'cap.whyBeatUp', { name: pl.name(options[1].id), diff: fmt(c.capDist.mean - options[1].capDist.mean), p10: fmt(c.capDist.p10, 0), p10b: fmt(options[1].capDist.p10, 0) })}</p>}
              <div className="facts">
                <span className="fact">{t('cap.fGoal')} <b>{pct(c.dist.pGoal)}</b></span>
                <span className="fact">{t('cap.fAssist')} <b>{pct(c.dist.pAssist)}</b></span>
                {c.dist.pCS > 0.05 && <span className="fact">{t('cap.fCS')} <b>{pct(c.dist.pCS)}</b></span>}
                <span className="fact">{t('cap.fStart')} <b>{pct(ps?.pStart ?? 0)}</b></span>
                {mode === 'safe'
                  ? <span className="fact">{t('cap.fBlank')} <b>{pct(c.dist.pBlank)}</b></span>
                  : <>
                      <span className="fact">{t('cap.fHaul')} <b>{pct(c.dist.p10plus)}</b></span>
                      <span className={`fact ${others < 40 ? 'good' : others > 120 ? 'bad' : ''}`}>{t('cap.othersCap')} <b>{fmt(Math.min(100, others / 2), 0)}%</b></span>
                    </>}
              </div>
              {ps && i < 3 && <Reasons reasons={ps.reasons.filter((r) => r.key !== 'fixture' && r.key !== 'start')} max={4} />}
            </article>
          );
        })}
      </div>
      <Explain title={t('cap.howTitle')}><p>{t('cap.howRead')}</p><p>{t('cap.howCalc')}</p></Explain>
    </div>
  );
}
