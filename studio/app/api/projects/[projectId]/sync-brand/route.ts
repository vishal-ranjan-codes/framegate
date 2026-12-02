import { NextRequest, NextResponse } from "next/server";
import { assertSafeSlug } from "@/lib/fg-runner";
import { isVercelShowcaseMode, syncLocalProjectBrand } from "@/lib/storage";

export async function POST(
  _req: NextRequest,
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
    const result = syncLocalProjectBrand(projectId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sync brand" },
      { status: 400 },
    );
  }
}
