/**
 * Scoring Engine
 *
 * Evaluates UUIDs against a target vanity string using multiple criteria:
 * - Exact substring match (highest value)
 * - Character overlap at aligned positions
 * - Visual similarity (leet readability)
 * - Position preference (beginning/end more visible than middle)
 */

import { stripDashes, DASH_POSITIONS } from './uuid.js';

/**
 * Detailed score breakdown for a UUID against a target.
 * @typedef {Object} ScoreResult
 * @property {number} total - Overall score 0-100
 * @property {number} substringScore - Score for longest exact substring match
 * @property {number} positionScore - Bonus for placement at visible positions
 * @property {number} charMatchScore - Character-level match score
 * @property {string} highlightedUUID - UUID with matched portions marked
 * @property {number} matchStart - Start of best match in formatted UUID
 * @property {number} matchEnd - End of best match in formatted UUID
 * @property {string} matchedSubstring - The matched portion of the UUID
 */

/**
 * Find the longest substring of the target that appears in the UUID hex.
 *
 * @param {string} uuidHex - 32-char hex string (no dashes)
 * @param {string} targetHex - Target hex string to find
 * @returns {{start: number, length: number, substring: string}}
 */
export function findLongestMatch(uuidHex, targetHex) {
  const uuid = uuidHex.toLowerCase();
  const target = targetHex.toLowerCase().replace(/\?/g, '');

  let bestStart = -1;
  let bestLength = 0;

  // Try to find the full target first, then progressively shorter substrings
  for (let len = target.length; len >= 1; len--) {
    for (let offset = 0; offset <= target.length - len; offset++) {
      const sub = target.slice(offset, offset + len);
      const idx = uuid.indexOf(sub);
      if (idx !== -1 && len > bestLength) {
        bestStart = idx;
        bestLength = len;
        break; // Found match of this length, no need to check other offsets
      }
    }
    if (bestLength > 0 && bestLength >= len) break;
  }

  return {
    start: bestStart,
    length: bestLength,
    substring: bestStart >= 0 ? uuid.slice(bestStart, bestStart + bestLength) : '',
  };
}

/**
 * Score a UUID against a target hex string.
 *
 * @param {string} uuid - Formatted UUID (36 chars with dashes)
 * @param {string} targetHex - Target hex string (from leet converter)
 * @returns {ScoreResult}
 */
export function scoreUUID(uuid, targetHex) {
  const uuidHex = stripDashes(uuid).toLowerCase();
  const target = targetHex.toLowerCase().replace(/\?/g, '');

  if (target.length === 0) {
    return {
      total: 0,
      substringScore: 0,
      positionScore: 0,
      charMatchScore: 0,
      highlightedUUID: uuid,
      matchStart: -1,
      matchEnd: -1,
      matchedSubstring: '',
    };
  }

  // 1. Substring match (60% weight)
  const match = findLongestMatch(uuidHex, target);
  const substringScore = (match.length / target.length) * 60;

  // 2. Position bonus (20% weight)
  // Prefer placements at the very start or very end (most visible in logs)
  let positionScore = 0;
  if (match.start >= 0) {
    if (match.start === 0) {
      positionScore = 20; // Maximum — starts at the very beginning
    } else if (match.start + match.length === 32) {
      positionScore = 18; // Near max — at the very end
    } else if (match.start <= 4) {
      positionScore = 15; // Good — in the first section
    } else if (match.start + match.length >= 28) {
      positionScore = 13; // Good — in the last section
    } else {
      // Middle positions get less bonus
      positionScore = 5;
    }
    // Scale by match quality
    positionScore *= (match.length / target.length);
  }

  // 3. Character-level match anywhere (20% weight)
  // Count how many target chars appear in the UUID at all
  let charMatches = 0;
  const uuidCharCounts = {};
  for (const ch of uuidHex) {
    uuidCharCounts[ch] = (uuidCharCounts[ch] || 0) + 1;
  }
  const targetCharCounts = {};
  for (const ch of target) {
    targetCharCounts[ch] = (targetCharCounts[ch] || 0) + 1;
  }
  for (const [ch, count] of Object.entries(targetCharCounts)) {
    charMatches += Math.min(count, uuidCharCounts[ch] || 0);
  }
  const charMatchScore = (charMatches / target.length) * 20;

  // Total
  const total = Math.min(100, substringScore + positionScore + charMatchScore);

  // Build highlighted UUID
  const highlightedUUID = buildHighlightedUUID(uuid, uuidHex, match);

  // Convert hex positions to formatted positions for matchStart/matchEnd
  let matchStart = -1;
  let matchEnd = -1;
  if (match.start >= 0) {
    matchStart = hexToFormattedPos(match.start);
    matchEnd = hexToFormattedPos(match.start + match.length - 1) + 1;
  }

  return {
    total: Math.round(total * 100) / 100,
    substringScore: Math.round(substringScore * 100) / 100,
    positionScore: Math.round(positionScore * 100) / 100,
    charMatchScore: Math.round(charMatchScore * 100) / 100,
    highlightedUUID,
    matchStart,
    matchEnd,
    matchedSubstring: match.substring,
  };
}

/**
 * Convert a position in 32-char hex to position in 36-char formatted UUID.
 * @param {number} hexPos
 * @returns {number}
 */
function hexToFormattedPos(hexPos) {
  let offset = 0;
  // Dash positions in formatted string: 8, 13, 18, 23
  if (hexPos >= 8) offset++;
  if (hexPos >= 12) offset++; // 12 in hex = pos 13 in formatted (after first dash)
  if (hexPos >= 16) offset++;
  if (hexPos >= 20) offset++;
  return hexPos + offset;
}

/**
 * Build a highlighted version of the UUID showing matched regions.
 * Uses bracket notation: [matched]unmatched
 *
 * @param {string} uuid - Formatted UUID
 * @param {string} uuidHex - 32-char hex
 * @param {{start: number, length: number}} match - Match info
 * @returns {string}
 */
function buildHighlightedUUID(uuid, uuidHex, match) {
  if (match.start < 0 || match.length === 0) return uuid;

  const fmtStart = hexToFormattedPos(match.start);
  const fmtEnd = hexToFormattedPos(match.start + match.length - 1) + 1;

  return (
    uuid.slice(0, fmtStart) +
    '[' + uuid.slice(fmtStart, fmtEnd) + ']' +
    uuid.slice(fmtEnd)
  );
}

/**
 * Compare two UUIDs and return the better one for a given target.
 *
 * @param {string} uuid1
 * @param {string} uuid2
 * @param {string} targetHex
 * @returns {string} The better UUID
 */
export function betterUUID(uuid1, uuid2, targetHex) {
  const score1 = scoreUUID(uuid1, targetHex);
  const score2 = scoreUUID(uuid2, targetHex);
  return score1.total >= score2.total ? uuid1 : uuid2;
}
