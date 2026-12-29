import type { LiveRow } from './types';
import { clamp } from './math';

/**
 * "Is it real, or was it one match?" The question a careful manager asks before buying.
 *
 * Reads a player's last six team gameweeks and separates repeatable output (minutes,
 * chances, returns spread over several games) from a single big day. Replaying GW5-17 of
 * 2026/27, players whose recent points came mostly from one match went on to create about
 * 20% fewer chances than their averages promised, so the projection damps them.
 */
export type EvidenceTag = 'steady' | 'due' | 'hot' | 'oneMatch' | 'fewMinutes' | 'none';

export interface Evidence {
  points: number[]; // last six team gameweeks, most recent first
  minutes: number;
  returns: number; // goals + assists
  xgi: number; // expected goals + assists over the same games
  bestShare: number; // share of those points that came from the best single game
  oneMatch: number; // 0 = spread out, 1 = it was all one match
  tag: EvidenceTag;
}

export const EVIDENCE_GWS = 6;
/** How much of the attacking and bonus rate is removed when it was all one match. */
export const ONE_MATCH_DAMP = 0.25;

/** `rows`: one entry per team gameweek, most recent first (undefined = not in the squad). */
export function readEvidence(rows: (LiveRow | undefined)[]): Evidence {
  const recent = rows.slice(0, EVIDENCE_GWS);
  const points = recent.map((r) => r?.pts ?? 0);
  const total = points.reduce((s, x) => s + x, 0);
  let minutes = 0, returns = 0, xgi = 0;
  for (const r of recent) {
    if (!r) continue;
    minutes += r.mins;
    returns += r.g + r.a;
    xgi += r.xg + r.xa;
  }
  const enough = recent.length >= 4;
  const bestShare = total > 0 ? Math.max(...points) / total : 0;
  const oneMatch = enough && returns > 0 ? clamp((bestShare - 0.4) / 0.2, 0, 1) : 0;

  let tag: EvidenceTag = 'none';
  if (enough) {
    if (minutes < recent.length * 45) tag = 'fewMinutes';
    else if (oneMatch >= 0.5) tag = 'oneMatch';
    else if (returns - xgi >= 2) tag = 'hot';
    else if (xgi - returns >= 1.2) tag = 'due';
    else if (minutes >= recent.length * 70 && points.filter((x) => x >= 5).length >= recent.length / 2) tag = 'steady';
  }
  return { points, minutes, returns, xgi, bestShare, oneMatch, tag };
}
