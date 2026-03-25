import { Aurora } from "@/components/reactbits/Aurora";

export default function MetaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen">
      <Aurora className="fixed inset-0 -z-10 opacity-30" />
      <div className="max-w-7xl mx-auto px-4 py-6">{children}</div>
    </div>
  );
}
