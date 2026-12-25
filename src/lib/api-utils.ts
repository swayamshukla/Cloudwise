import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { CLOUD_CONFIG } from "@/config/cloud-config";

export async function parseBoundedJson(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const maxBytes = CLOUD_CONFIG.systemParameters.maxRequestBodyBytes;
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            error: `Request payload too large. Maximum allowed size is ${Math.round(maxBytes / 1024)} KB.`,
          },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Could not read request body." },
        { status: 400 }
      ),
    };
  }

  if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: `Request payload too large. Maximum allowed size is ${Math.round(maxBytes / 1024)} KB.`,
        },
        { status: 413 }
      ),
    };
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Request body cannot be empty. Expected valid JSON." },
        { status: 400 }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Invalid JSON syntax in request body." },
        { status: 400 }
      ),
    };
  }
}

export function formatZodError(error: ZodError): {
  error: string;
  details: Array<{ field: string; message: string }>;
} {
  const details = error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
  return {
    error: details[0]?.message ?? "Validation failed.",
    details,
  };
}
