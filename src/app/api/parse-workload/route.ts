import { NextResponse } from "next/server";
import { z } from "zod";
import { formatZodError, parseBoundedJson } from "@/lib/api-utils";
import { parseNaturalLanguageWorkload } from "@/lib/validation";

const bodySchema = z.object({
  text: z.string().trim().min(3, "Please enter a short workload description.").max(600),
});

export async function POST(request: Request) {
  const parsedBody = await parseBoundedJson(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = bodySchema.safeParse(parsedBody.data);
  if (!validation.success) {
    return NextResponse.json(
      { success: false, ...formatZodError(validation.error) },
      { status: 400 }
    );
  }

  const parsed = parseNaturalLanguageWorkload(validation.data.text);
  return NextResponse.json({
    success: true,
    method: "deterministic-rule-based-parser (no external paid AI API required)",
    parsed,
  });
}
