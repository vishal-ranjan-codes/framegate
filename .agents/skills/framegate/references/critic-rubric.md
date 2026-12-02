# L4 Disjoint Vision Critic Rubric (0–100)

Evaluate the extracted PNG keyframes (`start.png`, `mid.png`, `end.png`) strictly against `bible.json` and any upstream `last_frame.png`.

| Lens | Max Points | What to Check |
| :--- | :---: | :--- |
| **Brief Fidelity** | 30 | Subject, action, and framing match the shot prompt and narrative intent. |
| **Brand Consistency** | 30 | Colors, lighting mood, and surface aesthetics follow `styleDirectives`; zero `negativePrompt` violations. |
| **Cross-Shot Continuity** | 20 | Subject identity, clothing/product silhouette, and lighting match upstream `last_frame.png` (score 20 if standalone). |
| **Artifacts & Safe Zones** | 20 | No morphing/melted hands/text hallucinations; central action clear of bottom lower-third safe zone. |

- **Seal Threshold:** `totalScore >= 80` AND `l1Check.passed === true`.
- **Reject (`< 80`):** Emit specific `defects[]` and a single-variable `promptDiff` so `fg refine` fixes the exact root cause without drifting passing attributes.
