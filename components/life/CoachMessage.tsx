"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

export function CoachMessage({
  role,
  content,
}: {
  role: string;
  content: string;
}) {
  const isUser = role === "USER";

  if (isUser) {
    return (
      <div className="ml-auto max-w-[90%] rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground">
        {content}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "max-w-[95%] rounded-xl border bg-card px-4 py-3 text-sm shadow-sm",
        "coach-markdown space-y-2 leading-relaxed",
        "[&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:uppercase [&_h2]:tracking-wide [&_h2]:text-muted-foreground",
        "[&_h2:first-child]:mt-0",
        "[&_ol]:list-decimal [&_ol]:space-y-3 [&_ol]:pl-5",
        "[&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_li]:text-foreground/95",
        "[&_p]:text-foreground/90 [&_strong]:font-semibold [&_strong]:text-foreground",
        "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1",
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}