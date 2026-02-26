/**
 * Smart Placement Engine
 *
 * Instead of randomly generating millions of UUIDs, this engine
 * directly places a hex string into a UUIDv4 template at the optimal
 * position, working around the version (pos 12 = '4') and variant
 * (pos 16 = 8/9/a/b) constraints.
 *
 * Strategy:
 * 1. Try every possible starting position (0 through 32-len)
 * 2. At each position, check for conflicts with version/variant
 * 3. Score each placement by how many chars match vs conflict
 * 4. Return all valid placements ranked by quality
 */

import {
  VERSION_POS, VARIANT_POS, VERSION_CHAR, VARIANT_CHARS,
  buildUUIDHex, formatUUID,
} from './uuid.js';

/**
 * A single placement result.
 * @typedef {Object} Placement
 * @property {number} position - Start position in 32-char hex string
 * @property {string} uuid - The resulting formatted UUID
 * @property {string} hex32 - The 32-char hex string
 * @property {number} matchedChars - Number of target chars successfully placed
 * @property {number} totalChars - Total characters in the target
 * @property {number} conflicts - Number of positions that conflicted
 * @property {string[]} conflictDetails - Details about each conflict
 * @property {number} score - 0-1 quality score
 */

/**
 * Try placing a hex string at a specific position in a UUID template.
 *
 * @param {string} hexTarget - The hex string to place (lowercase, may contain '?')
 * @param {number} startPos - Starting position in the 32-char hex (0-31)
 * @returns {Placement|null} Placement result or null if completely invalid
 */
export function tryPlacement(hexTarget, startPos) {
  if (startPos < 0 || startPos + hexTarget.length > 32) {
    return null;
  }

  const template = new Array(32).fill(null);
  let matched = 0;
  let conflicts = 0;
  const conflictDetails = [];

  for (let i = 0; i < hexTarget.length; i++) {
    const pos = startPos + i;
    const ch = hexTarget[i];

    // Skip wildcards / unconvertible chars
    if (ch === '?') continue;

    if (pos === VERSION_POS) {
      // Must be '4' at version position
      if (ch === VERSION_CHAR) {
        template[pos] = VERSION_CHAR;
        matched++;
      } else {
        conflicts++;
        conflictDetails.push(`Position ${pos}: need '4' (version), target has '${ch}'`);
        // We'll place '4' here anyway (required) — the target char is lost
      }
    } else if (pos === VARIANT_POS) {
      // Must be 8/9/a/b at variant position
      if (VARIANT_CHARS.includes(ch)) {
        template[pos] = ch;
        matched++;
      } else {
        conflicts++;
        conflictDetails.push(`Position ${pos}: need 8/9/a/b (variant), target has '${ch}'`);
        // Will use a valid variant char
      }
    } else {
      // Free position — place the target char directly
      template[pos] = ch;
      matched++;
    }
  }

  const hex32 = buildUUIDHex(template);
  const uuid = formatUUID(hex32);
  const totalChars = hexTarget.replace(/\?/g, '').length;
  const score = totalChars > 0 ? matched / totalChars : 0;

  return {
    position: startPos,
    uuid,
    hex32,
    matchedChars: matched,
    totalChars,
    conflicts,
    conflictDetails,
    score,
  };
}

/**
 * Find all possible placements for a hex target in a UUID, ranked by quality.
 *
 * @param {string} hexTarget - Hex string to place (from leet converter)
 * @param {Object} [options] - Options
 * @param {number} [options.minScore=0] - Minimum score threshold (0-1)
 * @param {number} [options.topN=10] - Max placements to return
 * @returns {Placement[]} Array of placements sorted by score descending
 */
export function findBestPlacements(hexTarget, options = {}) {
  const { minScore = 0, topN = 10 } = options;
  const target = hexTarget.toLowerCase();
  const placements = [];

  // Try every valid starting position
  for (let start = 0; start <= 32 - target.length; start++) {
    const placement = tryPlacement(target, start);
    if (placement && placement.score >= minScore) {
      placements.push(placement);
    }
  }

  // Sort by score desc, then by position (prefer earlier placement for readability)
  placements.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.position - b.position;
  });

  return placements.slice(0, topN);
}

/**
 * Generate the single best vanity UUID for a hex target.
 * This is the primary "instant result" function.
 *
 * @param {string} hexTarget - Hex string to embed
 * @returns {Placement} The best possible placement
 */
export function bestPlacement(hexTarget) {
  const results = findBestPlacements(hexTarget, { topN: 1 });
  if (results.length > 0) return results[0];

  // If the hex target is longer than 32, we can't fit it in a single UUID.
  // Try truncating and placing the longest prefix that fits.
  const truncated = hexTarget.slice(0, 32).toLowerCase();
  const fallback = tryPlacement(truncated, 0);
  return fallback;
}

/**
 * Advanced: Try to place a hex target spanning across the UUID,
 * splitting around version and variant positions. Generates multiple
 * UUIDs if the string is too long for one, or tries to maximize
 * the amount of the string visible in a single UUID.
 *
 * For strings longer than 30 chars (the max free positions in a UUID),
 * this function reports what percentage can be embedded.
 *
 * @param {string} hexTarget - The full hex target string
 * @returns {{
 *   bestSingle: Placement,
 *   allPlacements: Placement[],
 *   hexTarget: string,
 *   maxPossibleMatch: number,
 *   recommendation: string
 * }}
 */
export function analyzeTarget(hexTarget) {
  const target = hexTarget.toLowerCase().replace(/\?/g, '');

  // Maximum possible match is constrained by UUID free positions (30)
  // and possible lucky alignment with version/variant positions
  const maxFree = 30; // 32 - 2 constrained positions
  let maxPossible = Math.min(target.length, 32);

  // Check if the target naturally has '4' and a variant char
  // at the right relative positions — could match even the constrained spots
  // This gives extra match capacity in lucky cases

  const allPlacements = findBestPlacements(target, { topN: 20, minScore: 0 });
  const bestSingle = allPlacements.length > 0 ? allPlacements[0] : null;

  let recommendation;
  if (!bestSingle || target.length === 0) {
    recommendation = 'No valid hex target to place. Check your input string.';
  } else if (bestSingle.score === 1.0) {
    recommendation = 'Perfect match! Your vanity string fits cleanly in this UUID.';
  } else if (bestSingle.score >= 0.8) {
    recommendation = `Great match (${Math.round(bestSingle.score * 100)}%). Only ${bestSingle.conflicts} character(s) conflict with UUID structure.`;
  } else if (bestSingle.score >= 0.5) {
    recommendation = `Decent match (${Math.round(bestSingle.score * 100)}%). Some characters conflict with required UUID positions.`;
  } else if (target.length > 30) {
    recommendation = `Your target (${target.length} hex chars) exceeds the 30 free positions in a UUID. Best achievable: ${bestSingle.matchedChars}/${bestSingle.totalChars} chars.`;
  } else {
    recommendation = `Low match (${Math.round(bestSingle.score * 100)}%). Consider a shorter or different vanity string.`;
  }

  return {
    bestSingle,
    allPlacements,
    hexTarget: target,
    maxPossibleMatch: maxPossible,
    recommendation,
  };
}
