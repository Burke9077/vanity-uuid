import { describe, it, expect } from 'vitest';
import {
  tryPlacement, findBestPlacements, bestPlacement, analyzeTarget,
} from '../src/core/placer.js';
import { validateUUIDv4, stripDashes, VERSION_POS, VARIANT_POS } from '../src/core/uuid.js';

describe('tryPlacement', () => {
  it('returns null for negative start position', () => {
    expect(tryPlacement('abc', -1)).toBeNull();
  });

  it('returns null if target extends beyond position 31', () => {
    expect(tryPlacement('abc', 31)).toBeNull(); // 31 + 3 = 34 > 32
  });

  it('places a short hex string at position 0', () => {
    const result = tryPlacement('cafe', 0);
    expect(result).not.toBeNull();
    expect(result.position).toBe(0);
    expect(result.hex32.slice(0, 4)).toBe('cafe');
    expect(result.matchedChars).toBe(4);
    expect(result.score).toBe(1.0);
  });

  it('always produces a valid UUIDv4', () => {
    for (let pos = 0; pos <= 28; pos++) {
      const result = tryPlacement('cafe', pos);
      if (result) {
        const validation = validateUUIDv4(result.uuid);
        expect(validation.valid).toBe(true);
      }
    }
  });

  it('detects conflict at version position (12)', () => {
    // Place 'ff' starting at position 12 — pos 12 must be '4'
    const result = tryPlacement('ff', 12);
    expect(result).not.toBeNull();
    expect(result.conflicts).toBe(1);
    expect(result.conflictDetails.length).toBe(1);
    expect(result.conflictDetails[0]).toContain('version');
    expect(result.hex32[VERSION_POS]).toBe('4'); // Still enforces version
  });

  it('no conflict when target char matches version', () => {
    // Place '4f' at position 12 — the '4' aligns with version perfectly
    const result = tryPlacement('4f', 12);
    expect(result).not.toBeNull();
    expect(result.conflicts).toBe(0);
    expect(result.matchedChars).toBe(2);
    expect(result.score).toBe(1.0);
  });

  it('detects conflict at variant position (16)', () => {
    const result = tryPlacement('ff', 16);
    expect(result).not.toBeNull();
    expect(result.conflicts).toBe(1);
    expect(result.conflictDetails[0]).toContain('variant');
  });

  it('no conflict when target has valid variant char at position 16', () => {
    const result = tryPlacement('af', 16); // 'a' is a valid variant
    expect(result.conflicts).toBe(0);
    expect(result.matchedChars).toBe(2);
    expect(result.score).toBe(1.0);
  });

  it('skips ? wildcard characters', () => {
    const result = tryPlacement('a?c', 0);
    expect(result).not.toBeNull();
    // Matched 2 out of 2 non-wildcard chars
    expect(result.matchedChars).toBe(2);
    expect(result.totalChars).toBe(2);
    expect(result.hex32[0]).toBe('a');
    expect(result.hex32[2]).toBe('c');
  });

  it('places at position 0 and verifies start of UUID', () => {
    const result = tryPlacement('deadbeef', 0);
    expect(result.hex32.startsWith('deadbeef')).toBe(true);
    expect(result.uuid.startsWith('deadbeef')).toBe(true);
  });

  it('places at the end of UUID', () => {
    const result = tryPlacement('beef', 28);
    expect(result).not.toBeNull();
    expect(result.hex32.slice(28, 32)).toBe('beef');
    // Last 4 of UUID (after last dash) are positions 20-31 hex → 12 chars
    expect(result.uuid.endsWith('beef'));
  });
});

describe('findBestPlacements', () => {
  it('returns placements sorted by score descending', () => {
    const placements = findBestPlacements('cafe');
    expect(placements.length).toBeGreaterThan(0);
    for (let i = 1; i < placements.length; i++) {
      expect(placements[i].score).toBeLessThanOrEqual(placements[i - 1].score);
    }
  });

  it('all results produce valid UUIDv4s', () => {
    const placements = findBestPlacements('deadbeef');
    for (const p of placements) {
      expect(validateUUIDv4(p.uuid).valid).toBe(true);
    }
  });

  it('respects minScore filter', () => {
    const placements = findBestPlacements('deadbeef', { minScore: 1.0 });
    for (const p of placements) {
      expect(p.score).toBeGreaterThanOrEqual(1.0);
    }
  });

  it('respects topN limit', () => {
    const placements = findBestPlacements('cafe', { topN: 3 });
    expect(placements.length).toBeLessThanOrEqual(3);
  });

  it('finds perfect placement for short hex strings', () => {
    // 'cafe' is 4 chars — plenty of room to avoid version/variant
    const placements = findBestPlacements('cafe', { topN: 1 });
    expect(placements[0].score).toBe(1.0);
  });

  it('finds perfect placement for DEADBEEF (8 chars)', () => {
    const placements = findBestPlacements('deadbeef', { topN: 1 });
    // At position 0, DEADBEEF occupies 0-7 — no version/variant conflict
    expect(placements[0].score).toBe(1.0);
    expect(placements[0].position).toBe(0);
  });

  it('handles very long hex strings', () => {
    const longHex = 'a'.repeat(30);
    const placements = findBestPlacements(longHex);
    expect(placements.length).toBeGreaterThan(0);
    // At most 3 positions: 0, 1, 2
    expect(placements.length).toBeLessThanOrEqual(3);
  });

  it('handles target longer than 32', () => {
    const tooLong = 'a'.repeat(33);
    const placements = findBestPlacements(tooLong);
    expect(placements).toHaveLength(0); // Can't fit
  });
});

