# HyperFrames & CSS-Token Template Guide

1. Every template MUST `<link rel="stylesheet" href="./tokens.css" />` and use CSS custom properties (`--brand-bg`, `--brand-surface`, `--brand-primary`, `--brand-secondary`, `--brand-text`, `--brand-accent`, `--brand-font-display`, `--brand-font-body`).
2. **Never hardcode hex colors** (`#...`) inside `shared/templates/*` or promotable `overlays/*` — `fg library promote` rejects templates containing hardcoded hexes.
3. On Windows, `engine/providers/hyperframes.ts` copies `ffmpeg-static` and `ffprobe-static` into a trusted temp directory outside `node_modules` and automatically falls back to deterministic FFmpeg filter rendering (`renderBrandedCardMp4` / `renderLowerThirdOverlayMp4`) if headless Chrome rendering stalls.
