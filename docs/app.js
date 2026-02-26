/**
 * Vanity UUID Generator — Browser App
 *
 * Self-contained: all core logic is inlined so this works
 * directly on GitHub Pages without a build step.
 */

// ===== Core: Leet Converter =====

const LEET_MAP = {
  A: ['a'], B: ['b'], C: ['c'], D: ['d'], E: ['e'], F: ['f'],
  G: ['6'], H: ['4'], I: ['1'], J: [], K: [], L: ['1'],
  M: [], N: [], O: ['0'], P: [], Q: [], R: [],
  S: ['5'], T: ['7'], U: [], V: [], W: [],
  X: [], Y: [], Z: ['2'],
};

const MULTI_CHAR_MAP = {
  J: '07', K: '1c', M: 'aa', N: 'ab', P: '9', Q: '0',
  R: '12', U: '00', V: '0', W: '00', X: 'ec5', Y: '4',
};

function isHexChar(ch) {
  return '0123456789abcdef'.includes(ch.toLowerCase());
}

function convertChar(ch) {
  const lower = ch.toLowerCase();
  const upper = ch.toUpperCase();

  if (isHexChar(lower)) {
    return { original: ch, hex: lower, type: 'exact', confidence: 1.0 };
  }
  if (LEET_MAP[upper] && LEET_MAP[upper].length > 0) {
    return { original: ch, hex: LEET_MAP[upper][0], type: 'leet', confidence: 0.8 };
  }
  if (MULTI_CHAR_MAP[upper]) {
    return { original: ch, hex: MULTI_CHAR_MAP[upper], type: 'multi', confidence: 0.4 };
  }
  return { original: ch, hex: null, type: 'unconvertible', confidence: 0 };
}

function convertToHex(input) {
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
      hexResult += '?';
    }
  }

  return {
    hex: hexResult,
    conversions,
    overallConfidence: cleaned.length > 0 ? totalConfidence / cleaned.length : 0,
    unconvertibleChars: unconvertible,
    displayMap: conversions.map(c => `${c.original}→${c.hex ?? '?'}`).join('  '),
  };
}

function generateHexVariants(input, maxVariants = 30) {
  const cleaned = input.replace(/[^a-zA-Z0-9]/g, '');
  if (cleaned.length === 0) return [];

  const charOptions = [];
  for (const ch of cleaned) {
    const lower = ch.toLowerCase();
    const upper = ch.toUpperCase();
    const options = [];

    if (isHexChar(lower)) {
      options.push({ hex: lower, confidence: 1.0 });
    }
    if (LEET_MAP[upper] && LEET_MAP[upper].length > 0) {
      for (const h of LEET_MAP[upper]) {
        if (h !== lower) options.push({ hex: h, confidence: 0.8 });
      }
    }
    if (MULTI_CHAR_MAP[upper]) {
      options.push({ hex: MULTI_CHAR_MAP[upper], confidence: 0.4 });
    }
    if (options.length === 0) {
      options.push({ hex: '?', confidence: 0 });
    }
    charOptions.push(options);
  }

  const variants = [];
  const max = maxVariants * 10;

  function gen(idx, hex, conf, count) {
    if (count >= max) return count;
    if (idx === charOptions.length) {
      variants.push({ hex, confidence: conf / charOptions.length });
      return count + 1;
    }
    let c = count;
    for (const opt of charOptions[idx]) {
      c = gen(idx + 1, hex + opt.hex, conf + opt.confidence, c);
      if (c >= max) break;
    }
    return c;
  }

  gen(0, '', 0, 0);
  variants.sort((a, b) => b.confidence - a.confidence);
  return variants.slice(0, maxVariants);
}

// ===== Core: UUID Utilities =====

const HEX = '0123456789abcdef';
const VERSION_POS = 12;
const VARIANT_POS = 16;
const VERSION_CHAR = '4';
const VARIANT_CHARS = ['8', '9', 'a', 'b'];

