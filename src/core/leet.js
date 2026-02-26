/**
 * Leet speak / hex conversion module.
 *
 * Converts arbitrary strings into hex-compatible characters (0-9, a-f)
 * using leet speak substitutions. Characters that are already valid hex
 * pass through directly. Characters with known leet mappings get converted.
 * Characters with no reasonable mapping are flagged as unconvertible.
 */

/**
 * Primary single-character leet-to-hex mappings.
 * Each key is an uppercase letter, value is an array of hex substitutions
 * ordered by preference (best visual match first).
 */
export const LEET_MAP = {
  // Already valid hex digits — pass through as-is
  A: ['a'],
  B: ['b'],
  C: ['c'],
  D: ['d'],
  E: ['e'],
  F: ['f'],

  // Leet speak conversions (best single-hex-char approximations)
  G: ['6'],       // G looks like 6
  H: ['4'],       // H → 4 (the horizontal bar similarity)
  I: ['1'],       // I → 1
  J: [],          // no great single-hex match
  K: [],          // no great single-hex match
  L: ['1'],       // L → 1 (vertical stroke)
  M: [],          // no great single-hex match
  N: [],          // no great single-hex match
  O: ['0'],       // O → 0
  P: [],          // no great single-hex match
  Q: [],          // no great single-hex match
  R: [],          // no great single-hex match
  S: ['5'],       // S → 5
  T: ['7'],       // T → 7
  U: [],          // no great single-hex match
  V: [],          // no great single-hex match
  W: [],          // no great single-hex match
  X: [],          // no great single-hex match
  Y: [],          // no great single-hex match
  Z: ['2'],       // Z → 2
};

/**
 * Multi-character substitution table for letters with no single-hex mapping.
 * These expand one input char into multiple hex chars.
 */
export const MULTI_CHAR_MAP = {
  J: '07',       // J ≈ 0 + 7 (stretch, but recognizable)
  K: '1c',       // K ≈ 1C (vertical + curve)
  M: 'aa',       // M ≈ two humps
  N: 'ab',       // N ≈ A + B ligature
  P: '9',        // P ≈ 9 (mirrored)
  Q: '0',        // Q ≈ 0 (close enough)
  R: '12',       // R ≈ 1 + 2 components
  U: '00',       // U ≈ 00 (the bowl shape)
  V: '0',        // V ≈ pointed 0
  W: '00',       // W ≈ double-u
  X: 'ec5',      // X ≈ ECS (stretch)
  Y: '4',        // Y ≈ 4 (forked shape)
};

/** Set of valid hex characters */
const HEX_CHARS = new Set('0123456789abcdef');

/**
 * Check if a character is a valid hex digit.
 * @param {string} ch - Single character to check
 * @returns {boolean}
 */
export function isHexChar(ch) {
  return HEX_CHARS.has(ch.toLowerCase());
}

/**
 * Result of converting a single character to hex.
 * @typedef {Object} CharConversion
 * @property {string} original - The original character
 * @property {string|null} hex - The hex substitution(s), or null if unconvertible
 * @property {'exact'|'leet'|'multi'|'unconvertible'} type - How it was converted
 * @property {number} confidence - 0-1 confidence that this mapping is recognizable
 */

/**
 * Convert a single character to its best hex representation.
 * @param {string} ch - Single character
 * @returns {CharConversion}
 */
export function convertChar(ch) {
  const lower = ch.toLowerCase();
  const upper = ch.toUpperCase();

  // Already a hex digit
  if (isHexChar(lower)) {
    return { original: ch, hex: lower, type: 'exact', confidence: 1.0 };
  }

  // Check single-char leet mapping
  if (LEET_MAP[upper] && LEET_MAP[upper].length > 0) {
    return {
      original: ch,
      hex: LEET_MAP[upper][0],
      type: 'leet',
      confidence: 0.8,
    };
  }

  // Check multi-char mapping
  if (MULTI_CHAR_MAP[upper]) {
    return {
      original: ch,
      hex: MULTI_CHAR_MAP[upper],
      type: 'multi',
      confidence: 0.4,
    };
  }

  // No known mapping
  return { original: ch, hex: null, type: 'unconvertible', confidence: 0 };
}

