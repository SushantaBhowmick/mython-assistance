import { z } from "zod";

export const parseCommandAiSchema = z.object({
  input: z.string().trim().min(1).max(500),
});

const aiMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().trim().min(1).max(8000),
});

export const aiCompleteSchema = z
  .object({
    taskType: z.string().trim().min(1).max(64),
    prompt: z.string().trim().min(1).max(12000).optional(),
    messages: z.array(aiMessageSchema).min(1).max(24).optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().min(16).max(4096).optional(),
  })
  .refine((body) => Boolean(body.prompt) || Boolean(body.messages?.length), {
    message: "Provide prompt or messages",
  });
