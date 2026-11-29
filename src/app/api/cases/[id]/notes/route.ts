import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { addBorrowerNote } from "@/lib/case-service";

const schema = z.object({
  text: z.string().min(2, "Statement is too short.").max(4000),
  language: z.enum(["hi-IN", "mr-IN", "en-IN", "ta-IN", "te-IN", "bn-IN"]).default("en-IN"),
  source: z.enum(["VISIT", "CALL", "DIGITAL", "BORROWER_FEEDBACK", "AGENT_MOBILE"]).default("VISIT"),
  audioRef: z.string().max(500).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const result = await addBorrowerNote(
      { caseId: id, text: body.text, language: body.language ?? "en-IN", source: body.source ?? "VISIT", audioRef: body.audioRef, ip: meta.ip },
      user
    );
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
