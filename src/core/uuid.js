/**
 * UUID v4 generation and validation utilities.
 *
 * UUIDv4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
 *  - 32 hex digits, displayed with 4 dashes
 *  - Position 12 (0-indexed in 32-char hex): must be '4' (version)
 *  - Position 16 (0-indexed in 32-char hex): must be 8, 9, a, or b (variant)
 *  - All other 30 positions: any hex digit (0-9, a-f)
 *
 * Positions of dashes in the 36-char display string: 8, 13, 18, 23
 */

/** Hex alphabet */
const HEX = '0123456789abcdef';

/** Valid variant characters for position 16 */
export const VARIANT_CHARS = ['8', '9', 'a', 'b'];

/** The version character at position 12 */
export const VERSION_CHAR = '4';

/** Position of the version nibble in the 32-char hex string */
export const VERSION_POS = 12;

/** Position of the variant nibble in the 32-char hex string */
export const VARIANT_POS = 16;

/** Positions of dashes in the 36-char formatted UUID */
export const DASH_POSITIONS = [8, 13, 18, 23];

/**
 * Generate a random hex character.
 * @returns {string} Single hex char
 */
export function randomHex() {
  return HEX[Math.floor(Math.random() * 16)];
}

/**
 * Generate a random valid UUIDv4.
 * @returns {string} A valid UUIDv4 string
 */
export function generateUUIDv4() {
  const hex = new Array(32);
  for (let i = 0; i < 32; i++) {
    if (i === VERSION_POS) {
      hex[i] = VERSION_CHAR;
    } else if (i === VARIANT_POS) {
      hex[i] = VARIANT_CHARS[Math.floor(Math.random() * 4)];
    } else {
      hex[i] = randomHex();
    }
  }
  return formatUUID(hex.join(''));
}

/**
 * Format a 32-char hex string into UUID format with dashes.
 * @param {string} hex32 - 32 hex characters
 * @returns {string} Formatted UUID string (36 chars with dashes)
 */
export function formatUUID(hex32) {
  return [
    hex32.slice(0, 8),
    hex32.slice(8, 12),
    hex32.slice(12, 16),
    hex32.slice(16, 20),
    hex32.slice(20, 32),
  ].join('-');
}

/**
 * Strip dashes from a UUID string.
 * @param {string} uuid - UUID string (with or without dashes)
 * @returns {string} 32-char hex string
 */
export function stripDashes(uuid) {
  return uuid.replace(/-/g, '');
}

/**
 * Validate that a string is a valid UUIDv4.
 * @param {string} uuid - String to validate
 * @returns {{valid: boolean, errors: string[]}}
 */
export function validateUUIDv4(uuid) {
  const errors = [];

  // Check format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(uuid)) {
    // More specific error messages
    const stripped = stripDashes(uuid);
    if (stripped.length !== 32) {
      errors.push(`Expected 32 hex chars, got ${stripped.length}`);
    }
    if (!/^[0-9a-f]+$/i.test(stripped)) {
      errors.push('Contains non-hex characters');
    }
    if (stripped.length >= 13 && stripped[12] !== '4') {
      errors.push(`Version nibble at position 12 is '${stripped[12]}', expected '4'`);
    }
    if (stripped.length >= 17 && !VARIANT_CHARS.includes(stripped[16].toLowerCase())) {
      errors.push(`Variant nibble at position 16 is '${stripped[16]}', expected 8/9/a/b`);
    }

    // Check dash positions
    if (uuid.length === 36) {
      for (const pos of DASH_POSITIONS) {
        if (uuid[pos] !== '-') {
          errors.push(`Expected dash at position ${pos}`);
        }
      }
    } else if (uuid.length !== 32) {
      errors.push('UUID should be 36 chars (with dashes) or 32 chars (without)');
    }

    if (errors.length === 0) {
      errors.push('Invalid UUIDv4 format');
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Build a valid 32-char UUIDv4 hex string from an array of hex characters,
 * enforcing version and variant constraints.
 * Null/undefined positions are filled with random hex.
 *
 * @param {(string|null)[]} [template] - 32-element array; null entries get random fill
 * @returns {string} 32-char valid UUIDv4 hex string
 */
export function buildUUIDHex(template) {
  const hex = new Array(32);

  for (let i = 0; i < 32; i++) {
    if (i === VERSION_POS) {
      hex[i] = VERSION_CHAR;
    } else if (i === VARIANT_POS) {
      // If template provides a valid variant char, use it; otherwise random
      if (template && template[i] && VARIANT_CHARS.includes(template[i].toLowerCase())) {
        hex[i] = template[i].toLowerCase();
      } else {
        hex[i] = VARIANT_CHARS[Math.floor(Math.random() * 4)];
      }
    } else if (template && template[i] && /^[0-9a-f]$/i.test(template[i])) {
      hex[i] = template[i].toLowerCase();
    } else {
      hex[i] = randomHex();
    }
  }

  return hex.join('');
}

/**
 * Convert a position in the 32-char hex string to a position in
 * the 36-char formatted UUID string.
 * @param {number} hexPos - Position in 32-char hex (0-31)
 * @returns {number} Position in 36-char formatted UUID
 */
export function hexPosToFormatted(hexPos) {
  let offset = 0;
  for (const dp of DASH_POSITIONS) {
    if (hexPos + offset >= dp) offset++;
    else break;
  }
  return hexPos + offset;
}

/**
 * Convert a position in the 36-char formatted UUID to a position in
 * the 32-char hex string. Returns -1 for dash positions.
 * @param {number} fmtPos - Position in 36-char UUID (0-35)
 * @returns {number} Position in 32-char hex, or -1 if it's a dash
 */
export function formattedPosToHex(fmtPos) {
  if (DASH_POSITIONS.includes(fmtPos)) return -1;
  let offset = 0;
  for (const dp of DASH_POSITIONS) {
    if (fmtPos > dp) offset++;
  }
  return fmtPos - offset;
}
