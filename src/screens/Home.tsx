import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Countdown, Empty, MiniShirt, PName, useDate, usePlayer } from '../components/ui';
import { CountUp, DistChart } from '../components/viz';
import { IconArrowDown, IconArrowUp, IconBack } from '../components/icons';
import { RankCard } from '../components/MyRank';
import { freePlans, MIN_GAIN } from '../engine/optimizer';
import { PlayerSearch } from '../components/PlayerSearch';
import { liveGw } from '../data/live';

/** One line of the gameweek to-do list: what to do, the short answer, and a link to the full page. */
function Todo({ n, href, label, note, side, children }: { n: number; href: string; label: string; note?: ReactNode; side?: ReactNode; children: ReactNode }) {
  return (
    <a href={href} className="todo">
      <span className="todo-n num" aria-hidden>{n}</span>
      <div className="grow">
        <div className="row between small muted"><span>{label}</span>{note && <span>{note}</span>}</div>
        {children}
      </div>
      {side && <div style={{ textAlign: 'end', flex: 'none' }}>{side}</div>}
      <IconBack className="go-ico" />
    </a>
  );
}

export function Home() {
  const { t, fmt } = useI18n();
  const { analysis: a, phase2, raw } = useStore();
  const pl = usePlayer();
  const when = useDate();
  if (!a || !raw) return null;
  const me = a.me;
  const cap = me?.captains.find((c) => c.id === me.edge.captain) ?? me?.captains[0];
  const topPlan = phase2 && me ? freePlans(phase2.plans, me.ft)[0] : undefined;
  const worth = topPlan && topPlan.net >= MIN_GAIN;
  const fxText = (id: number) => (a.players[id]?.fx ?? []).map((f) => `${pl.teamShort(f.opp)} (${t(f.home ? 'H' : 'A')})`).join(' + ') || t('r.blank');
  const flagged = (me?.edge.xi ?? []).filter(pl.flagged);
  const chips = (phase2?.chips ?? []).filter((c) => c.available && c.best).sort((x, y) => x.best!.gw - y.best!.gw);
  // A gameweek is under way: its deadline passed and FPL hasn't finalised it yet.
  const lg = liveGw(raw.core.events);
  const live = lg && !lg.dataChecked ? lg : null;
  const report = phase2?.report;
  const past = report && phase2?.backtest?.gws.find((g) => g.gw === report.gw);
  const signed = (x: number) => `${x > 0 ? '\u200E+' : '\u200E'}${fmt(x, 0)}`;
  return (
    <div className="stack">
      <section className="scoreboard" aria-label={t('deadline')}>
        <div className="sb-top">
          <span><span className="live-dot" />{t('home.closes', { gw: a.gw })}</span>
          {a.deadline && <span>{when(a.deadline, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}</span>}
        </div>
        <Countdown deadline={a.deadline} />
        {me && (
          <div className="small" style={{ marginTop: 8, textAlign: 'center' }}>
            <a href="#/more/settings" className="muted" style={{ textDecoration: 'none' }}>{t('team.title')}: <bdi dir="ltr">{me.name}</bdi> · <span className="accent-text">{t('team.change')}</span></a>
          </div>
        )}
      </section>

      {live && (
        <a href="#/live" className="card accent plain" style={{ padding: '12px 14px' }}>
          <div className="row between">
            <b><span className="live-dot" />{t('lv.homeTitle', { gw: live.id })}</b>
            <span className="card-link">{t('lv.homeCta')}</span>
          </div>
          <div className="small muted">{t('lv.homeSub')}</div>
        </a>
      )}

      {me ? (
        <section className="card accent glass" style={{ paddingBottom: 6 }}>
          <h2 className="display" style={{ fontSize: '1.2rem', margin: 0 }}>{t('do.title', { gw: a.gw })}</h2>
          <div className="list" style={{ marginTop: 4 }}>
            <Todo n={1} href="#/transfers" label={t('do.transfer')}
              note={worth && <><b className="num good" style={{ fontSize: '1.1rem' }}>&lrm;+{fmt(topPlan.net)}</b> {t('do.pts6')}</>}>
              {!phase2 ? <div className="skeleton" style={{ height: 26, marginTop: 4 }} /> : worth ? topPlan.moves.map((m) => (
                <div key={m.out} className="move" style={{ fontWeight: 600 }}>
                  <IconArrowDown width={16} className="out" /><span className="out"><PName id={m.out} /></span>
                  <IconArrowUp width={16} className="in" /><span className="in"><PName id={m.in} /></span>
                </div>
              )) : <div style={{ fontWeight: 600 }}>{t('home.noTransfer')}</div>}
            </Todo>
            <Todo n={2} href="#/captain" label={t('do.captain')}
              side={cap && <><CountUp value={cap.capDist.mean} decimals={1} className="mid-num accent-text" /><div className="tiny muted">{t('do.ptsX2')}</div></>}>
              {cap ? (
                <div className="row" style={{ gap: 8 }}>
                  <MiniShirt id={cap.id} />
                  <div style={{ minWidth: 0 }}><div className="name"><PName id={cap.id} /></div><div className="sub">{t('home.vs', { fx: fxText(cap.id) })}</div></div>
                </div>
              ) : '—'}
            </Todo>
            <Todo n={3} href="#/more/deadline" label={t('do.check')}>
              {flagged.length
                ? <div style={{ fontWeight: 600 }} className="warn">{t('do.flagged')} {flagged.map((id, i) => <span key={id}>{i > 0 && '، '}<PName id={id} /></span>)}</div>
                : <div style={{ fontWeight: 600 }}>{t('do.clear')}</div>}
            </Todo>
            <Todo n={4} href="#/more/chips" label={t('do.chips')}>
              {!phase2 ? <div className="skeleton" style={{ height: 22, marginTop: 4 }} /> : chips.length ? (
                <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                  {chips.map((c) => <span key={c.chip} className={`pill ${c.best!.gw === a.gw ? 'accent' : ''}`}><bdi dir="ltr">{t(`ch.${c.chip}`)}</bdi>: {t('gwShort')}<span className="num">{c.best!.gw}</span></span>)}
                  {new Set(chips.map((c) => c.best!.gw)).size < chips.length && <div className="tiny muted">{t('do.chipOne')}</div>}
                </div>
              ) : <div style={{ fontWeight: 600 }}>{t('do.noChips')}</div>}
            </Todo>
          </div>
        </section>
      ) : <Empty>{t('tr.noSquad')}</Empty>}

      {me && (
        <a href="#/transfers?go=plan" className="small muted" style={{ textDecoration: 'none', padding: '0 4px' }}>
          {me.recorded ? t('rec.homeDone', { n: me.recorded.ins.length }) : t('rec.homeHint')} <span className="accent-text">{t(me.recorded ? 'rec.edit' : 'rec.homeHintLink')}</span>
        </a>
      )}

      <PlayerSearch />

      {me && (
        <div className="card">
          <div className="card-label">{t('home.squadGw', { gw: a.gw })}</div>
          <div className="row between" style={{ alignItems: 'baseline', marginTop: 6 }}>
            <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
              <CountUp value={me.squadDist.mean} decimals={0} className="big-num" />
              <span className="small muted">{t('points')}</span>
            </div>
            <div className="small muted">{t('home.squadRange', { low: fmt(me.squadDist.p10, 0), high: fmt(me.squadDist.p90, 0) })}</div>
          </div>
          <DistChart dist={me.squadDist} height={40} compact />
        </div>
      )}

      <RankCard />

      {report && (
        <div className="card">
          <a href="#/more/report" className="plain">
            <div className="card-head"><span className="card-label">{t('home.report', { gw: report.gw })}</span><span className="card-link">{t('home.seeAll')}</span></div>
            <div className="row between">
              <div><div className="big-num">{report.points}</div><div className="tiny muted">{t('points')}</div></div>
              <div style={{ textAlign: 'end' }} className="small">
                <div className={report.points >= report.avg ? 'good' : 'bad'}>{t('rp.vsAvg')}: <bdi dir="ltr" className="num">{signed(report.points - report.avg)}</bdi></div>
                {report.top10k != null && <div className={report.points >= report.top10k ? 'good' : 'bad'}>{t('rp.vsTop')}: <bdi dir="ltr" className="num">{signed(report.points - report.top10k)}</bdi></div>}
              </div>
            </div>
          </a>
          {past && (
            <a href="#/more/hindsight" className="plain row between small" style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <span>{t('home.weSaid', { exp: fmt(past.expected, 0), act: past.yours })}</span><span className="card-link">{t('more.hindsight')}</span>
            </a>
          )}
        </div>
      )}

      <div>
        <h2 className="section-title" style={{ marginTop: 6 }}>{t('home.quick')}</h2>
        <div className="grid-2">
          <a href="#/more/want" className="btn">{t('more.want')}</a>
          <a href="#/compare" className="btn">{t('more.compare')}</a>
          <a href="#/league?tab=eo" className="btn">{t('lg.eo')}</a>
          <a href="#/more/story" className="btn">{t('more.story')}</a>
        </div>
      </div>
      <p className="tiny muted" style={{ margin: '4px 2px 0', textAlign: 'center' }}>
        {t('updated')}: {when(raw.meta.updated, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} · <a href="#/more/method">{t('method.title')}</a>
      </p>
    </div>
  );
}
