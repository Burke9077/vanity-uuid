import { describe, it, expect } from 'vitest';
import {
  generateUUIDv4, formatUUID, stripDashes, validateUUIDv4,
  buildUUIDHex, hexPosToFormatted, formattedPosToHex,
  VERSION_POS, VARIANT_POS, VERSION_CHAR, VARIANT_CHARS,
  DASH_POSITIONS,
} from '../src/core/uuid.js';

describe('generateUUIDv4', () => {
  it('produces a 36-char string with dashes', () => {
    const uuid = generateUUIDv4();
    expect(uuid).toHaveLength(36);
    expect(uuid[8]).toBe('-');
    expect(uuid[13]).toBe('-');
    expect(uuid[18]).toBe('-');
    expect(uuid[23]).toBe('-');
  });

  it('has version 4 at the correct position', () => {
    const uuid = generateUUIDv4();
    expect(uuid[14]).toBe('4'); // position 14 in formatted = position 12 in hex (after 2 dashes)
  });

  it('has valid variant at the correct position', () => {
    const uuid = generateUUIDv4();
    expect(VARIANT_CHARS).toContain(uuid[19].toLowerCase()); // pos 19 in formatted = pos 16 in hex
  });

  it('passes its own validation', () => {
    for (let i = 0; i < 100; i++) {
      const uuid = generateUUIDv4();
      const result = validateUUIDv4(uuid);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    }
  });

  it('generates unique UUIDs', () => {
    const uuids = new Set();
    for (let i = 0; i < 100; i++) {
      uuids.add(generateUUIDv4());
    }
    expect(uuids.size).toBe(100);
  });

  it('only contains valid characters', () => {
    const uuid = generateUUIDv4();
    expect(uuid).toMatch(/^[0-9a-f-]+$/i);
  });
});

describe('formatUUID', () => {
  it('formats a 32-char hex string correctly', () => {
    const hex = '550e8400e29b41d4a716446655440000';
    const result = formatUUID(hex);
    expect(result).toBe('550e8400-e29b-41d4-a716-446655440000');
  });

  it('places dashes at positions 8, 13, 18, 23', () => {
    const hex = 'a'.repeat(32);
    const result = formatUUID(hex);
    expect(result[8]).toBe('-');
    expect(result[13]).toBe('-');
    expect(result[18]).toBe('-');
    expect(result[23]).toBe('-');
  });

  it('produces a 36-char result', () => {
    const hex = '0'.repeat(32);
    expect(formatUUID(hex)).toHaveLength(36);
  });
});

describe('stripDashes', () => {
  it('removes all dashes from a UUID', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    expect(stripDashes(uuid)).toBe('550e8400e29b41d4a716446655440000');
  });

  it('returns input unchanged if no dashes', () => {
    const hex = 'abcdef0123456789abcdef0123456789';
    expect(stripDashes(hex)).toBe(hex);
  });

  it('produces a 32-char result from a 36-char UUID', () => {
    const uuid = generateUUIDv4();
    expect(stripDashes(uuid)).toHaveLength(32);
  });
});

describe('validateUUIDv4', () => {
  it('validates a correct UUIDv4', () => {
    const result = validateUUIDv4('550e8400-e29b-41d4-a716-446655440000');
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects UUID with wrong version', () => {
    const result = validateUUIDv4('550e8400-e29b-31d4-a716-446655440000');
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('Version') || e.includes('version') || e.includes('Invalid'))).toBe(true);
  });

  it('rejects UUID with wrong variant', () => {
    const result = validateUUIDv4('550e8400-e29b-41d4-0716-446655440000');
    expect(result.valid).toBe(false);
  });

  it('rejects UUID with invalid characters', () => {
    const result = validateUUIDv4('550e8400-e29b-41d4-a716-44665544000g');
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('non-hex') || e.includes('Invalid'))).toBe(true);
  });

  it('rejects UUID with wrong length', () => {
    const result = validateUUIDv4('550e8400-e29b-41d4-a716-44665544000');
    expect(result.valid).toBe(false);
  });

  it('rejects empty string', () => {
    const result = validateUUIDv4('');
    expect(result.valid).toBe(false);
  });

  it('accepts valid UUIDs with lowercase variant a/b', () => {
    expect(validateUUIDv4('550e8400-e29b-41d4-a716-446655440000').valid).toBe(true);
    expect(validateUUIDv4('550e8400-e29b-41d4-b716-446655440000').valid).toBe(true);
  });

  it('accepts valid UUIDs with variant 8/9', () => {
    expect(validateUUIDv4('550e8400-e29b-41d4-8716-446655440000').valid).toBe(true);
    expect(validateUUIDv4('550e8400-e29b-41d4-9716-446655440000').valid).toBe(true);
  });
});