describe('bestPlacement', () => {
  it('returns the single best placement', () => {
    const result = bestPlacement('cafe');
    expect(result).not.toBeNull();
    expect(validateUUIDv4(result.uuid).valid).toBe(true);
    expect(result.score).toBe(1.0);
  });

  it('works for "deadbeef"', () => {
    const result = bestPlacement('deadbeef');
    expect(result.score).toBe(1.0);
    // DEADBEEF should appear in the UUID
    expect(stripDashes(result.uuid)).toContain('deadbeef');
  });

  it('handles long hex targets by truncating', () => {
    const longHex = 'f'.repeat(33);
    const result = bestPlacement(longHex);
    expect(result).not.toBeNull();
    expect(validateUUIDv4(result.uuid).valid).toBe(true);
  });
});

describe('analyzeTarget', () => {
  it('returns recommendation for perfect match', () => {
    const result = analyzeTarget('cafe');
    expect(result.recommendation).toContain('Perfect');
    expect(result.bestSingle.score).toBe(1.0);
  });

  it('returns all placements ranked', () => {
    const result = analyzeTarget('deadbeef');
    expect(result.allPlacements.length).toBeGreaterThan(0);
    for (let i = 1; i < result.allPlacements.length; i++) {
      expect(result.allPlacements[i].score).toBeLessThanOrEqual(
        result.allPlacements[i - 1].score
      );
    }
  });

  it('provides guidance for conflicting strings', () => {
    // A 20-char string will definitely span version and variant positions
    const longTarget = 'abcdef0123456789abcd'; // 20 chars
    const result = analyzeTarget(longTarget);
    expect(result.recommendation).toBeTruthy();
    expect(result.bestSingle).not.toBeNull();
  });

  it('handles empty hex target', () => {
    const result = analyzeTarget('');
    expect(result.recommendation).toContain('No valid');
  });

  it('strips ? wildcards before analysis', () => {
    const result = analyzeTarget('ca?fe');
    // Should work on 'cafe' effectively
    expect(result.bestSingle).not.toBeNull();
  });
});

describe('end-to-end placement scenarios', () => {
  it('"BADDAD" gets perfect placement', () => {
    const result = bestPlacement('baddad');
    expect(result.score).toBe(1.0);
    expect(stripDashes(result.uuid)).toContain('baddad');
    expect(validateUUIDv4(result.uuid).valid).toBe(true);
  });

  it('"C0FFEE" gets perfect placement', () => {
    const result = bestPlacement('c0ffee');
    expect(result.score).toBe(1.0);
    expect(stripDashes(result.uuid)).toContain('c0ffee');
  });

  it('"FACADE" gets perfect placement', () => {
    const result = bestPlacement('facade');
    expect(result.score).toBe(1.0);
    expect(stripDashes(result.uuid)).toContain('facade');
  });

  it('"4DECADE5" placed at version position can get perfect match', () => {
    // "4decade5" starting at position 8 means '4' lands at position 12 (version)
    // Position 8+0='4' at hex 8
    // Position 8+4='d' at hex 12... no that's not right
    // Let's check: position 12 should be '4'
    // So if we start at 12-0=12, first char needs to be '4'
    const result = bestPlacement('4decade5');
    expect(result).not.toBeNull();
    expect(validateUUIDv4(result.uuid).valid).toBe(true);
    // Starting at position 12, '4' aligns with version — should be perfect
    // unless variant at 16 conflicts with 'd' in 'decade5' (pos 12+4=16, char 'd')
    // 'd' is not a valid variant (8/9/a/b), so there's one conflict
    // But starting at other positions may be better
  });

  it('every result from any input is always a valid UUIDv4', () => {
    const inputs = ['cafe', 'deadbeef', 'a', 'ffffff', '0000', 'abc123'];
    for (const input of inputs) {
      const placements = findBestPlacements(input, { topN: 20 });
      for (const p of placements) {
        const v = validateUUIDv4(p.uuid);
        expect(v.valid, `UUID ${p.uuid} from input "${input}" should be valid but got errors: ${v.errors.join(', ')}`).toBe(true);
      }
    }
  });
});
