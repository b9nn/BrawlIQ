"use client";

import { GradientText } from "@/components/reactbits/GradientText";
import { RotationSlotCard } from "./RotationSlotCard";
import type { RotationSlot } from "@brawliq/shared";

interface RotationSectionProps {
  rotation: RotationSlot[];
}

export function RotationSection({ rotation }: RotationSectionProps) {
  return (
    <div>
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-sm">
          🗓
        </div>
        <div>
          <h2 className="text-sm font-bold">
            <GradientText from="#8b5cf6" to="#a78bfa">
              Today&apos;s Rotation
            </GradientText>
          </h2>
          <p className="text-[10px] text-[var(--text-secondary)]">
            Best picks for current maps
          </p>
        </div>
      </div>

      {rotation.length === 0 ? (
        <div className="p-8 rounded-xl glass-card text-center">
          <p className="text-xs text-[var(--text-secondary)]">
            No active rotation data
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {rotation.map((slot, i) => (
            <div
              key={`${slot.mode}-${slot.mapName}-${i}`}
              className="animate-fade-in-up"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <RotationSlotCard slot={slot} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
