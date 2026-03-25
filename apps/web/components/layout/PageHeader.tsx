import { cn } from "@/lib/utils";
import { GradientText } from "@/components/reactbits/GradientText";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  rightSlot,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-8",
        className
      )}
    >
      <div>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight">
          <GradientText from="#6366f1" via="#8b5cf6" to="#a78bfa">
            {title}
          </GradientText>
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            {subtitle}
          </p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
