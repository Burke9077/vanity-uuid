# Vanity UUID Generator

Generate valid UUIDv4 strings with custom words and phrases embedded in them.

Turn boring `550e8400-e29b-41d4-a716-446655440000` into fun `deadbeef-cafe-4bad-babe-facade000000`.

## Live Demo

**[Try it on GitHub Pages →](https://your-username.github.io/vanity-uuid/)**

## How It Works

A UUIDv4 has 32 hex digits (`0-9, a-f`) with only **2 constrained positions**:
- Position 13 must be `4` (version)
- Position 17 must be `8`, `9`, `a`, or `b` (variant)

That leaves **30 free positions** for your vanity text. Instead of brute-forcing millions of random UUIDs, this tool **directly places** your text at the optimal position, working around the constraints. Results are instant.

### Leet Speak Conversion

Not all letters are hex-native, so non-hex letters get converted:

| Letter | Hex | Type | Letter | Hex | Type |
|--------|-----|------|--------|-----|------|
| A-F | a-f | Native | G | 6 | Leet |
| H | 4 | Leet | I | 1 | Leet |
| L | 1 | Leet | O | 0 | Leet |
| S | 5 | Leet | T | 7 | Leet |
| Z | 2 | Leet | M | AA | Multi |
| N | AB | Multi | U | 00 | Multi |
| W | 00 | Multi | Y | 4 | Multi |

### Examples

| Input | Best UUID | Embedded |
|-------|-----------|----------|
| DEADBEEF | `deadbeef-xxxx-4xxx-8xxx-xxxxxxxxxxxx` | ✅ Perfect |
| coffee | `c0ffee12-xxxx-4xxx-8xxx-xxxxxxxxxxxx` | ✅ Perfect |
| FACADE | `facade12-xxxx-4xxx-8xxx-xxxxxxxxxxxx` | ✅ Perfect |
| zombie | `20aab1e0-xxxx-4xxx-8xxx-xxxxxxxxxxxx` | ✅ Full leet |
| doggie | `d0661e12-xxxx-4xxx-8xxx-xxxxxxxxxxxx` | ✅ Full leet |

## Project Structure

```
vanity-uuid/
├── src/core/           # Core logic (ESM modules)
│   ├── leet.js         # Leet speak / hex conversion
│   ├── uuid.js         # UUID v4 generation & validation
│   ├── placer.js       # Smart placement engine
│   ├── scorer.js       # Result scoring & ranking
│   ├── search.js       # Combined search pipeline
│   └── index.js        # Re-exports
├── tests/              # Test suite (vitest)
│   ├── leet.test.js
│   ├── uuid.test.js
│   ├── placer.test.js
│   ├── scorer.test.js
│   └── search.test.js
├── docs/               # GitHub Pages site
│   ├── index.html
│   ├── style.css
│   └── app.js
└── package.json
```

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Using as a Library

```javascript
import { analyzeVanityString } from './src/core/search.js';

const result = analyzeVanityString('coffee');

console.log(result.conversion.hex);          // 'c0ffee'
console.log(result.instantResults[0].uuid);  // 'c0ffee42-xxxx-4xxx-axxx-xxxxxxxxxxxx'
```

## GitHub Pages Setup

1. Go to your repo Settings → Pages
2. Set Source to "Deploy from a branch"
3. Set Branch to `main`, folder to `/docs`
4. Save — your site will be live at `https://your-username.github.io/vanity-uuid/`

## License

MIT
