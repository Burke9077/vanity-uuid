import { describe, it, expect } from 'vitest';
import { scoreUUID, findLongestMatch, betterUUID } from '../src/core/scorer.js';
import { formatUUID } from '../src/core/uuid.js';

describe('findLongestMatch', () => {
  it('finds exact full match', () => {
    const result = findLongestMatch('deadbeef1234567890abcdef12345678', 'deadbeef');
    expect(result.length).toBe(8);
    expect(result.start).toBe(0);
    expect(result.substring).toBe('deadbeef');
  });

  it('finds partial match', () => {
    const result = findLongestMatch('1234deadbeef567890abcdef12345678', 'dead');
    expect(result.length).toBe(4);
    expect(result.start).toBe(4);
  });

  it('finds match at end', () => {
    const result = findLongestMatch('1234567890abcdef1234567890abcafe', 'cafe');
    expect(result.length).toBe(4);
    expect(result.start).toBe(28);
  });

  it('returns length 0 for no match', () => {
    const result = findLongestMatch('00000000000000000000000000000000', 'ffffff');
    // Actually single 'f' chars also won't be found since there are none
    expect(result.length).toBe(0);
  });

  it('strips ? from target before matching', () => {
    const result = findLongestMatch('cafe1234567890abcdef1234567890ab', 'ca?fe');
    // Target becomes 'cafe' after stripping '?'... wait, the ? removal drops the ?
    // 'ca?fe' → 'cafe' (the ? is removed, not the positions around it)
    expect(result.length).toBe(4);
    expect(result.substring).toBe('cafe');
  });

  it('handles single character match', () => {
    const result = findLongestMatch('a0000000000000000000000000000000', 'a');
    expect(result.length).toBe(1);
    expect(result.start).toBe(0);
  });

  it('handles empty target', () => {
    const result = findLongestMatch('deadbeef1234567890abcdef12345678', '');
    expect(result.length).toBe(0);
  });
});

describe('scoreUUID', () => {
  it('gives high score for perfect embedding at start', () => {
    // Build a UUID with 'deadbeef' at the start
    const uuid = formatUUID('deadbeef4567890a8bcdef1234567890');
    // Wait, this may not be valid. Let's make it valid:
    // pos 12 = '4' ✓ (it's there if hex is deadbeef4567890a8bcdef1234567890... let me count)
    // Actually let's just use a known-valid one
    const hex = 'deadbeef' + '1234' + '4567' + '8abc' + 'def012345678';
    const validUuid = formatUUID(hex);
    const score = scoreUUID(validUuid, 'deadbeef');
    expect(score.total).toBeGreaterThan(80);
    expect(score.substringScore).toBe(60); // Full match → 60
    expect(score.positionScore).toBe(20); // At position 0
  });

  it('gives lower position score for middle placement', () => {
    const hex = '12345678' + 'cafe' + '4567' + '8abc' + 'def012345678';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'cafe');
    expect(score.substringScore).toBe(60);
    expect(score.positionScore).toBeLessThan(20);
  });

  it('returns 0 for empty target', () => {
    const uuid = formatUUID('a'.repeat(8) + 'aaaa' + '4aaa' + 'aaaa' + 'a'.repeat(12));
    const score = scoreUUID(uuid, '');
    expect(score.total).toBe(0);
  });

  it('charMatchScore reflects character overlap', () => {
    // UUID has lots of 'a' and 'f' chars, target is 'af'
    const hex = 'aaffffff' + 'ffff' + '4fff' + '8fff' + 'ffffffffffff';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'af');
    expect(score.charMatchScore).toBeGreaterThan(0);
  });

  it('total is capped at 100', () => {
    const hex = 'deadbeef' + '1234' + '4567' + '8abc' + 'def012345678';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'deadbeef');
    expect(score.total).toBeLessThanOrEqual(100);
  });

  it('provides highlighted UUID with brackets', () => {
    const hex = 'deadbeef' + '1234' + '4567' + '8abc' + 'def012345678';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'deadbeef');
    expect(score.highlightedUUID).toContain('[');
    expect(score.highlightedUUID).toContain(']');
    expect(score.highlightedUUID).toContain('deadbeef');
  });

  it('matchedSubstring contains the found match', () => {
    const hex = 'deadbeef' + '1234' + '4567' + '8abc' + 'def012345678';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'deadbeef');
    expect(score.matchedSubstring).toBe('deadbeef');
  });

  it('handles UUID with no matching substring gracefully', () => {
    const hex = '00000000' + '0000' + '4000' + '8000' + '000000000000';
    const uuid = formatUUID(hex);
    const score = scoreUUID(uuid, 'ffffff');
    expect(score.substringScore).toBe(0);
    expect(score.matchStart).toBe(-1);
  });
});

describe('betterUUID', () => {
  it('returns the UUID with higher score', () => {
    // UUID1 has 'cafe' at position 0, UUID2 does not
    const uuid1 = formatUUID('cafe1234' + '5678' + '4abc' + '8def' + '012345678901');
    const uuid2 = formatUUID('12345678' + '9abc' + '4def' + '8012' + '345678901234');
    const result = betterUUID(uuid1, uuid2, 'cafe');
    expect(result).toBe(uuid1);
  });

  it('returns first UUID on tie', () => {
    const uuid1 = formatUUID('cafe1234' + '5678' + '4abc' + '8def' + '012345678901');
    const result = betterUUID(uuid1, uuid1, 'cafe');
    expect(result).toBe(uuid1);
  });
});
