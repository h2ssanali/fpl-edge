import { candidatePool, horizonValue, tryMoves, type Move, type OptimizerInput } from './optimizer';
import { bestXI, type SquadMember } from './squad';
import type { Pos } from './types';

/**
 * "I want these players": up to three at once.
 *
 * We try every way to swap them in, plus one or two extra moves that free up money or a
 * club spot, and then every way to split those moves between this gameweek and the next
 * (a week's wait brings one more free transfer). If they can't all fit, we say who to leave.
 */
export const MAX_WANTED = 3;

export type GroupTiming = 'now' | 'split' | 'later';

export interface GroupOption {
  timing: GroupTiming;
  /** Moves for this gameweek and for the next one. */
  now: Move[];
  next: Move[];
  gain: number; // over the horizon, before hits
  hitCost: number; // both gameweeks together
  net: number;
  bankAfter: number;
  /** Per wanted player: gameweeks (of the horizon) he makes your best XI. */
  starts: { id: number; n: number }[];
}

export interface GroupResult {
  /** partial = they don't all fit, so the options bring `wanted` and leave `left`. */
  status: 'ok' | 'partial' | 'impossible' | 'noSquad';
  wanted: number[];
  left: number[];
  /** Money missing for all of them (tenths of £m); null when the club limit is the problem. */
  shortfall: number | null;
  options: GroupOption[];
  /** They all fit, but you'd expect clearly more points without this one. */
  tip: { leave: number; extra: number } | null;
  horizon: number;
}

const WORTH = 1.5;
const EXTRA_MOVE = 1;
/** Splitting has to beat doing it all now by this much to be worth the wait. */
const WAIT_EDGE = 0.3;
const TOO_FAR = 8;
const MAX_FT = 5;

interface Draft { moves: Move[]; gain: number; bank: number; short: number; over: number }
interface Solved { options: GroupOption[]; shortfall: number | null }

export function planForGroup(input: OptimizerInput, targets: number[], keep: number[] = []): GroupResult {
  const horizon = input.xpts.length;
  const owned = new Set(input.squad.map((m) => m.id));
  const wanted = [...new Set(targets)].slice(0, MAX_WANTED);
  const reachable = wanted.filter((id) => {
    const p = input.players.get(id);
    return !!p && p.canSelect && !p.removed && p.status !== 'u' && !owned.has(id);
  });
  const result = (r: Partial<GroupResult>): GroupResult => ({ status: 'impossible', wanted: [], left: wanted, shortfall: null, options: [], tip: null, horizon, ...r });
  if (!input.squad.length) return result({ status: 'noSquad' });
  if (!reachable.length) return result({});

  const solve = solver(input, new Set(keep));
  const without = (ids: number[], id: number) => ids.filter((x) => x !== id);

  if (reachable.length === wanted.length) {
    const all = solve(wanted);
    if (all.options.length) {
      let tip: GroupResult['tip'] = null;
      if (wanted.length > 1) {
        for (const id of wanted) {
          const rest = solve(without(wanted, id)).options[0];
          const extra = rest ? rest.net - all.options[0].net : 0;
          if (extra >= WORTH && (!tip || extra > tip.extra)) tip = { leave: id, extra };
        }
      }
      return result({ status: 'ok', wanted, left: [], options: all.options, tip });
    }
    // Not all of them: drop as few as possible, and the ones who cost you least.
    let sets = [wanted];
    while (sets[0].length > 1) {
      const seen = new Map<string, number[]>();
      for (const s of sets) for (const id of s) { const rest = without(s, id); seen.set(rest.join(), rest); }
      sets = [...seen.values()];
      const best = sets.map((ids) => ({ ids, options: solve(ids).options })).filter((x) => x.options.length).sort((a, b) => b.options[0].net - a.options[0].net)[0];
      if (best) return result({ status: 'partial', wanted: best.ids, left: wanted.filter((id) => !best.ids.includes(id)), shortfall: all.shortfall, options: best.options });
    }
    return result({ shortfall: all.shortfall });
  }
  // Someone is already owned or can't be bought: plan for the others.
  const rest = planForGroup(input, reachable, keep);
  return { ...rest, status: rest.status === 'ok' ? 'partial' : rest.status, left: wanted.filter((id) => !rest.wanted.includes(id)) };
}

