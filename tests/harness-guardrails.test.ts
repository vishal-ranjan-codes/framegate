import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createOrUpdateBrand } from "../engine/core/brand.js";
import { prepareRefinement, recordCritique, sealShot } from "../engine/core/critic.js";
import { checkShotDependenciesReady, getReadyShots, validateShotDag } from "../engine/core/dag.js";
import { promoteOverlayToShared } from "../engine/core/library.js";
import {
  buildSaas30sShotsFromBrief,
  initProject,
  readProjectShots,
  writeProjectShots,
} from "../engine/core/project.js";
import { buildKieTaskPayload } from "../engine/providers/kie.js";
import {
  checkTemplateTokenCompliance,
  compileTokensCss,
} from "../studio/lib/domain/brand-tokens.js";
import {
  applySpendEntry,
  calculateVideoCac,
  checkBudget,
  requireSpendApproval,
} from "../studio/lib/domain/ledger.js";
import type { BrandKit, Ledger, Shot } from "../studio/lib/domain/schemas.js";

const tempDirs: string[] = [];

function makeTempWorkspace(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "framegate-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("FrameGate Harness Guardrails, DAG, CSS Tokens & Ledger", () => {
  it("compiles CSS custom properties and detects hardcoded hexes in templates", () => {
    const brand: BrandKit = {
      id: "hydropulse",
      name: "HydroPulse",
      tagline: "Hydrate Smarter",
      palette: {
        primary: "#00E5FF",
        secondary: "#1E293B",
        bg: "#090D16",
        surface: "#111827",
        text: "#F8FAFC",
        accent: "#00E5FF",
      },
      fonts: { display: "Space Grotesk", body: "Inter" },
      visualRules: ["Dark gym"],
      negativeRules: ["No daylight"],
      logoPath: "logo.svg",
      updatedAt: new Date().toISOString(),
    };

    const css = compileTokensCss(brand);
    expect(css).toContain("--brand-primary: #00E5FF;");
    expect(css).toContain("--brand-bg: #090D16;");

    expect(
      checkTemplateTokenCompliance("<div style='color: var(--brand-primary)'>ok</div>").ok,
    ).toBe(true);
    expect(
      checkTemplateTokenCompliance("<div style='color: #FF0000'>bad</div>").ok,
    ).toBe(false);
  });

  it("enforces L5 human spend confirmation and hard maxBudgetUsd ceiling", () => {
    const ledger: Ledger = {
      maxBudgetUsd: 1.0,
      spentUsd: 0.75,
      creditsSavedEstimateUsd: 0,
      approvedSpendIds: ["shot-1-v1"],
      entries: [],
    };

    expect(requireSpendApproval(ledger, "shot-2-v1", 0.25, false).approved).toBe(false);
    expect(requireSpendApproval(ledger, "shot-2-v1", 0.25, true).approved).toBe(true);
    expect(requireSpendApproval(ledger, "shot-1-v1", 0.25, false).approved).toBe(true);
    expect(requireSpendApproval(ledger, "shot-0-v1", 0, false).approved).toBe(true);

    expect(checkBudget(ledger, 0.25).ok).toBe(true);
    expect(checkBudget(ledger, 0.35).ok).toBe(false);

    const updated = applySpendEntry(ledger, {
      id: "shot-2-v1",
      timestamp: new Date().toISOString(),
      shotId: "shot-2",
      version: 1,
      provider: "wavespeed",
      costUsd: 0.25,
      dryRun: false,
    });
    expect(updated.spentUsd).toBe(1.0);
  });

  it("enforces Shot DAG dependencies and i2v_last_frame anchor gating", () => {
    const shots: Shot[] = [
      {
        id: "shot-1",
        order: 1,
        title: "Hero",
        kind: "generative_ai",
        provider: "wavespeed",
        dependsOn: [],
        continuityMode: "none",
        targetDurationSec: 5,
        prompt: "Hero shot",
        status: "planned",
        attempts: [],
      },
      {
        id: "shot-2",
        order: 2,
        title: "Chained",
        kind: "hybrid_overlay",
        provider: "wavespeed",
        dependsOn: ["shot-1"],
        continuityMode: "i2v_last_frame",
        targetDurationSec: 5,
        prompt: "Chained shot",
        status: "planned",
        attempts: [],
      },
    ];

    expect(validateShotDag(shots).valid).toBe(true);
    expect(getReadyShots(shots).map((s) => s.id)).toEqual(["shot-1"]);
    expect(checkShotDependenciesReady(shots[1], shots).ready).toBe(false);

    // Seal shot-1 with last_frame.png
    shots[0].status = "sealed";
    shots[0].sealedVersion = 1;
    shots[0].attempts.push({
      version: 1,
      createdAt: new Date().toISOString(),
      provider: "wavespeed",
      promptUsed: "Hero shot",
      videoPath: "artifacts/shots/shot-1/v1.mp4",
      frames: {
        start: "start.png",
        mid: "mid.png",
        end: "end.png",
        last: "artifacts/shots/shot-1/frames-v1/last_frame.png",
      },
      costUsd: 0.25,
    });

    const readyCheck = checkShotDependenciesReady(shots[1], shots);
    expect(readyCheck.ready).toBe(true);
    expect(readyCheck.anchorFramePath).toBe("artifacts/shots/shot-1/frames-v1/last_frame.png");
    expect(calculateVideoCac({ maxBudgetUsd: 1.5, spentUsd: 0.25, creditsSavedEstimateUsd: 0, approvedSpendIds: [], entries: [] }, shots).costPerSealedShotUsd).toBe(0.25);
  });

  it("blocks sealing when L1 failed even if L4 >= 80, and triggers Stagnation Brake when v2 <= v1", () => {
    const root = makeTempWorkspace();
    createOrUpdateBrand(
      {
        id: "test-brand",
        name: "TestBrand",
        tagline: "Built Clean",
        palette: {
          primary: "#00E5FF",
          secondary: "#1E293B",
          bg: "#090D16",
          surface: "#111827",
          text: "#F8FAFC",
          accent: "#00E5FF",
        },
        fonts: { display: "Space Grotesk", body: "Inter" },
        visualRules: ["Dark gym"],
        negativeRules: ["No daylight"],
        logoPath: "logo.svg",
      },
      root,
    );

    initProject(
      {
        id: "test-proj",
        title: "Test Project",
        brandId: "test-brand",
        brief: "Launch video",
      },
      root,
    );

    const shots = readProjectShots("test-proj", root);
    const shot1 = shots.find((s) => s.id === "shot-1")!;
    shot1.attempts.push({
      version: 1,
      createdAt: new Date().toISOString(),
      provider: "wavespeed",
      promptUsed: shot1.prompt,
      videoPath: "artifacts/shots/shot-1/v1.mp4",
      l1Check: {
        passed: false,
        durationSec: 0,
        width: 0,
        height: 0,
        aspectRatioOk: false,
        hasBlackFrames: false,
        errors: ["Invalid mp4"],
      },
      costUsd: 0.25,
    });
    writeProjectShots("test-proj", shots, root);

    recordCritique(
      "test-proj",
      "shot-1",
      {
        checkerMode: "subagent",
        briefFidelity: 28,
        brandConsistency: 28,
        continuity: 18,
        artifactsSafeZones: 18,
        defects: [],
      },
      root,
    );

    // Anti-Pattern #4: L4 (92/100) cannot override failed L1
    expect(() => sealShot("test-proj", "shot-1", root)).toThrow(/L1 deterministic check failed/);

    // Now test Stagnation Brake: v1 score 55 -> v2 score 52 -> stalled
    const updatedShots = readProjectShots("test-proj", root);
    const s1 = updatedShots.find((s) => s.id === "shot-1")!;
    s1.attempts[0].l1Check!.passed = true;
    s1.attempts[0].l4Critique!.totalScore = 55;
    s1.attempts[0].l4Critique!.defects = ["Bright daylight background"];
    s1.attempts.push({
      version: 2,
      createdAt: new Date().toISOString(),
      provider: "wavespeed",
      promptUsed: "Refined prompt",
      videoPath: "artifacts/shots/shot-1/v2.mp4",
      l1Check: {
        passed: true,
        durationSec: 5,
        width: 720,
        height: 1280,
        aspectRatioOk: true,
        hasBlackFrames: false,
        errors: [],
      },
      costUsd: 0.25,
    });
    writeProjectShots("test-proj", updatedShots, root);

    recordCritique(
      "test-proj",
      "shot-1",
      {
        checkerMode: "subagent",
        briefFidelity: 15,
        brandConsistency: 12,
        continuity: 15,
        artifactsSafeZones: 10,
        defects: ["Still daylight"],
      },
      root,
    );

    const braked = prepareRefinement(
      "test-proj",
      "shot-1",
      {
        nextPrompt: "Another try",
        promptDiff: "+dark rim light",
        defects: ["Still daylight"],
      },
      root,
    );
    expect(braked.status).toBe("stalled");
  });

  it("blocks library promotion of templates containing hardcoded hex colors", () => {
    const root = makeTempWorkspace();
    createOrUpdateBrand(
      {
        id: "b1",
        name: "B1",
        tagline: "T1",
        palette: {
          primary: "#00E5FF",
          secondary: "#1E293B",
          bg: "#090D16",
          surface: "#111827",
          text: "#F8FAFC",
          accent: "#00E5FF",
        },
        fonts: { display: "Space Grotesk", body: "Inter" },
        visualRules: ["Dark"],
        negativeRules: ["Bright"],
        logoPath: "logo.svg",
      },
      root,
    );
    initProject({ id: "p1", title: "P1", brandId: "b1", brief: "Clean brief" }, root);

    const badOverlay = path.join(root, "projects", "p1", "overlays", "bad.html");
    const goodOverlay = path.join(root, "projects", "p1", "overlays", "good.html");
    fs.writeFileSync(badOverlay, "<div style='color:#123456'>Bad</div>", "utf8");
    fs.writeFileSync(goodOverlay, "<div style='color:var(--brand-primary)'>Good</div>", "utf8");

    expect(() => promoteOverlayToShared("p1", "bad.html", "bad-tpl", "Bad", root)).toThrow(
      /Promotion blocked/,
    );
    const promoted = promoteOverlayToShared("p1", "good.html", "good-tpl", "Good", root);
    expect(fs.existsSync(promoted.promotedPath)).toBe(true);
  });

  it("maps Kie.ai T2V and I2V anchor payloads accurately per model family", () => {
    const veoI2v = buildKieTaskPayload({
      modelId: "veo-3-1",
      prompt: "Athlete in dark gym",
      aspectRatio: "9:16",
      durationSec: 4,
      anchorUrl: "https://cdn.example/last.png",
    });
    expect(veoI2v.model).toBe("veo-3-1");
    expect(veoI2v.input.generation_type).toBe("FIRST_AND_LAST_FRAMES_2_VIDEO");
    expect(veoI2v.input.image_urls).toEqual(["https://cdn.example/last.png"]);
    expect(veoI2v.input.model).toBe("veo3_lite");

    const seedance = buildKieTaskPayload({
      modelId: "bytedance/seedance-2-mini",
      prompt: "Close up",
      aspectRatio: "9:16",
      durationSec: 5,
      anchorUrl: "https://cdn.example/last.png",
    });
    expect(seedance.input.first_frame_url).toBe("https://cdn.example/last.png");

    const wanI2v = buildKieTaskPayload({
      modelId: "wan/2-2-a14b-text-to-video-turbo",
      prompt: "Close up",
      aspectRatio: "9:16",
      durationSec: 5,
      anchorUrl: "https://cdn.example/last.png",
    });
    expect(wanI2v.model).toBe("wan/2-2-a14b-image-to-video-turbo");
    expect(wanI2v.input.image_url).toBe("https://cdn.example/last.png");
  });

  it("verifies all 6 shared/templates have zero hardcoded hexes, GSAP timelines, and valid 30s SaaS DAG", () => {
    const templateIds = [
      "intro-card",
      "lower-third",
      "cta-outro",
      "kinetic-hook",
      "ui-callout-card",
      "metric-callout",
    ];
    for (const id of templateIds) {
      const htmlPath = path.join(process.cwd(), "shared", "templates", id, "index.html");
      expect(fs.existsSync(htmlPath), `Missing template ${id}`).toBe(true);
      const html = fs.readFileSync(htmlPath, "utf8");
      const compliance = checkTemplateTokenCompliance(html);
      expect(compliance.ok, `${id} has hardcoded hexes: ${compliance.hardcodedHexes.join(", ")}`).toBe(
        true,
      );
      expect(html).toContain("gsap.timeline({ paused: true })");
      expect(html).toContain(`window.__timelines["${id}"]`);
    }

    const brand: BrandKit = {
      id: "pulseledger",
      name: "PulseLedger",
      tagline: "Real-Time Treasury Clarity",
      palette: {
        primary: "#10B981",
        secondary: "#1E293B",
        bg: "#0B1020",
        surface: "#131B2E",
        text: "#F8FAFC",
        accent: "#34D399",
      },
      fonts: { display: "Space Grotesk", body: "Inter" },
      visualRules: ["Clean slate fintech workspace"],
      negativeRules: ["Never messy desks"],
      logoPath: "logo.svg",
      updatedAt: new Date().toISOString(),
    };
    const shots = buildSaas30sShotsFromBrief("Launch", "AI finance copilot", brand, "kie");
    expect(shots).toHaveLength(6);
    expect(shots.reduce((sum, s) => sum + s.targetDurationSec, 0)).toBe(30);
    expect(validateShotDag(shots).valid).toBe(true);
  });
});
