import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { evaluateProjectEthics } from "@/lib/domain/ethics";

const EthicsRequestSchema = z.object({
  text: z.string(),
  extraRules: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = EthicsRequestSchema.parse(await req.json());
    const verdict = evaluateProjectEthics(body.text, body.extraRules ?? []);
    return NextResponse.json(verdict, { status: verdict.blocked ? 422 : 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid ethics check payload" },
      { status: 400 },
    );
  }
}