function randomHex() { return HEX[Math.floor(Math.random() * 16)]; }

function formatUUID(hex32) {
  return `${hex32.slice(0,8)}-${hex32.slice(8,12)}-${hex32.slice(12,16)}-${hex32.slice(16,20)}-${hex32.slice(20,32)}`;
}

function stripDashes(uuid) { return uuid.replace(/-/g, ''); }

function buildUUIDHex(template) {
  const hex = new Array(32);
  for (let i = 0; i < 32; i++) {
    if (i === VERSION_POS) {
      hex[i] = VERSION_CHAR;
    } else if (i === VARIANT_POS) {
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

function validateUUIDv4(uuid) {
  const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return regex.test(uuid);
}

// ===== Core: Placer =====

function tryPlacement(hexTarget, startPos) {
  if (startPos < 0 || startPos + hexTarget.length > 32) return null;

  const template = new Array(32).fill(null);
  let matched = 0, conflicts = 0;
  const conflictDetails = [];

  for (let i = 0; i < hexTarget.length; i++) {
    const pos = startPos + i;
    const ch = hexTarget[i];
    if (ch === '?') continue;

    if (pos === VERSION_POS) {
      if (ch === VERSION_CHAR) { template[pos] = VERSION_CHAR; matched++; }
      else { conflicts++; conflictDetails.push(`pos ${pos}: need '4', got '${ch}'`); }
    } else if (pos === VARIANT_POS) {
      if (VARIANT_CHARS.includes(ch)) { template[pos] = ch; matched++; }
      else { conflicts++; conflictDetails.push(`pos ${pos}: need 8/9/a/b, got '${ch}'`); }
    } else {
      template[pos] = ch; matched++;
    }
  }

  const hex32 = buildUUIDHex(template);
  const totalChars = hexTarget.replace(/\?/g, '').length;
  return {
    position: startPos,
    uuid: formatUUID(hex32),
    hex32,
    matchedChars: matched,
    totalChars,
    conflicts,
    conflictDetails,
    score: totalChars > 0 ? matched / totalChars : 0,
  };
}

function findBestPlacements(hexTarget, options = {}) {
  const { minScore = 0, topN = 10 } = options;
  const target = hexTarget.toLowerCase();
  const placements = [];

  for (let start = 0; start <= 32 - target.length; start++) {
    const p = tryPlacement(target, start);
    if (p && p.score >= minScore) placements.push(p);
  }

  placements.sort((a, b) => b.score !== a.score ? b.score - a.score : a.position - b.position);
  return placements.slice(0, topN);
}

// ===== Core: Scorer =====

function findLongestMatch(uuidHex, targetHex) {
  const uuid = uuidHex.toLowerCase();
  const target = targetHex.toLowerCase().replace(/\?/g, '');
  let bestStart = -1, bestLength = 0;

  for (let len = target.length; len >= 1; len--) {
    for (let off = 0; off <= target.length - len; off++) {
      const sub = target.slice(off, off + len);
      const idx = uuid.indexOf(sub);
      if (idx !== -1 && len > bestLength) { bestStart = idx; bestLength = len; break; }
    }
    if (bestLength > 0 && bestLength >= len) break;
  }

  return { start: bestStart, length: bestLength, substring: bestStart >= 0 ? uuid.slice(bestStart, bestStart + bestLength) : '' };
}

function hexToFormattedPos(hexPos) {
  let offset = 0;
  if (hexPos >= 8) offset++;
  if (hexPos >= 12) offset++;
  if (hexPos >= 16) offset++;
  if (hexPos >= 20) offset++;
  return hexPos + offset;
}

function scoreUUID(uuid, targetHex) {
  const uuidHex = stripDashes(uuid).toLowerCase();
  const target = targetHex.toLowerCase().replace(/\?/g, '');
  if (!target.length) return { total: 0, matchStart: -1, matchEnd: -1, matchedSubstring: '' };

  const match = findLongestMatch(uuidHex, target);
  const substringScore = (match.length / target.length) * 60;

  let positionScore = 0;
  if (match.start >= 0) {
    if (match.start === 0) positionScore = 20;
    else if (match.start + match.length === 32) positionScore = 18;
    else if (match.start <= 4) positionScore = 15;
    else if (match.start + match.length >= 28) positionScore = 13;
    else positionScore = 5;
    positionScore *= (match.length / target.length);
  }

  let charMatches = 0;
  const uuidCounts = {}, targetCounts = {};
  for (const c of uuidHex) uuidCounts[c] = (uuidCounts[c] || 0) + 1;
  for (const c of target) targetCounts[c] = (targetCounts[c] || 0) + 1;
  for (const [c, n] of Object.entries(targetCounts)) charMatches += Math.min(n, uuidCounts[c] || 0);
  const charMatchScore = (charMatches / target.length) * 20;

  const total = Math.min(100, Math.round((substringScore + positionScore + charMatchScore) * 100) / 100);

  let matchStart = -1, matchEnd = -1;
  if (match.start >= 0) {
    matchStart = hexToFormattedPos(match.start);
    matchEnd = hexToFormattedPos(match.start + match.length - 1) + 1;
  }

  return { total, matchStart, matchEnd, matchedSubstring: match.substring };
}

// ===== Core: Search (combined pipeline) =====

function analyzeVanityString(input) {
  const warnings = [];
  const conversion = convertToHex(input);

  if (conversion.unconvertibleChars.length > 0) {
    warnings.push(`Characters without hex mapping: ${conversion.unconvertibleChars.join(', ')}`);
  }

  const hexVariants = generateHexVariants(input, 30);
  if (hexVariants.length === 0) {
    warnings.push('No hex variants could be generated.');
    return { input, conversion, hexVariants: [], instantResults: [], warnings };
  }

  const allResults = [];
  const seen = new Set();

  for (const variant of hexVariants) {
    const clean = variant.hex.replace(/\?/g, '');
    if (!clean.length) continue;

    const placements = findBestPlacements(clean, { topN: 5, minScore: 0 });
    for (const p of placements) {
      if (!seen.has(p.uuid)) {
        seen.add(p.uuid);
        const score = scoreUUID(p.uuid, clean);
        allResults.push({
          uuid: p.uuid,
          score: score.total,
          scoreDetails: score,
          placement: p,
          hexVariant: variant.hex,
          variantConfidence: variant.confidence,
        });
      }
    }
  }

  allResults.sort((a, b) => {
    const ac = a.score * 0.7 + a.variantConfidence * 30;
    const bc = b.score * 0.7 + b.variantConfidence * 30;
    return bc - ac;
  });

  return {
    input,
    conversion,
    hexVariants,
    instantResults: allResults.slice(0, 20),
    warnings,
  };
}

// ===== UI Logic =====

const inputEl = document.getElementById('vanity-input');
const generateBtn = document.getElementById('generate-btn');
const convSection = document.getElementById('conversion-info');
const convInput = document.getElementById('conv-input');
const convHex = document.getElementById('conv-hex');
const convMap = document.getElementById('conv-map');
const convConfidence = document.getElementById('conv-confidence');
const convWarnings = document.getElementById('conv-warnings');
const resultsSection = document.getElementById('results-section');
const resultsSummary = document.getElementById('results-summary');
const resultsList = document.getElementById('results-list');

function run(input) {
  if (!input.trim()) return;

  inputEl.value = input;
  const result = analyzeVanityString(input.trim());

  // Show conversion info
  convSection.classList.remove('hidden');
  convInput.textContent = result.input;
  convHex.textContent = result.conversion.hex || '(none)';
  convMap.textContent = result.conversion.displayMap || '';

  const conf = result.conversion.overallConfidence;
  convConfidence.textContent = `${Math.round(conf * 100)}%`;
  convConfidence.className = conf >= 0.8 ? 'score-high' : conf >= 0.5 ? 'score-mid' : 'score-low';
  convConfidence.classList.add('score-badge');

  if (result.warnings.length > 0) {
    convWarnings.classList.remove('hidden');
    convWarnings.textContent = result.warnings.join(' ');
  } else {
    convWarnings.classList.add('hidden');
  }

  // Show results
  resultsSection.classList.remove('hidden');
  resultsSummary.textContent = `Found ${result.instantResults.length} vanity UUID${result.instantResults.length !== 1 ? 's' : ''}`;
  resultsList.innerHTML = '';

  result.instantResults.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'result-card' + (i === 0 ? ' top-result' : '');

    const rank = document.createElement('span');
    rank.className = 'result-rank';
    rank.textContent = `#${i + 1}`;

    const uuidContainer = document.createElement('div');
    uuidContainer.className = 'result-uuid-container';

    const uuidEl = document.createElement('div');
    uuidEl.className = 'result-uuid';
    uuidEl.title = 'Click to copy';
    uuidEl.innerHTML = highlightUUID(r.uuid, r.scoreDetails);
    uuidEl.addEventListener('click', () => copyUUID(r.uuid, uuidEl));

    const meta = document.createElement('div');
    meta.className = 'result-meta';

    const scoreBadge = document.createElement('span');
    const scoreVal = r.score;
    scoreBadge.className = `score-badge ${scoreVal >= 80 ? 'score-high' : scoreVal >= 50 ? 'score-mid' : 'score-low'}`;
    scoreBadge.textContent = `Score: ${Math.round(scoreVal)}`;

    const variantInfo = document.createElement('span');
    variantInfo.textContent = `hex: ${r.hexVariant}`;

    meta.appendChild(scoreBadge);
    meta.appendChild(variantInfo);
    uuidContainer.appendChild(uuidEl);
    uuidContainer.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'result-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'copy-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => copyUUID(r.uuid, copyBtn));

    actions.appendChild(copyBtn);

    card.appendChild(rank);
    card.appendChild(uuidContainer);
    card.appendChild(actions);
    resultsList.appendChild(card);
  });

  if (result.instantResults.length === 0) {
    resultsSummary.textContent = 'No results could be generated for this input.';
  }
}

