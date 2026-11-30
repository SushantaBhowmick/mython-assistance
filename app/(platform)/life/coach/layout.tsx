export default function LifeCoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative left-1/2 w-screen max-w-6xl -translate-x-1/2 px-3 sm:px-4">
      {children}
    </div>
  );
}