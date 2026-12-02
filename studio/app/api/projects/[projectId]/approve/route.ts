import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertSafeSlug } from "@/lib/fg-runner";
import { approveLocalSpendId, isVercelShowcaseMode } from "@/lib/storage";

const ApproveSchema = z.object({
  spendId: z.string().regex(/^[a-z0-9-]+$/),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "Read-only in Vercel Showcase Mode." },
      { status: 403 },
    );
  }
  try {
    const { projectId } = await context.params;
    assertSafeSlug(projectId, "projectId");
    const { spendId } = ApproveSchema.parse(await req.json());
    const ledger = approveLocalSpendId(projectId, spendId);
    return NextResponse.json({ ledger });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to approve spend" },
      { status: 400 },
    );
  }
}
