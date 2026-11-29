import "server-only";

export {
  aiGenerate,
  generateText,
  getAiStatus,
  isAiConfigured,
  isProviderConfigured,
} from "@/lib/ai/gateway";
export { AiGatewayError, AiProviderError } from "@/lib/ai/errors";
export type { AiGenerateOptions, AiGenerateResult, AiMessage, AiProviderId } from "@/lib/ai/types";