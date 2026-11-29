import "server-only";

export type AiProviderId = "groq" | "anthropic" | "gemini";

export type AiMessageRole = "user" | "assistant" | "system";

export interface AiMessage {
  role: AiMessageRole;
  content: string;
}

export interface AiGenerateOptions {
  /** Logical caller label for logs (e.g. today-brief, parse-command, music-recommend). */
  taskType: string;
  prompt?: string;
  messages?: AiMessage[];
  temperature?: number;
  maxTokens?: number;
  userId?: string;
  timeoutMs?: number;
  /** When true, only the primary provider is used (e.g. pinned provider tests). */
  skipFallback?: boolean;
}

export interface AiUsageMeta {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface AiGenerateResult {
  text: string;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
  usage?: AiUsageMeta;
  fellBack: boolean;
  fallbackFrom?: AiProviderId;
  fallbackReason?: string;
}

export interface ProviderGenerateInput {
  prompt: string;
  messages: AiMessage[];
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
}

export interface ProviderGenerateOutput {
  text: string;
  model: string;
  usage?: AiUsageMeta;
}

export interface AiTextProvider {
  id: AiProviderId;
  isConfigured: () => boolean;
  resolveModel: () => string;
  generate: (input: ProviderGenerateInput) => Promise<ProviderGenerateOutput>;
}