"use client";

import Link from "next/link";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";

export function MusicHomeHeader() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Your music</h1>
          <p className="text-sm text-muted-foreground">Stream songs or switch to video on the player screen.</p>
        </div>
      </div>
      <Button asChild variant="secondary" className="h-11 w-full justify-start gap-2 rounded-2xl border bg-card/80 text-muted-foreground shadow-sm">
        <Link href="/music/search">
          <Search className="size-4" />
          Search artists, songs, albums…
        </Link>
      </Button>
    </div>
  );
}