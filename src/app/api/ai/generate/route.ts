import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { LLMClient, LLMUnavailableError } from "@/lib/ai/client";
import { hasAiKey, resolveKeys } from "@/lib/keys";
import { getOrCreateWorkspace } from "@/lib/workspace";
import { rateLimiter } from "@/lib/rate-limit";
import { z } from "zod";
import { apiHandler } from "@/lib/api-handler";
import { UnauthorizedError, RateLimitError, ValidationError, AppError } from "@/lib/errors";

const GenerateSchema = z.object({
  prompt: z.string().min(1, "Prompt is required").max(2000, "Prompt must be less than 2000 characters"),
  goal: z.enum(["Lead Gen", "Brand Awareness", "Product Launch"]).optional().default("Lead Gen"),
  productName: z.string().optional().default("Your Product"),
});

function getSystemPrompt(goal: string, productName: string) {
  const basePrompt = `You are the world's highest-paid, most precise copywriter and behavioral psychologist. You write with the sharp, zero-fluff confidence of a visionary.

Your objective: Write an irresistible, pattern-interrupting cold email for "${productName}".

CORE PSYCHOLOGICAL TRIGGERS TO USE:
1. The "Open Loop" Subject Line: 2-4 words, ideally lowercase, brutally curious. NO title case. NO salesy words.
2. The "Punch in the Mouth" Opening: Shatter their current worldview immediately. No pleasantries. No "Hope you're well."
3. The Value Asymmetry: Make the outcome sound massive while the effort sounds effortless.
4. The "Anti-Sales" CTA: A low-friction, almost casual ask that feels completely stripped of pressure.`;

  let goalSpecific = "";
  if (goal === "Lead Gen") {
    goalSpecific = "\nFocus on generating a direct reply or booking a quick meeting. Emphasize their pain point and your unique solution.";
  } else if (goal === "Brand Awareness") {
    goalSpecific = "\nFocus on making them remember you. Provide massive upfront value without asking for anything in return right away.";
  } else if (goal === "Product Launch") {
    goalSpecific = "\nFocus on exclusivity and urgency. Make them feel like they are getting early access to something game-changing.";
  }

  const constraints = `
STRICT CONSTRAINTS:
- ABSOLUTE MAXIMUM 50 words for the body. Shorter is deadlier.
- Never invent facts: no numbers, percentages, results, customers or features that the details below do not state.
- Tone: Blunt, visionary, radically transparent, slightly futuristic.
- FORMAT: Return valid strictly formatted JSON with exactly two distinct keys "subject" and "body".

Example JSON format:
{
  "subject": "quick question",
  "body": "Building without the right tools is slow. ${productName} gives you the leverage you need to ship faster. Worth a 2-min peek?"
}`;

  return basePrompt + goalSpecific + "\n" + constraints;
}

export const POST = apiHandler(async (req: Request) => {
  const { userId } = await auth();
  if (!userId) {
    throw new UnauthorizedError();
  }

  const rateLimit = rateLimiter.check(userId, 10, 60000); // 10 requests/minute as per spec
  if (!rateLimit.success) {
    throw new RateLimitError();
  }

  const body = await req.json();
  const validation = GenerateSchema.safeParse(body);

  if (!validation.success) {
    throw new ValidationError("Validation failed", "VALIDATION_ERROR");
  }

  const { prompt, goal, productName } = validation.data;
  const { user } = await getOrCreateWorkspace(userId);
  const keys = resolveKeys(user);
  if (!hasAiKey(keys)) {
    throw new AppError(400, "Add an AI key (Cerebras, Groq or Gemini) in Settings to write emails.", "KEYS_MISSING");
  }

  let draft: { subject?: unknown; body?: unknown };
  try {
    draft = await new LLMClient(keys).json(getSystemPrompt(goal, productName), `Product/Niche Details:\n${prompt}`, {
      temperature: 1,
    });
  } catch (err) {
    if (err instanceof LLMUnavailableError) throw new AppError(502, err.message, "AI_PROVIDER_ERROR");
    throw err;
  }
  if (typeof draft.subject !== "string" || typeof draft.body !== "string") {
    throw new AppError(502, "The AI returned an incomplete email. Please try again.", "AI_PARSE_ERROR");
  }

  return NextResponse.json({ subject: draft.subject, body: draft.body });
});
