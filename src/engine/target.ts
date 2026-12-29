import { candidatePool, horizonValue, optimizeTransfers, planKey, tryMoves, type Move, type OptimizerInput, type Plan } from './optimizer';
import { bestXI, type SquadMember } from './squad';

/**
 * "I want this player": the user names him, we find the best way to fit him in.
 *
 * Every plan includes the wanted player. One move is a straight swap; when he's too
 * expensive (or his club is full) we look for a second or third move that makes room,
 * and only keep it if it pays for itself. We also say honestly when he isn't worth it.
 */
export type TargetStatus = 'ok' | 'owned' | 'unavailable' | 'impossible' | 'noSquad';
export type TargetVerdict = 'great' | 'good' | 'luxury' | 'bad';
export type TargetKind = 'best' | 'simple' | 'noHit' | 'alt';

export interface TargetOption {
  kind: TargetKind;
  plan: Plan;
  /** Gameweeks (of the horizon) he makes your best XI / wears the armband. */
  startsIn: number;
  captainIn: number;
  /** Net gain if you make the same moves one gameweek later. */
  waitNet: number;
  /** True when the other moves are what makes him affordable; false = a free bonus upgrade. */
  makesRoom: boolean;
  timing: 'now' | 'wait';
}

export interface TargetResult {
  status: TargetStatus;
  options: TargetOption[];
  verdict: TargetVerdict | null;
  /** Points you give up against the best use of the same transfers without him (0 = none). */
  cost: number;
  /** A same-position player who gives clearly more in the same slot for the money you have. */
  better: { id: number; extra: number } | null;
  /** How far short of the money you are when no plan works (tenths of £m). */
  shortfall: number | null;
  horizon: number;
}

/** Points a plan must add before it's worth calling a real improvement. */
const WORTH = 1.5;
/** An extra move has to earn its keep. */
const EXTRA_MOVE = 1;
/** Up to this much worse than the ideal transfers still counts as a sensible choice. */
const SENSIBLE_COST = 4;
/** Alternatives this far behind the best route aren't worth showing. */
const TOO_FAR = 6;
const MAX_FT = 5;

