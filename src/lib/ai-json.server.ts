import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import type { z } from "zod";

/** JSON shape shared by every multiple-choice question generator. */
export const QUESTIONS_JSON_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          choices: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          correct_index: { type: "integer", minimum: 0, maximum: 3 },
          explanation: { type: "string" },
        },
        required: ["prompt", "choices", "correct_index"],
      },
    },
  },
  required: ["questions"],
} as const;

export const QUESTIONS_SHAPE_HINT =
  'Reply with one JSON object and nothing else, shaped exactly like {"questions":[{"prompt":"…","choices":["…","…","…","…"],"correct_index":0,"explanation":"…"}]}. ' +
  "correct_index is the zero-based position of the right answer in choices.";

/** Pulls the JSON value out of a model reply that may be wrapped in a code fence or prose. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = (fenced?.[1] ?? text).trim();
  try {
    return JSON.parse(body);
  } catch {
    const start = body.search(/[[{]/);
    const end = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
    if (start === -1 || end <= start) throw new Error("The AI reply was not valid JSON");
    return JSON.parse(body.slice(start, end + 1));
  }
}

/** Turns a gateway failure into a message that is safe to show. */
export function aiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof GatewayError) {
    if (err.httpStatus === 429) return "AI is busy — try again in a moment.";
    if (err.httpStatus === 402) return "AI credits exhausted — add credits in Workspace settings.";
  }
  return fallback;
}

/**
 * Asks the model for JSON matching `jsonSchema`, then validates it with `schema`.
 * `wrapKey` rescues a reply that is a bare list instead of `{ [wrapKey]: [...] }`.
 */
export async function generateJson<T>(opts: {
  name: string;
  system: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  schema: z.ZodType<T>;
  wrapKey?: string;
}): Promise<T> {
  const stream = await streamChatCompletion({
    model: "google/gemini-3-flash-preview",
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.prompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: opts.name, schema: opts.jsonSchema },
    },
  });
  let text = "";
  for await (const event of stream) {
    const piece = event.choices?.[0]?.delta?.content;
    if (typeof piece === "string") text += piece;
  }
  let value = extractJson(text);
  if (Array.isArray(value) && opts.wrapKey) value = { [opts.wrapKey]: value };
  const parsed = opts.schema.safeParse(value);
  if (!parsed.success) {
    console.error(`[ai-json] ${opts.name} did not match the expected shape`, parsed.error.issues.slice(0, 5));
    throw new Error("The AI reply did not match the expected format");
  }
  return parsed.data;
}
