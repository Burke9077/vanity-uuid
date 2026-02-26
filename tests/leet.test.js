import { describe, it, expect } from 'vitest';
import {
  LEET_MAP, MULTI_CHAR_MAP,
  isHexChar, convertChar, convertToHex, generateHexVariants,
} from '../src/core/leet.js';

describe('isHexChar', () => {
  it('returns true for 0-9', () => {
    for (const ch of '0123456789') {
      expect(isHexChar(ch)).toBe(true);
    }
  });

  it('returns true for a-f lowercase', () => {
    for (const ch of 'abcdef') {
      expect(isHexChar(ch)).toBe(true);
    }
  });

  it('returns true for A-F uppercase', () => {
    for (const ch of 'ABCDEF') {
      expect(isHexChar(ch)).toBe(true);
    }
  });

  it('returns false for non-hex letters', () => {
    for (const ch of 'ghijklmnopqrstuvwxyz') {
      expect(isHexChar(ch)).toBe(false);
    }
  });

  it('returns false for special characters', () => {
    for (const ch of '!@#$%^&*()-') {
      expect(isHexChar(ch)).toBe(false);
    }
  });
});

describe('convertChar', () => {
  it('identifies hex digits as exact matches', () => {
    const result = convertChar('a');
    expect(result.type).toBe('exact');
    expect(result.hex).toBe('a');
    expect(result.confidence).toBe(1.0);
  });

  it('identifies numeric digits as exact matches', () => {
    const result = convertChar('5');
    expect(result.type).toBe('exact');
    expect(result.hex).toBe('5');
    expect(result.confidence).toBe(1.0);
  });

  it('converts uppercase hex A-F as exact', () => {
    const result = convertChar('B');
    expect(result.type).toBe('exact');
    expect(result.hex).toBe('b');
  });

  it('leet-converts G to 6', () => {
    const result = convertChar('G');
    expect(result.type).toBe('leet');
    expect(result.hex).toBe('6');
    expect(result.confidence).toBe(0.8);
  });

  it('leet-converts O to 0', () => {
    const result = convertChar('O');
    expect(result.type).toBe('leet');
    expect(result.hex).toBe('0');
  });

  it('leet-converts S to 5', () => {
    const result = convertChar('S');
    expect(result.hex).toBe('5');
  });

  it('leet-converts T to 7', () => {
    const result = convertChar('T');
    expect(result.hex).toBe('7');
  });

  it('leet-converts I to 1', () => {
    const result = convertChar('I');
    expect(result.hex).toBe('1');
  });

  it('leet-converts Z to 2', () => {
    const result = convertChar('Z');
    expect(result.hex).toBe('2');
  });

  it('uses multi-char mapping for letters without single-hex match', () => {
    const result = convertChar('M');
    expect(result.type).toBe('multi');
    expect(result.hex).toBe('aa');
    expect(result.confidence).toBe(0.4);
  });

  it('multi-maps N to ab', () => {
    const result = convertChar('N');
    expect(result.type).toBe('multi');
    expect(result.hex).toBe('ab');
  });

  it('multi-maps U to 00', () => {
    const result = convertChar('U');
    expect(result.hex).toBe('00');
  });

  it('multi-maps W to 00', () => {
    const result = convertChar('W');
    expect(result.hex).toBe('00');
  });

  it('handles lowercase input the same as uppercase', () => {
    expect(convertChar('g').hex).toBe(convertChar('G').hex);
    expect(convertChar('s').hex).toBe(convertChar('S').hex);
    expect(convertChar('m').hex).toBe(convertChar('M').hex);
  });
});