export function planForPlayer(input: OptimizerInput, target: number, keep: number[] = []): TargetResult {
  const horizon = input.xpts.length;
  const none = (status: TargetStatus, shortfall: number | null = null): TargetResult => ({ status, options: [], verdict: null, cost: 0, better: null, shortfall, horizon });
  const p = input.players.get(target);
  if (!input.squad.length) return none('noSquad');
  if (input.squad.some((m) => m.id === target)) return none('owned');
  if (!p || !p.canSelect || p.removed || p.status === 'u') return none('unavailable');

  const limit = input.teamLimit ?? 3;
  const hit = input.hitCost ?? 4;
  const kept = new Set(keep);
  const sellable = input.squad.filter((m) => !kept.has(m.id));
  const base = horizonValue(input.squad, input);
  const pool = candidatePool(input);

  interface Draft { plan: Plan; valid: boolean; short: number; rank: number }
  const evaluate = (moves: Move[]): Draft | null => {
    const r = tryMoves(input, moves);
    if (!r) return null;
    const v = horizonValue(r.squad, input);
    const gain = v.total - base.total;
    const hitCost = Math.max(0, moves.length - input.freeTransfers) * hit;
    const short = Math.max(0, -r.bank);
    const over = Math.max(0, r.maxPerTeam - limit);
    return {
      plan: { moves, gain, hitCost, net: gain - hitCost, bankAfter: r.bank, perGw: v.perGw.map((x, i) => x - base.perGw[i]) },
      valid: short === 0 && over === 0, short,
      // Drafts that still break a rule stay in the search, ordered by how fixable they are.
      rank: gain - short * 0.15 - over * 3,
    };
  };
  const extend = (from: Draft[], perPos: number): Draft[] => {
    const out = new Map<string, Draft>();
    for (const d of from) {
      const outs = new Set(d.plan.moves.map((m) => m.out));
      const ins = new Set(d.plan.moves.map((m) => m.in));
      for (const m of sellable) {
        if (outs.has(m.id)) continue;
        for (const inn of (pool.get(m.pos) ?? []).slice(0, perPos)) {
          if (ins.has(inn)) continue;
          const moves = [...d.plan.moves, { out: m.id, in: inn }];
          const key = planKey(moves);
          if (out.has(key)) continue;
          const next = evaluate(moves);
          if (next) out.set(key, next);
        }
      }
    }
    return [...out.values()].sort((a, b) => b.rank - a.rank);
  };

  const one = sellable.filter((m) => m.pos === p.pos).map((m) => evaluate([{ out: m.id, in: target }])).filter((d): d is Draft => !!d).sort((a, b) => b.rank - a.rank);
  if (!one.length) return none('impossible');
  const two = extend(one, 45);
  const byNet = (ds: Draft[]) => ds.filter((d) => d.valid).map((d) => d.plan).sort((a, b) => b.net - a.net);
  const plans = [byNet(one), byNet(two)];
  // A third move only when nothing simpler works, or when it would be free anyway.
  let three: Draft[] = [];
  if ((!plans[0].length && !plans[1].length) || input.freeTransfers >= 3) {
    three = extend(two.slice(0, 20), 25);
    plans.push(byNet(three));
  }

  let best: Plan | undefined;
  for (const list of plans) if (list[0] && (!best || list[0].net >= best.net + EXTRA_MOVE)) best = list[0];
  if (!best) return none('impossible', Math.min(...[...one, ...two, ...three].map((d) => d.short).filter((x) => x > 0), Infinity) || null);

  const describe = (kind: TargetKind, plan: Plan): TargetOption => {
    const squad = tryMoves(input, plan.moves)!.squad;
    let startsIn = 0, captainIn = 0;
    for (const m of input.xpts) {
      const r = bestXI(squad, (id) => m.get(id) ?? 0);
      if (r.xi.some((x) => x.id === target)) startsIn++;
      if (r.captain?.id === target) captainIn++;
    }
    const waitHit = Math.max(0, plan.moves.length - Math.min(MAX_FT, input.freeTransfers + 1)) * hit;
    const waitNet = plan.gain - (plan.perGw[0] ?? 0) - waitHit;
    const own = tryMoves(input, plan.moves.filter((m) => m.in === target))!;
    const makesRoom = plan.moves.length > 1 && (own.bank < 0 || own.maxPerTeam > limit);
    return { kind, plan, startsIn, captainIn, waitNet, makesRoom, timing: horizon > 1 && waitNet > plan.net + 0.3 ? 'wait' : 'now' };
  };

  const options = [describe('best', best)];
  const used = new Set([planKey(best.moves)]);
  const add = (kind: TargetKind, plan: Plan | undefined) => {
    if (!plan || options.length >= 3 || plan.net < best!.net - TOO_FAR || used.has(planKey(plan.moves))) return;
    used.add(planKey(plan.moves));
    options.push(describe(kind, plan));
  };
  add('simple', plans[0][0]);
  if (best.hitCost > 0) add('noHit', plans.flat().filter((x) => x.hitCost === 0).sort((a, b) => b.net - a.net)[0]);
  // Otherwise: a genuinely different route, where someone else makes way for him.
  const outFor = (x: Plan) => x.moves.find((m) => m.in === target)!.out;
  add('alt', plans.flat().filter((x) => outFor(x) !== outFor(best) && x.net > best.net - 4).sort((a, b) => b.net - a.net)[0]);

  const better = betterInSlot(input, base.total, best, target, pool.get(p.pos) ?? []);
  const free = optimizeTransfers({ ...input, squad: input.squad, exclude: new Set([...(input.exclude ?? []), target]), maxMoves: Math.min(2, best.moves.length), candidatesPerPos: 15, beam: 10 });
  const refNet = Math.max(0, ...free.plans.map((l) => l[0]?.net ?? 0));
  // Judge the player, not the helpful moves around him: compare with the same transfers without him.
  const cost = Math.max(0, refNet - best.net);
  const verdict: TargetVerdict = best.net <= -WORTH ? 'bad'
    : best.net < WORTH || cost > SENSIBLE_COST || options[0].startsIn < horizon / 3 ? 'luxury'
      : cost <= 1 ? 'great' : 'good';
  return { status: 'ok', options, verdict, cost, better, shortfall: null, horizon };
}

/** Same outgoing player and same supporting moves: does someone else fill the slot better? */
function betterInSlot(input: OptimizerInput, base: number, best: Plan, target: number, candidates: number[]): TargetResult['better'] {
  let top: TargetResult['better'] = null;
  const taken = new Set(best.moves.map((m) => m.in));
  for (const id of candidates) {
    if (taken.has(id)) continue;
    const r = tryMoves(input, best.moves.map((m) => (m.in === target ? { ...m, in: id } : m)));
    if (!r || r.bank < 0 || r.maxPerTeam > (input.teamLimit ?? 3)) continue;
    const extra = horizonValue(r.squad as SquadMember[], input).total - base - best.gain;
    if (extra >= WORTH && (!top || extra > top.extra)) top = { id, extra };
  }
  return top;
}
