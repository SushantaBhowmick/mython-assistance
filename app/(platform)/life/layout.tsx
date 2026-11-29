import Link from "next/link";

export default function LifeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href="/life/goals" className="text-muted-foreground hover:text-foreground">
          Goals
        </Link>
        <Link href="/life/routine" className="text-muted-foreground hover:text-foreground">
          Routines
        </Link>
        <Link href="/life/plan" className="text-muted-foreground hover:text-foreground">
          Plan
        </Link>
        <Link href="/life/study" className="text-muted-foreground hover:text-foreground">
          Study
        </Link>
        <Link href="/life/coach" className="text-muted-foreground hover:text-foreground">
          Coach
        </Link>
        <Link href="/settings/life" className="text-muted-foreground hover:text-foreground">
          Settings
        </Link>
      </nav>
      {children}
    </div>
  );
}