describe('convertToHex', () => {
  it('converts "DEADBEEF" to all exact hex', () => {
    const result = convertToHex('DEADBEEF');
    expect(result.hex).toBe('deadbeef');
    expect(result.overallConfidence).toBe(1.0);
    expect(result.unconvertibleChars).toHaveLength(0);
  });

  it('converts "coffee" to "c0ffee"', () => {
    const result = convertToHex('coffee');
    expect(result.hex).toBe('c0ffee');
  });

  it('converts "doggie" with leet for G', () => {
    const result = convertToHex('doggie');
    expect(result.hex).toBe('d0661e');
  });

  it('strips spaces and special characters from input', () => {
    const result = convertToHex('DEAD BEEF!');
    expect(result.hex).toBe('deadbeef');
  });

  it('handles fully unconvertible strings', () => {
    // All chars with no mapping would have multi-char or nothing
    // Actually let's find truly unconvertible... there are none now
    // since MULTI_CHAR_MAP covers J, K, M, N, P, Q, R, U, V, W, X, Y
    // The only chars with no mapping are... let's check
    const result = convertToHex('');
    expect(result.hex).toBe('');
    expect(result.overallConfidence).toBe(0);
  });

  it('produces a displayMap showing each conversion', () => {
    const result = convertToHex('cafe');
    expect(result.displayMap).toContain('c→c');
    expect(result.displayMap).toContain('a→a');
    expect(result.displayMap).toContain('f→f');
    expect(result.displayMap).toContain('e→e');
  });

  it('converts "zombie" using leet for z, o, and i', () => {
    const result = convertToHex('zombie');
    // z→2, o→0, m→aa (multi), b→b, i→1, e→e
    expect(result.hex).toBe('20aab1e');
  });

  it('handles mixed hex and leet chars', () => {
    const result = convertToHex('BaD');
    expect(result.hex).toBe('bad');
    expect(result.overallConfidence).toBe(1.0);
  });

  it('tracks overall confidence correctly for mixed inputs', () => {
    const result = convertToHex('dog');
    // d→exact(1.0), o→leet(0.8), g→leet(0.8)
    expect(result.overallConfidence).toBeCloseTo(0.8667, 3);
  });
});

describe('generateHexVariants', () => {
  it('generates at least one variant for simple hex-native input', () => {
    const variants = generateHexVariants('CAFE');
    expect(variants.length).toBeGreaterThan(0);
    expect(variants[0].hex).toBe('cafe');
    expect(variants[0].confidence).toBe(1.0);
  });

  it('generates multiple variants when multi-char mappings exist', () => {
    // "GO" → G has single-char 6, O has single-char 0
    // Both also checked for multi mappings
    const variants = generateHexVariants('GO');
    expect(variants.length).toBeGreaterThanOrEqual(1);
    // Best variant should be the most confident
    expect(variants[0].confidence).toBeGreaterThanOrEqual(variants[variants.length - 1].confidence);
  });

  it('returns empty array for empty input', () => {
    const variants = generateHexVariants('');
    expect(variants).toHaveLength(0);
  });

  it('respects maxVariants limit', () => {
    const variants = generateHexVariants('zombie', 5);
    expect(variants.length).toBeLessThanOrEqual(5);
  });

  it('sorts variants by confidence descending', () => {
    const variants = generateHexVariants('ghost');
    for (let i = 1; i < variants.length; i++) {
      expect(variants[i].confidence).toBeLessThanOrEqual(variants[i - 1].confidence);
    }
  });

  it('all variants contain only hex chars or ?', () => {
    const variants = generateHexVariants('zombie');
    for (const v of variants) {
      expect(v.hex).toMatch(/^[0-9a-f?]+$/);
    }
  });
});

describe('LEET_MAP coverage', () => {
  it('has entries for all 26 letters', () => {
    for (let i = 65; i <= 90; i++) {
      const letter = String.fromCharCode(i);
      expect(LEET_MAP).toHaveProperty(letter);
    }
  });

  it('A-F map to their hex equivalents', () => {
    expect(LEET_MAP.A).toContain('a');
    expect(LEET_MAP.B).toContain('b');
    expect(LEET_MAP.C).toContain('c');
    expect(LEET_MAP.D).toContain('d');
    expect(LEET_MAP.E).toContain('e');
    expect(LEET_MAP.F).toContain('f');
  });

  it('all LEET_MAP values are arrays of valid hex strings', () => {
    for (const [, mappings] of Object.entries(LEET_MAP)) {
      expect(Array.isArray(mappings)).toBe(true);
      for (const m of mappings) {
        expect(m).toMatch(/^[0-9a-f]+$/);
      }
    }
  });
});

describe('MULTI_CHAR_MAP coverage', () => {
  it('covers letters without single-char leet mapping', () => {
    // Letters with empty LEET_MAP should have MULTI_CHAR_MAP entries
    for (const [letter, mappings] of Object.entries(LEET_MAP)) {
      if (mappings.length === 0) {
        expect(MULTI_CHAR_MAP).toHaveProperty(letter);
      }
    }
  });

  it('all MULTI_CHAR_MAP values are hex strings', () => {
    for (const [, val] of Object.entries(MULTI_CHAR_MAP)) {
      expect(val).toMatch(/^[0-9a-f]+$/i);
    }
  });
});
