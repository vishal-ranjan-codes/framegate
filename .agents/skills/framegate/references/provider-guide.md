# Provider Adapter Guide

| Provider | Mode | Best For | Key Env Var |
| :--- | :--- | :--- | :--- |
| `kie` **(Primary)** | REST API v1 | `veo-3-1` (`veo3_lite` `$0.15/clip`), `bytedance/seedance-2-mini`, `wan/2-2-a14b-*-turbo`, `grok-imagine/*`, Suno music (`ai-music-api/generate`), ElevenLabs TTS (`v4-turbo`) | `KIE_API_KEY` |
| `wavespeed` | REST API v3 | Fallback fast 720p T2V and I2V (`alibaba/wan-2.1/*`) | `WAVESPEED_API_KEY` |
| `hyperframes` | Local `$0` Code-to-Video | Intro cards, CTA outros, lower-thirds using `tokens.css` | None (`$0`) |
| `hitl` | Human Web Bridge | Google Flow / Higgsfield / OpenArt browser subscriptions | None (`$0`) |

## Important Notes
- Never auto-retry a timed-out WaveSpeed `POST` submission (poll `predictions/{id}/result` instead).
- Kie.ai returns HTTP `200` with inner `code` errors — always validate `code === 200` and download `.mp4`/`.mp3` locally right away.
- For `i2v_last_frame`, `engine/providers/media-upload.ts` automatically uploads `last_frame.png` via Kie `/api/file-base64-upload` (or WaveSpeed `/api/v3/media/uploads`) and `kie.ts` maps `image_urls`, `first_frame_url`, or `image_url` per model family.