function highlightUUID(uuid, scoreDetails) {
  if (!scoreDetails || scoreDetails.matchStart < 0) {
    return `<span class="no-match">${escapeHtml(uuid)}</span>`;
  }

  const { matchStart, matchEnd } = scoreDetails;
  const before = uuid.slice(0, matchStart);
  const matched = uuid.slice(matchStart, matchEnd);
  const after = uuid.slice(matchEnd);

  return (
    `<span class="no-match">${escapeHtml(before)}</span>` +
    `<span class="match">${escapeHtml(matched)}</span>` +
    `<span class="no-match">${escapeHtml(after)}</span>`
  );
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function copyUUID(uuid, btn) {
  try {
    await navigator.clipboard.writeText(uuid);
    const orig = btn.textContent || btn.innerHTML;
    if (btn.classList.contains('copy-btn')) {
      btn.textContent = 'Copied!';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1500);
    } else {
      // Clicked on the UUID text itself
      const parent = btn.closest('.result-card');
      if (parent) {
        const copyB = parent.querySelector('.copy-btn');
        if (copyB) {
          copyB.textContent = 'Copied!';
          copyB.classList.add('copied');
          setTimeout(() => { copyB.textContent = 'Copy'; copyB.classList.remove('copied'); }, 1500);
        }
      }
    }
  } catch (e) {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = uuid;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

// Event Listeners
generateBtn.addEventListener('click', () => run(inputEl.value));

inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') run(inputEl.value);
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const input = chip.getAttribute('data-input');
    run(input);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

// Auto-focus
inputEl.focus();
