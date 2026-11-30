export const NEWS_TOPIC_CATALOG = [
  {
    id: "technology",
    label: "Technology",
    description: "Hacker News front page",
  },
  {
    id: "it",
    label: "IT & Dev",
    description: "Ars Technica — labs, software & industry",
  },
  {
    id: "markets",
    label: "Markets",
    description: "US market headlines",
  },
  {
    id: "cricket",
    label: "Cricket",
    description: "ESPNcricinfo stories",
  },
  {
    id: "sports",
    label: "Sports",
    description: "Guardian sport",
  },
  {
    id: "world",
    label: "World",
    description: "BBC world news",
  },
  {
    id: "science",
    label: "Science",
    description: "BBC science & environment",
  },
] as const;

export type NewsTopicId = (typeof NEWS_TOPIC_CATALOG)[number]["id"];

export const DEFAULT_NEWS_TOPICS: NewsTopicId[] = ["technology", "it", "markets", "cricket"];

export const NEWS_TOPIC_FEEDS: Record<string, string> = {
  technology: "https://hnrss.org/frontpage",
  it: "https://feeds.arstechnica.com/arstechnica/technology-lab",
  markets: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC&region=US&lang=en-US",
  cricket: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml",
  sports: "https://www.theguardian.com/sport/rss",
  world: "https://feeds.bbci.co.uk/news/world/rss.xml",
  science: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
};

export function labelForNewsTopic(topic: string, extras?: Record<string, string>) {
  return extras?.[topic] ?? NEWS_TOPIC_CATALOG.find((t) => t.id === topic)?.label ?? topic;
}

export function feedUrlForTopic(topic: string, customFeeds?: Record<string, string>) {
  return customFeeds?.[topic] ?? NEWS_TOPIC_FEEDS[topic] ?? null;
}