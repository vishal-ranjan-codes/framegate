# Provider Adapter Guide

| Provider | Mode | Best For | Key Env Var |
| :--- | :--- | :--- | :--- |
| `wavespeed` | REST API v3 | Fast 720p T2V and I2V (`alibaba/wan-2.1/*`) | `WAVESPEED_API_KEY` |
| `kie` | REST API v1 | Kling/MiniMax/Veo tasks via `createTask` + `recordInfo` | `KIE_API_KEY` |
| `hyperframes` | Local `$0` Code-to-Video | Intro cards, CTA outros, lower-thirds using `tokens.css` | None (`$0`) |
| `hitl` | Human Web Bridge | Google Flow / Higgsfield / OpenArt browser subscriptions | None (`$0`) |

## Important Notes
- Never auto-retry a timed-out WaveSpeed `POST` submission (poll `predictions/{id}/result` instead).
- Kie.ai returns HTTP `200` with inner `code` errors — always validate `code === 200` and download `.mp4` locally right away.
- For `i2v_last_frame`, `engine/providers/media-upload.ts` automatically uploads `last_frame.png` via WaveSpeed `/api/v3/media/uploads` or Kie `/api/file-base64-upload`.
