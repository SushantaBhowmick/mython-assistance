"use client";

import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Children, isValidElement, type ReactNode } from "react";

import { CoachCodeBlock } from "@/components/life/CoachCodeBlock";

function extractCodeString(children: ReactNode): string {
  const parts: string[] = [];
  Children.forEach(children, (child) => {
    if (typeof child === "string") parts.push(child);
    else if (isValidElement(child) && child.props && typeof child.props === "object") {
      const props = child.props as { children?: ReactNode };
      if (props.children) parts.push(extractCodeString(props.children));
    }
  });
  return parts.join("");
}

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

  const mdComponents: Components = {
    pre({ children }) {
      return <>{children}</>;
    },
    code({ className, children, ...props }) {
      const langMatch = /language-(\w+)/.exec(className ?? "");
      const codeText = extractCodeString(children).replace(/\n$/, "");
      const isBlock = Boolean(langMatch) || codeText.includes("\n");

      if (isBlock && codeText.length > 0) {
        return <CoachCodeBlock code={codeText} language={langMatch?.[1]} />;
      }

      return (
        <code
          className="rounded bg-muted/90 px-1.5 py-0.5 font-mono text-[0.9em] text-foreground"
          {...props}
        >
          {children}
        </code>
      );
    },
  };

  return (
    <div
      className={
        "coach-markdown w-full max-w-none space-y-2 text-sm leading-relaxed [&_h2:first-child]:mt-0 [&_h2]:mt-4 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_li]:text-foreground/95 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_p]:text-foreground/90 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5"
      }
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
}