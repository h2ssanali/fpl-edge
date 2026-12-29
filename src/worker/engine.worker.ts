/// <reference lib="webworker" />
import { Analyzer, type RawData } from '../engine/analyze';

// The whole engine runs here so 10,000-sim Monte Carlo never blocks the UI.
let az: Analyzer | null = null;

type Msg =
  | { id: number; type: 'init'; payload: { raw: RawData; leagueId?: number } }
  | { id: number; type: 'optimize'; payload: { horizon: number; maxMoves: number; exclude?: number[] } }
  | { id: number; type: 'impacts'; payload: { dial: number; horizon?: number } }
  | { id: number; type: 'dream'; payload: { budget: number; horizon: number } }
  | { id: number; type: 'wildcard'; payload: { locked: number[]; excluded: number[]; horizon: number; seed?: number; avoid?: number[] } }
  | { id: number; type: 'freehit'; payload: { gw: number; locked: number[]; excluded: number[]; seed?: number; avoid?: number[] } }
  | { id: number; type: 'target'; payload: { playerId: number; keep: number[] } }
  | { id: number; type: 'group'; payload: { playerIds: number[]; keep: number[] } }
  | { id: number; type: 'swing'; payload: { playerId: number } }
  | { id: number; type: 'squadDist'; payload: { xi: number[]; bench: number[]; captain: number; vice: number; chip?: 'bboost' | '3xc' | null } };

const post = (id: number, kind: string, data: unknown) => (self as unknown as Worker).postMessage({ id, kind, data });

self.onmessage = (e: MessageEvent<Msg>) => {
  const { id, type } = e.data;
  try {
    if (type === 'init') {
      const mine = new Analyzer(e.data.payload.raw, { leagueId: e.data.payload.leagueId });
      az = mine;
      post(id, 'phase1', mine.phase1());
      // Phase 2 takes seconds, so it runs in slices with gaps: a request from the open screen
      // is answered in between instead of waiting for all of it.
      const steps = mine.phase2Steps();
      const slice = () => {
        if (az !== mine) return; // a newer squad replaced this one
        try {
          const s = steps.next();
          if (s.done) post(id, 'phase2', { phase2: s.value, rivals: mine.analysis?.league?.rivals ?? [] });
          else setTimeout(slice, 20);
        } catch (err) { post(id, 'error', String((err as Error)?.stack || err)); }
      };
      setTimeout(slice, 250);
      return;
    }
    if (!az) throw new Error('engine not initialised');
    switch (type) {
      case 'optimize': {
        const { horizon, maxMoves, exclude } = e.data.payload;
        post(id, 'result', az.optimize(horizon, maxMoves, exclude ?? []));
        break;
      }
      case 'impacts': {
        const opt = az.optimize(e.data.payload.horizon ?? 6, 2);
        const plans = [...(opt.plans[0] ?? []).slice(0, 10), ...(opt.plans[1] ?? []).slice(0, 6)];
        post(id, 'result', az.moveImpacts(plans, e.data.payload.dial));
        break;
      }
      case 'wildcard': {
        const p = e.data.payload;
        post(id, 'result', az.wildcard(p.locked, p.excluded, p.horizon, p.seed, p.avoid));
        break;
      }
      case 'freehit': {
        const p = e.data.payload;
        post(id, 'result', az.freehit(p.gw, p.locked, p.excluded, p.seed, p.avoid));
        break;
      }
      case 'dream':
        post(id, 'result', az.dream(e.data.payload.budget, e.data.payload.horizon));
        break;
      case 'target':
        post(id, 'result', az.target(e.data.payload.playerId, e.data.payload.keep));
        break;
      case 'group':
        post(id, 'result', az.group(e.data.payload.playerIds, e.data.payload.keep));
        break;
      case 'swing':
        post(id, 'result', az.swing(e.data.payload.playerId));
        break;
      case 'squadDist': {
        const p = e.data.payload;
        post(id, 'result', az.squadDistribution(p.xi, p.bench, p.captain, p.vice, p.chip ?? null));
        break;
      }
    }
  } catch (err) {
    post(id, 'error', String((err as Error)?.stack || err));
  }
};
