import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createLocalProject,
  isVercelShowcaseMode,
  listProjects,
} from "@/lib/storage";

const CreateProjectSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "Project id must be lowercase slug"),
  title: z.string().min(1),
  brandId: z.string().regex(/^[a-z0-9-]+$/),
  brief: z.string().min(5),
  aspectRatio: z.enum(["9:16", "16:9"]).default("9:16"),
  maxBudgetUsd: z.number().positive().max(100).default(1.5),
});

export async function GET() {
  return NextResponse.json({ projects: listProjects() });
}

export async function POST(req: NextRequest) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "Read-only in Vercel Showcase Mode. Run `pnpm dev` locally to create projects." },
      { status: 403 },
    );
  }
  try {
    const body = CreateProjectSchema.parse(await req.json());
    const meta = createLocalProject(body);
    return NextResponse.json({ project: meta }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create project" },
      { status: 400 },
    );
  }
}
