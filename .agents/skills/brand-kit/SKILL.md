---
name: brand-kit
description: >-
  No-code Brand Kit builder for FrameGate. Use when the user invokes /brand-kit
  or wants to create, view, or update a brand's colors, typography, visual style,
  or negative rules without using the CLI.
---

# Brand Kit Builder (No-Code)

Help the user create or inspect a **FrameGate Brand Kit** conversationally, without exposing any CLI commands.

> **Hard Rule:** Never ask the user to run `pnpm fg brand ...` manually. Run it silently for them.

## Flow
1. **Check Existing Brands:** Silently run `pnpm fg brand list`.
   - If the user just wants to browse, summarize the existing brands cleanly (name, tagline, palette, style).
2. **Gather Brand Details (for a new or updated brand):**
   If the user hasn't provided all details, ask concise questions (using `ask_question` where helpful):
   - **Brand Name & Tagline**
   - **Color Palette** (primary, secondary, accent, background — suggest harmonious hex codes if they only describe a mood like *"ocean teal and matte charcoal"*)
   - **Visual Style Directives** (lighting, camera feel, pacing, mood)
   - **Negative Rules** (what must never appear — e.g., *"no bright daylight, no cartoon style, no cluttered backgrounds"*)
3. **Ethics Pre-flight:** Silently run `pnpm fg ethics check --text "<brand rules and tagline>"`. Halt if blocked.
4. **Create Brand:** Slugify `<id>` and silently run:
   ```bash
   pnpm fg brand create --id <slug> --name "<name>" --tagline "<tagline>"
   ```
   Update `brands/<slug>/brand.json` and `brands/<slug>/tokens.css` with the user's palette, typography, and directives if needed.
5. **Confirm & Next Step:** Show a clean summary of the saved Brand Kit (with clickable links to `brand.json` and `tokens.css`) and ask if they want to start a video with `/create-video`.
