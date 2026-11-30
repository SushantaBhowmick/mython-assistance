import { NewsLayout } from "@/components/news/NewsLayout";

export default function NewsSectionLayout({ children }: { children: React.ReactNode }) {
  return <NewsLayout>{children}</NewsLayout>;
}