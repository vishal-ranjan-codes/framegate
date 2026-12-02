---
name: studio
description: >-
  Launch and open the FrameGate Companion Studio UI in Antigravity's browser
  pane. Use when the user invokes /studio or asks to preview, view, or inspect
  their project, brands, shot diffs, or final video visually.
---

# FrameGate Companion Studio Launcher

Open the visual **FrameGate Companion Studio** (`http://localhost:3000`) for the user with zero manual terminal commands.

## Flow
1. **Check or Start the Studio Server:**
   - Check if port `3000` is already listening; if not, start the Next.js Studio server in the background using `run_command` with `IsDaemon: true`:
     ```bash
     pnpm dev
     ```
2. **Determine Target Route:**
   - If a specific project is active or mentioned, target `http://localhost:3000/projects/<projectId>`.
   - Otherwise, target `http://localhost:3000`.
3. **Open in Built-in Browser:**
   - Delegate opening the target URL to the `browser` subagent (passing `Model: "flash"`) so the user can visually inspect brands, shot lineages, prompt diffs, and `cut.mp4` directly in the browser pane.
