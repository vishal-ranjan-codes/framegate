import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertSafeSlug, runLocalFgCommand } from "@/lib/fg-runner";
import { isVercelShowcaseMode } from "@/lib/storage";

const ActionSchema = z.object({
  action: z.enum(["generate", "inspect", "assemble"]),
  dryRun: z.boolean().optional(),
  confirmSpend: z.boolean().optional(),
  provider: z.enum(["wavespeed", "kie", "hyperframes", "hitl"]).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; shotId: string }> },
) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "CLI actions are disabled in Vercel Showcase Mode." },
      { status: 403 },
    );
  }

  try {
    const { projectId, shotId } = await context.params;
    assertSafeSlug(projectId, "projectId");
    assertSafeSlug(shotId, "shotId");
    const body = ActionSchema.parse(await req.json());

    let args: string[] = [];
    if (body.action === "generate") {
      args = ["generate", projectId, shotId];
      if (body.dryRun) args.push("--dry-run");
      if (body.confirmSpend) args.push("--confirm-spend");
      if (body.provider) args.push("--provider", body.provider);
    } else if (body.action === "inspect") {
      args = ["inspect", projectId, shotId];
    } else if (body.action === "assemble") {
      args = ["assemble", projectId];
    }

    const res = runLocalFgCommand(args);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run action" },
      { status: 400 },
    );
  }
}
