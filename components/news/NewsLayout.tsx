"use client";

import { Newspaper } from "lucide-react";
import Link from "next/link";

import { ServicePageHeader } from "@/components/shell/ServicePageHeader";
import { Button } from "@/components/ui/button";

export function NewsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <ServicePageHeader
        eyebrow="Intelligence"
        title="News"
        description="RSS headlines with thumbnails — filter by topic, scroll to load more."
        icon={Newspaper}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/settings/news">Topics</Link>
          </Button>
        }
      />
      {children}
    </div>
  );
}