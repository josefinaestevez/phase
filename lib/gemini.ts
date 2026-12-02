import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-2.5-flash";

let client: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

/**
 * Strips code fences, which models sometimes emit despite JSON mode. Trailing
 * commas are only removed if the text does not parse as-is, because the
 * cleanup regex cannot tell commas inside string values from structural ones.
 */
export function parseModelJson(raw: string): unknown {
  const unfenced = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(unfenced);
  } catch {
    return JSON.parse(unfenced.replace(/,(\s*[}\]])/g, "$1"));
  }
}

export async function generateJson(options: {
  prompt: string;
  systemInstruction: string;
  temperature: number;
}): Promise<unknown> {
  const result = await getClient().models.generateContent({
    model: MODEL,
    contents: options.prompt,
    config: {
      systemInstruction: options.systemInstruction,
      responseMimeType: "application/json",
      temperature: options.temperature,
    },
  });
  return parseModelJson(result.text ?? "");
}
