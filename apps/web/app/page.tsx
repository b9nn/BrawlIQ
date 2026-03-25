import Link from "next/link";
import { Aurora } from "@/components/reactbits/Aurora";

const features = [
  {
    title: "Smart Draft Picks",
    description:
      "ML-powered recommendations that score every brawler by win probability for your exact draft state.",
    icon: "🧠",
    gradient: "from-indigo-500/20 to-violet-500/10",
  },
  {
    title: "Full Explainability",
    description:
      "Know WHY a brawler is recommended. Counters, synergies, map fit — every factor broken down.",
    icon: "💡",
    gradient: "from-amber-500/20 to-orange-500/10",
  },
  {
    title: "Enemy Prediction",
    description:
      "Predict what your opponents will pick next and counter-draft proactively.",
    icon: "🎯",
    gradient: "from-red-500/20 to-pink-500/10",
  },
  {
    title: "Live Meta Tracking",
    description:
      "Real-time meta dashboard with automatic shift detection after balance patches.",
    icon: "📊",
    gradient: "from-emerald-500/20 to-teal-500/10",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-4 py-20 overflow-hidden">
      <Aurora />

      <div className="relative max-w-5xl mx-auto text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 mb-8 px-4 py-2 rounded-full border border-white/[0.06] bg-white/[0.02] backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Now Tracking Live Meta
          </span>
        </div>

        {/* Title */}
        <h1 className="text-6xl md:text-8xl font-black mb-6 tracking-tight">
          <span className="bg-gradient-to-r from-[#6366f1] via-[#8b5cf6] to-[#a78bfa] bg-clip-text text-transparent">
            BrawlIQ
          </span>
        </h1>

        <p className="text-lg md:text-xl text-[var(--text-secondary)] mb-16 max-w-2xl mx-auto leading-relaxed">
          AI-Powered Draft Intelligence for Brawl Stars Ranked.{" "}
          <span className="text-[var(--text-primary)]">
            Win more. Climb faster.
          </span>
        </p>

        {/* Feature grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left mb-16">
          {features.map((feature, i) => (
            <div
              key={feature.title}
              className="group relative p-6 rounded-2xl glass-card transition-all duration-300 animate-fade-in-up hover:translate-y-[-2px]"
              style={{ animationDelay: `${i * 100}ms` }}
            >
              {/* Icon */}
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center text-lg mb-4`}
              >
                {feature.icon}
              </div>
              <h3 className="text-base font-bold mb-2 text-[var(--text-primary)] group-hover:text-white transition-colors">
                {feature.title}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/meta"
            className="group px-8 py-3.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-purple-500 text-white font-semibold text-sm transition-all shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:shadow-[0_0_50px_rgba(99,102,241,0.5)] hover:scale-[1.02]"
          >
            View Meta Dashboard
            <span className="inline-block ml-1.5 group-hover:translate-x-0.5 transition-transform">
              →
            </span>
          </Link>
          <Link
            href="/draft"
            className="px-8 py-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.1] text-[var(--text-primary)] font-semibold text-sm transition-all"
          >
            Draft Assistant
          </Link>
        </div>
      </div>
    </main>
  );
}