describe('buildUUIDHex', () => {
  it('produces a 32-char hex string', () => {
    const result = buildUUIDHex();
    expect(result).toHaveLength(32);
    expect(result).toMatch(/^[0-9a-f]+$/);
  });

  it('always places version 4 at position 12', () => {
    for (let i = 0; i < 50; i++) {
      const hex = buildUUIDHex();
      expect(hex[VERSION_POS]).toBe('4');
    }
  });

  it('always places valid variant at position 16', () => {
    for (let i = 0; i < 50; i++) {
      const hex = buildUUIDHex();
      expect(VARIANT_CHARS).toContain(hex[VARIANT_POS]);
    }
  });

  it('uses template values for free positions', () => {
    const template = new Array(32).fill(null);
    template[0] = 'a';
    template[1] = 'b';
    template[2] = 'c';
    const hex = buildUUIDHex(template);
    expect(hex.slice(0, 3)).toBe('abc');
  });

  it('respects template for variant position if valid', () => {
    const template = new Array(32).fill(null);
    template[VARIANT_POS] = 'a';
    const hex = buildUUIDHex(template);
    expect(hex[VARIANT_POS]).toBe('a');
  });

  it('overrides template at variant position if invalid', () => {
    const template = new Array(32).fill(null);
    template[VARIANT_POS] = '0'; // Not a valid variant
    const hex = buildUUIDHex(template);
    expect(VARIANT_CHARS).toContain(hex[VARIANT_POS]);
  });

  it('always forces version char regardless of template', () => {
    const template = new Array(32).fill(null);
    template[VERSION_POS] = 'f'; // Should be overridden
    const hex = buildUUIDHex(template);
    expect(hex[VERSION_POS]).toBe('4');
  });

  it('builds a valid UUID when formatted', () => {
    const hex = buildUUIDHex();
    const uuid = formatUUID(hex);
    expect(validateUUIDv4(uuid).valid).toBe(true);
  });
});

describe('hexPosToFormatted', () => {
  it('maps position 0 to 0 (before any dashes)', () => {
    expect(hexPosToFormatted(0)).toBe(0);
  });

  it('maps position 7 to 7 (just before first dash)', () => {
    expect(hexPosToFormatted(7)).toBe(7);
  });

  it('maps position 8 to 9 (after first dash at 8)', () => {
    expect(hexPosToFormatted(8)).toBe(9);
  });

  it('maps position 12 to 15 (version nibble)', () => {
    // hex 12 → formatted: 12 + 2 dashes = 14... let me check
    // dashes at formatted 8, 13, 18, 23
    // hex 0-7 → fmt 0-7 (no dashes yet)
    // hex 8-11 → fmt 9-12 (one dash at 8)
    // hex 12-15 → fmt 14-17 (two dashes: 8, 13)
    expect(hexPosToFormatted(12)).toBe(14);
  });

  it('maps position 31 to 35 (last hex char)', () => {
    // 31 + 4 dashes = 35
    expect(hexPosToFormatted(31)).toBe(35);
  });
});

describe('formattedPosToHex', () => {
  it('returns -1 for dash positions', () => {
    for (const dp of DASH_POSITIONS) {
      expect(formattedPosToHex(dp)).toBe(-1);
    }
  });

  it('maps formatted 0 to hex 0', () => {
    expect(formattedPosToHex(0)).toBe(0);
  });

  it('maps formatted 9 to hex 8 (right after first dash)', () => {
    expect(formattedPosToHex(9)).toBe(8);
  });

  it('maps formatted 35 to hex 31 (last position)', () => {
    expect(formattedPosToHex(35)).toBe(31);
  });

  it('is inverse of hexPosToFormatted for non-dash positions', () => {
    for (let hexPos = 0; hexPos < 32; hexPos++) {
      const fmtPos = hexPosToFormatted(hexPos);
      expect(formattedPosToHex(fmtPos)).toBe(hexPos);
    }
  });
});

describe('constants', () => {
  it('VERSION_POS is 12', () => {
    expect(VERSION_POS).toBe(12);
  });

  it('VARIANT_POS is 16', () => {
    expect(VARIANT_POS).toBe(16);
  });

  it('VERSION_CHAR is 4', () => {
    expect(VERSION_CHAR).toBe('4');
  });

  it('VARIANT_CHARS are 8,9,a,b', () => {
    expect(VARIANT_CHARS).toEqual(['8', '9', 'a', 'b']);
  });

  it('DASH_POSITIONS are 8,13,18,23', () => {
    expect(DASH_POSITIONS).toEqual([8, 13, 18, 23]);
  });
});