/**
 * Convert an entire string to hex, producing all possible conversion variants.
 *
 * @param {string} input - The desired vanity string
 * @returns {{
 *   hex: string,
 *   conversions: CharConversion[],
 *   overallConfidence: number,
 *   unconvertibleChars: string[],
 *   displayMap: string
 * }}
 */
export function convertToHex(input) {
  // Strip spaces and non-alphanumeric (except hex-compatible symbols)
  const cleaned = input.replace(/[^a-zA-Z0-9]/g, '');
  const conversions = [];
  let hexResult = '';
  let totalConfidence = 0;
  const unconvertible = [];

  for (const ch of cleaned) {
    const conv = convertChar(ch);
    conversions.push(conv);

    if (conv.hex !== null) {
      hexResult += conv.hex;
      totalConfidence += conv.confidence;
    } else {
      unconvertible.push(ch);
      // Use a placeholder to maintain positional awareness
      hexResult += '?';
      totalConfidence += 0;
    }
  }

  const overallConfidence = cleaned.length > 0
    ? totalConfidence / cleaned.length
    : 0;

  // Build a human-readable display mapping
  const displayMap = conversions
    .map(c => `${c.original}→${c.hex ?? '?'}`)
    .join(' ');

  return {
    hex: hexResult,
    conversions,
    overallConfidence,
    unconvertibleChars: unconvertible,
    displayMap,
  };
}

/**
 * Generate all reasonable hex variants for an input string.
 * Uses single-char and multi-char mappings to produce alternatives.
 * Returns variants sorted by total confidence (highest first).
 *
 * @param {string} input - The desired vanity string
 * @param {number} [maxVariants=50] - Maximum variants to return
 * @returns {Array<{hex: string, confidence: number, displayMap: string}>}
 */
export function generateHexVariants(input, maxVariants = 50) {
  const cleaned = input.replace(/[^a-zA-Z0-9]/g, '');
  if (cleaned.length === 0) return [];

  // Build options per character
  const charOptions = [];
  for (const ch of cleaned) {
    const lower = ch.toLowerCase();
    const upper = ch.toUpperCase();
    const options = [];

    // Already hex
    if (isHexChar(lower)) {
      options.push({ hex: lower, confidence: 1.0, type: 'exact' });
    }

    // Single-char leet
    if (LEET_MAP[upper] && LEET_MAP[upper].length > 0) {
      for (const h of LEET_MAP[upper]) {
        // Don't add duplicate if it's already the exact hex char
        if (h !== lower) {
          options.push({ hex: h, confidence: 0.8, type: 'leet' });
        }
      }
    }

    // Multi-char
    if (MULTI_CHAR_MAP[upper]) {
      options.push({ hex: MULTI_CHAR_MAP[upper], confidence: 0.4, type: 'multi' });
    }

    // If we have nothing, add a wildcard
    if (options.length === 0) {
      options.push({ hex: '?', confidence: 0, type: 'unconvertible' });
    }

    charOptions.push(options);
  }

  // Generate combinations (with limit to prevent explosion)
  const variants = [];
  const maxCombinations = maxVariants * 10; // generate more, then sort and trim

  function generate(index, currentHex, totalConf, count) {
    if (count >= maxCombinations) return count;
    if (index === charOptions.length) {
      variants.push({
        hex: currentHex,
        confidence: totalConf / charOptions.length,
      });
      return count + 1;
    }

    let c = count;
    for (const opt of charOptions[index]) {
      c = generate(index + 1, currentHex + opt.hex, totalConf + opt.confidence, c);
      if (c >= maxCombinations) break;
    }
    return c;
  }

  generate(0, '', 0, 0);

  // Sort by confidence descending, trim to maxVariants
  variants.sort((a, b) => b.confidence - a.confidence);
  return variants.slice(0, maxVariants);
}
