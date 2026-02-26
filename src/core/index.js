/**
 * Core module index — re-exports for convenience.
 */
export { LEET_MAP, MULTI_CHAR_MAP, isHexChar, convertChar, convertToHex, generateHexVariants } from './leet.js';
export { generateUUIDv4, formatUUID, stripDashes, validateUUIDv4, buildUUIDHex, VERSION_POS, VARIANT_POS, VERSION_CHAR, VARIANT_CHARS } from './uuid.js';
export { tryPlacement, findBestPlacements, bestPlacement, analyzeTarget } from './placer.js';
export { scoreUUID, findLongestMatch, betterUUID } from './scorer.js';
export { analyzeVanityString } from './search.js';
