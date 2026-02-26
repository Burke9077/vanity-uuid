/**
 * Vanity UUID Search Engine
 *
 * Combines the leet converter, placer, and scorer into a unified
 * search pipeline. Supports two strategies:
 *
 * 1. "Smart" placement (instant) — directly embeds the hex target
 *    into a UUID at the best position. Deterministic and fast.
 *
 * 2. "Random" brute-force search — generates random UUIDs and
 *    scores them, keeping the best. Good for finding lucky
 *    alignments or when multiple variants should be tried.
 *
 * Both strategies produce valid UUIDv4 strings.
 */

import { convertToHex, generateHexVariants } from './leet.js';
import { generateUUIDv4, validateUUIDv4, stripDashes } from './uuid.js';
import { bestPlacement, findBestPlacements, analyzeTarget } from './placer.js';
import { scoreUUID, findLongestMatch } from './scorer.js';

/**
 * Full analysis result for a vanity string request.
 * @typedef {Object} VanityAnalysis
 * @property {string} input - Original input string
 * @property {import('./leet.js').convertToHex} conversion - Leet conversion result
 * @property {Array} hexVariants - All hex variants generated
 * @property {import('./placer.js').analyzeTarget} analysis - Placement analysis
 * @property {Array} instantResults - Immediate "smart" results
 * @property {string[]} warnings - Any warnings or notes
 */

/**
 * Perform a complete vanity UUID analysis for an input string.
 * This is the main entry point — produces instant results via
 * smart placement plus sets up for ongoing random search.
 *
 * @param {string} input - The desired vanity string (e.g., "DEADBEEF", "coffee", "zombie")
 * @returns {VanityAnalysis}
 */
export function analyzeVanityString(input) {
  const warnings = [];

  // Step 1: Convert to hex
  const conversion = convertToHex(input);

  if (conversion.unconvertibleChars.length > 0) {
    warnings.push(
      `Characters without hex mapping: ${conversion.unconvertibleChars.join(', ')}. ` +
      `These will be skipped in placement.`
    );
  }

  // Step 2: Generate hex variants
  const hexVariants = generateHexVariants(input, 30);

  if (hexVariants.length === 0) {
    warnings.push('No hex variants could be generated from the input.');
    return {
      input,
      conversion,
      hexVariants: [],
      analysis: null,
      instantResults: [],
      warnings,
    };
  }

  // Step 3: For each variant, find best placements
  const allResults = [];
  const seenUUIDs = new Set();

  for (const variant of hexVariants) {
    const cleanHex = variant.hex.replace(/\?/g, '');
    if (cleanHex.length === 0) continue;

    // Smart placement for this variant
    const placements = findBestPlacements(cleanHex, { topN: 5, minScore: 0 });
    for (const p of placements) {
      if (!seenUUIDs.has(p.uuid)) {
        seenUUIDs.add(p.uuid);
        const score = scoreUUID(p.uuid, cleanHex);
        allResults.push({
          uuid: p.uuid,
          score: score.total,
          scoreDetails: score,
          placement: p,
          hexVariant: variant.hex,
          variantConfidence: variant.confidence,
          strategy: 'smart',
        });
      }
    }
  }

  // Sort by combined score (placement quality + variant confidence)
  allResults.sort((a, b) => {
    const aCombo = a.score * 0.7 + a.variantConfidence * 30;
    const bCombo = b.score * 0.7 + b.variantConfidence * 30;
    return bCombo - aCombo;
  });

  // Take best results, deduplicated
  const instantResults = allResults.slice(0, 20);

  // Step 4: Analyze the primary variant
  const primaryHex = hexVariants[0].hex.replace(/\?/g, '');
  const analysis = primaryHex.length > 0 ? analyzeTarget(primaryHex) : null;

  return {
    input,
    conversion,
    hexVariants,
    analysis,
    instantResults,
    warnings,
  };
}


