import { z } from "zod";

export const insights = z.enum(["budget", "balance", "largest", "trend", "recurring", "pending"]);
export type Insight = z.infer<typeof insights>;
export const questionSchema = z.object({ question: z.string().trim().min(1).max(160) }).strict();
export const answerSchema = z.union([
  z.object({ intent: insights }).strict(),
  z.object({ intent: z.literal("unknown"), suggestions: z.array(insights).max(2) }).strict(),
]);
export type Match = z.infer<typeof answerSchema>;
