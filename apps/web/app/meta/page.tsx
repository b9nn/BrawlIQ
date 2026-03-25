import type { Metadata } from "next";
import { MetaDashboardClient } from "./MetaDashboardClient";

export const metadata: Metadata = {
  title: "Meta Dashboard | BrawlIQ",
  description:
    "Live Brawl Stars meta tier list. See win rates, pick rates, and trending brawlers updated hourly.",
  openGraph: {
    title: "Meta Dashboard | BrawlIQ",
    description:
      "Live Brawl Stars meta tier list updated hourly. Track win rates, pick rates, synergies, and meta shifts.",
    type: "website",
  },
};

export default function MetaPage() {
  return <MetaDashboardClient />;
}
