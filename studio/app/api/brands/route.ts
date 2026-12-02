import { NextRequest, NextResponse } from "next/server";
import { BrandKitSchema } from "@/lib/domain/schemas";
import { isVercelShowcaseMode, listBrands, saveLocalBrand } from "@/lib/storage";

export async function GET() {
  return NextResponse.json({ brands: listBrands() });
}

export async function POST(req: NextRequest) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "Read-only in Vercel Showcase Mode. Use live client preview sliders or run locally." },
      { status: 403 },
    );
  }
  try {
    const raw = (await req.json()) as Record<string, unknown>;
    const parsed = BrandKitSchema.omit({ updatedAt: true }).parse(raw);
    const saved = saveLocalBrand(parsed);
    return NextResponse.json({ brand: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save brand" },
      { status: 400 },
    );
  }
}