function solver(input: OptimizerInput, kept: Set<number>) {
  const limit = input.teamLimit ?? 3;
  const hit = input.hitCost ?? 4;
  const sellable = input.squad.filter((m) => !kept.has(m.id));
  const base = horizonValue(input.squad, input);
  const pool = helperPool(input);
  const first: OptimizerInput = { ...input, xpts: input.xpts.slice(0, 1) };

  // The same squad comes up through many routes, so score each one once.
  const memo = (inp: OptimizerInput) => {
    const cache = new Map<string, { total: number; perGw: number[] }>();
    return (squad: SquadMember[]) => {
      const key = squad.map((m) => m.id).sort((a, b) => a - b).join();
      let v = cache.get(key);
      if (!v) cache.set(key, v = horizonValue(squad, inp));
      return v;
    };
  };
  const value = memo(input);
  const firstWeek = memo(first);

  const evaluate = (moves: Move[]): Draft | null => {
    const r = tryMoves(input, moves);
    if (!r) return null;
    return { moves, gain: value(r.squad).total - base.total, bank: r.bank, short: Math.max(0, -r.bank), over: Math.max(0, r.maxPerTeam - limit) };
  };

  /** Every way to give each target the place of someone in his position. */
  const swaps = (targets: number[]): Draft[] => {
    let sets: Move[][] = [[]];
    for (const id of targets) {
      const pos = input.players.get(id)!.pos;
      sets = sets.flatMap((s) => sellable.filter((m) => m.pos === pos && !s.some((x) => x.out === m.id)).map((m) => [...s, { out: m.id, in: id }]));
    }
    return sets.map(evaluate).filter((d): d is Draft => !!d);
  };

  /** One more move on top of the most promising drafts, including those that still break a rule. */
  const extend = (from: Draft[], targets: number[], perPos: number): Draft[] => {
    const rank = (d: Draft) => d.gain - d.short * 0.15 - d.over * 3;
    const start = new Set([
      ...[...from].sort((a, b) => rank(b) - rank(a)).slice(0, 16),
      ...[...from].sort((a, b) => a.over - b.over || a.short - b.short).slice(0, 8),
    ]);
    const out = new Map<string, Draft>();
    for (const d of start) {
      for (const m of sellable) {
        if (d.moves.some((x) => x.out === m.id)) continue;
        for (const inn of pool.get(m.pos)!.slice(0, perPos)) {
          if (targets.includes(inn) || d.moves.some((x) => x.in === inn)) continue;
          const moves = [...d.moves, { out: m.id, in: inn }];
          const key = moves.map((x) => `${x.out}>${x.in}`).sort().join();
          if (out.has(key)) continue;
          const next = evaluate(moves);
          if (next) out.set(key, next);
        }
      }
    }
    return [...out.values()];
  };

  /** Every split of these moves over two gameweeks that is legal after each one. */
  const schedule = (d: Draft, targets: number[]): GroupOption[] => {
    const full = (1 << d.moves.length) - 1;
    const final = tryMoves(input, d.moves)!.squad;
    const later = value(final).perGw;
    const out: GroupOption[] = [];
    for (let mask = input.xpts.length > 1 ? 0 : full; mask <= full; mask++) {
      const now = d.moves.filter((_, i) => mask & (1 << i));
      const next = d.moves.filter((_, i) => !(mask & (1 << i)));
      const mid = tryMoves(input, now);
      if (!mid || mid.bank < 0 || mid.maxPerTeam > limit) continue;
      const ftNext = Math.min(MAX_FT, Math.max(0, input.freeTransfers - now.length) + 1);
      const hitCost = (Math.max(0, now.length - input.freeTransfers) + Math.max(0, next.length - ftNext)) * hit;
      const gain = firstWeek(mid.squad).total + later.slice(1).reduce((s, x) => s + x, 0) - base.total;
      out.push({ timing: !next.length ? 'now' : now.length ? 'split' : 'later', now, next, gain, hitCost, net: gain - hitCost, bankAfter: d.bank, starts: targets.map((id) => ({ id, n: 0 })) });
    }
    return out;
  };

  const countStarts = (o: GroupOption): GroupOption => {
    const mid = tryMoves(input, o.now)!.squad;
    const final = tryMoves(input, [...o.now, ...o.next])!.squad;
    const xis = input.xpts.map((m, i) => new Set(bestXI(i ? final : mid, (id) => m.get(id) ?? 0).xi.map((x) => x.id)));
    return { ...o, starts: o.starts.map(({ id }) => ({ id, n: xis.filter((xi) => xi.has(id)).length })) };
  };

  return (targets: number[]): Solved => {
    const stages = [swaps(targets)];
    const legal = (ds: Draft[]) => ds.filter((d) => !d.short && !d.over);
    if (stages[0].length) {
      stages.push(extend(stages[0], targets, 40));
      // A second helper only when nothing simpler works, or when two weeks of free transfers cover it.
      const n = targets.length;
      if (!stages.some((s) => legal(s).length) || input.freeTransfers + 1 >= n + 2) stages.push(extend(stages[1], targets, 25));
    }
    const plans = stages.flatMap((s) => legal(s).sort((a, b) => b.gain - a.gain).slice(0, 40)).flatMap((d) => schedule(d, targets));
    if (!plans.length) {
      const short = stages.flat().filter((d) => !d.over && d.short).map((d) => d.short);
      return { options: [], shortfall: short.length ? Math.min(...short) : null };
    }

    const score = (o: GroupOption) => o.net - EXTRA_MOVE * (o.now.length + o.next.length - targets.length) + (o.timing === 'now' ? WAIT_EDGE : 0);
    plans.sort((a, b) => score(b) - score(a));
    const best = plans[0];
    const options = [best];
    const add = (o: GroupOption | undefined) => {
      if (o && options.length < 3 && o.net >= best.net - TOO_FAR && !options.includes(o)) options.push(o);
    };
    // The other ways worth knowing: no hit at all, and the other timings.
    if (best.hitCost) add(plans.find((o) => !o.hitCost));
    for (const timing of ['now', 'split', 'later'] as const) if (!options.some((o) => o.timing === timing)) add(plans.find((o) => o.timing === timing));
    return { options: options.map(countStarts), shortfall: null };
  };
}

/** The usual candidates, plus the cheapest players in each position: they are what frees up money. */
function helperPool(input: OptimizerInput): Map<Pos, number[]> {
  const pool = candidatePool(input);
  const owned = new Set(input.squad.map((m) => m.id));
  const total = (id: number) => input.xpts.reduce((s, m) => s + (m.get(id) ?? 0), 0);
  for (const pos of [1, 2, 3, 4] as Pos[]) {
    const cheap = [...input.players.values()]
      .filter((p) => p.pos === pos && p.canSelect && !p.removed && p.status !== 'u' && !owned.has(p.id) && !input.exclude?.has(p.id))
      .sort((a, b) => a.cost - b.cost || total(b.id) - total(a.id))
      .slice(0, 6).map((p) => p.id);
    pool.set(pos, [...new Set([...cheap, ...(pool.get(pos) ?? [])])]);
  }
  return pool;
}
