import Link from "next/link";

export default function DraftPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4">
      <h1 className="text-4xl font-bold mb-4 text-[#e2e2e8]">
        Draft Assistant
      </h1>
      <p className="text-[#9494a8] mb-8">
        AI-powered draft recommendations coming soon.
      </p>
      <Link
        href="/"
        className="text-[#6366f1] hover:text-[#818cf8] transition-colors"
      >
        Back to home
      </Link>
    </main>
  );
}
