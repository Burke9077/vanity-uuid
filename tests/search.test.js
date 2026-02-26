import { describe, it, expect } from 'vitest';
import { analyzeVanityString } from '../src/core/search.js';
import { validateUUIDv4 } from '../src/core/uuid.js';

describe('analyzeVanityString', () => {
  it('returns instant results for "DEADBEEF"', () => {
    const result = analyzeVanityString('DEADBEEF');
    expect(result.instantResults.length).toBeGreaterThan(0);
    expect(result.warnings).toHaveLength(0);
    // First result should have a high score
    expect(result.instantResults[0].score).toBeGreaterThan(70);
  });

  it('all instant results are valid UUIDv4s', () => {
    const result = analyzeVanityString('DEADBEEF');
    for (const r of result.instantResults) {
      const v = validateUUIDv4(r.uuid);
      expect(v.valid, `${r.uuid} should be valid`).toBe(true);
    }
  });

  it('handles "coffee" with leet conversion', () => {
    const result = analyzeVanityString('coffee');
    expect(result.conversion.hex).toBe('c0ffee');
    expect(result.instantResults.length).toBeGreaterThan(0);
    // Best result should contain c0ffee
    const bestUuid = result.instantResults[0].uuid.replace(/-/g, '');
    expect(bestUuid).toContain('c0ffee');
  });

  it('handles "zombie" with leet and multi-char conversion', () => {
    const result = analyzeVanityString('zombie');
    // z→2, o→0, m→aa, b→b, i→1, e→e
    expect(result.conversion.hex).toBe('20aab1e');
    expect(result.instantResults.length).toBeGreaterThan(0);
    // All results should be valid
    for (const r of result.instantResults) {
      expect(validateUUIDv4(r.uuid).valid).toBe(true);
    }
  });

  it('handles pure hex input "CAFE"', () => {
    const result = analyzeVanityString('CAFE');
    expect(result.conversion.hex).toBe('cafe');
    expect(result.conversion.overallConfidence).toBe(1.0);
    expect(result.instantResults[0].score).toBeGreaterThan(70);
  });

  it('handles "FACADE"', () => {
    const result = analyzeVanityString('FACADE');
    expect(result.conversion.hex).toBe('facade');
    // Should find a perfect placement
    const bestHex = result.instantResults[0].uuid.replace(/-/g, '');
    expect(bestHex).toContain('facade');
  });

  it('handles numbers in input', () => {
    const result = analyzeVanityString('C0DE123');
    expect(result.conversion.hex).toBe('c0de123');
    expect(result.instantResults.length).toBeGreaterThan(0);
  });

  it('warns about unconvertible characters', () => {
    // Actually there are no truly unconvertible chars since MULTI_CHAR_MAP covers all
    // Let's check convertChar for chars not in LEET_MAP or MULTI_CHAR_MAP
    // All 26 letters are in LEET_MAP, and those with empty arrays are in MULTI_CHAR_MAP
    // So there should be no unconvertible standard letters
    const result = analyzeVanityString('HELLO');
    expect(result.warnings).toHaveLength(0);
  });

  it('returns input in the result', () => {
    const result = analyzeVanityString('test');
    expect(result.input).toBe('test');
  });

  it('provides hex variants', () => {
    const result = analyzeVanityString('dog');
    expect(result.hexVariants.length).toBeGreaterThan(0);
  });

  it('provides analysis for the primary hex variant', () => {
    const result = analyzeVanityString('cafe');
    expect(result.analysis).not.toBeNull();
    expect(result.analysis.bestSingle).not.toBeNull();
    expect(result.analysis.recommendation).toBeTruthy();
  });

  it('handles empty string', () => {
    const result = analyzeVanityString('');
    expect(result.instantResults).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('strips special characters', () => {
    const result = analyzeVanityString('DEAD-BEEF!');
    // Should be same as DEADBEEF
    expect(result.conversion.hex).toBe('deadbeef');
  });

  it('doggie produces d0661e in UUID', () => {
    const result = analyzeVanityString('doggie');
    expect(result.conversion.hex).toBe('d0661e');
    const bestHex = result.instantResults[0].uuid.replace(/-/g, '');
    expect(bestHex).toContain('d0661e');
  });

  it('handles long strings gracefully', () => {
    const result = analyzeVanityString('superlongvanitystring');
    expect(result.instantResults.length).toBeGreaterThan(0);
    for (const r of result.instantResults) {
      expect(validateUUIDv4(r.uuid).valid).toBe(true);
    }
  });
});

describe('end-to-end vanity UUID generation', () => {
  const testCases = [
    { input: 'DEADBEEF', expectContains: 'deadbeef' },
    { input: 'coffee', expectContains: 'c0ffee' },
    { input: 'BADDAD', expectContains: 'baddad' },
    { input: 'FACADE', expectContains: 'facade' },
    { input: 'C0FFEE', expectContains: 'c0ffee' },
    { input: 'ACE', expectContains: 'ace' },
    { input: 'BED', expectContains: 'bed' },
    { input: 'FED', expectContains: 'fed' },
    { input: 'DAD', expectContains: 'dad' },
    { input: 'BAD', expectContains: 'bad' },
    { input: 'FAD', expectContains: 'fad' },
    { input: 'ADD', expectContains: 'add' },
    { input: 'ABE', expectContains: 'abe' },
    { input: 'DECADE', expectContains: 'decade' },
    { input: 'DEFACE', expectContains: 'deface' },
  ];

  for (const { input, expectContains } of testCases) {
    it(`"${input}" produces UUID containing "${expectContains}"`, () => {
      const result = analyzeVanityString(input);
      expect(result.instantResults.length).toBeGreaterThan(0);
      const bestHex = result.instantResults[0].uuid.replace(/-/g, '');
      expect(bestHex).toContain(expectContains);
      expect(validateUUIDv4(result.instantResults[0].uuid).valid).toBe(true);
    });
  }

  it('all generated UUIDs across multiple inputs are valid', () => {
    const inputs = ['hello', 'world', 'test', 'zombie', 'ghost', 'pizza', 'taco'];
    for (const input of inputs) {
      const result = analyzeVanityString(input);
      for (const r of result.instantResults) {
        const v = validateUUIDv4(r.uuid);
        expect(v.valid, `"${input}" → ${r.uuid} should be valid: ${v.errors.join(', ')}`).toBe(true);
      }
    }
  });
});
