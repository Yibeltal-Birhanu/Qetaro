"use client";

import { useRef } from "react";
import { Check, Clock3, ShieldCheck } from "lucide-react";

/**
 * Layered 3D hero scene: a booking confirmation in front, a queue ticket and a
 * slot strip behind, two floating chips, and a receding grid plane. Pure CSS
 * depth (perspective and translateZ), with a slow float per layer and a pointer
 * tilt on fine pointers. Decorative, so it is hidden from assistive technology;
 * motion stops entirely under prefers-reduced-motion.
 */
export function HeroScene() {
  const stageRef = useRef<HTMLDivElement>(null);

  function tilt(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    stage.style.setProperty("--scene-ry", (x * 7).toFixed(2));
    stage.style.setProperty("--scene-rx", (-y * 5).toFixed(2));
  }

  function resetTilt() {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--scene-ry", "0");
    stage.style.setProperty("--scene-rx", "0");
  }

  return (
    <div
      className="q-scene"
      aria-hidden="true"
      onPointerMove={tilt}
      onPointerLeave={resetTilt}
    >
      <div className="q-scene-stage" ref={stageRef}>
        <div className="q-scene-plane" />

        {/* Queue ticket, behind and above */}
        <div className="q-scene-card q-scene-back q-bob-alt">
          <p className="eyebrow">Now serving</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <span className="tabular text-2xl font-semibold text-ink">A-12</span>
            <span className="text-micro text-ink-faint">2 min ago</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">Your ticket: A-14</p>
        </div>

        {/* Booking confirmation, in front */}
        <div className="q-scene-card q-scene-front q-bob">
          <div className="flex items-center gap-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
              <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
            </span>
            <span className="text-xs font-semibold text-ink">
              Booking confirmed
            </span>
          </div>
          <p className="mt-2 text-base font-semibold tracking-[-0.01em] text-ink">
            Facial treatment
          </p>
          <p className="text-ui text-ink-soft">Lulu Beauty Lounge</p>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
            <span className="flex items-center gap-1.5 text-xs text-ink-faint">
              <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
              Today, 3:30 PM
            </span>
            <span className="tabular text-xs font-medium text-ink-soft">
              QTR-4821
            </span>
          </div>
        </div>

        {/* Slot strip, behind and below */}
        <div className="q-scene-card q-scene-mid q-bob-slow">
          <div className="flex items-center gap-2.5">
            <span className="tabular rounded-full border border-line bg-sunken px-1 py-0.5 text-micro text-ink-soft">
              2:00
            </span>
            <span className="tabular rounded-full border border-brand/40 bg-brand-soft px-1 py-0.5 text-micro font-semibold text-brand-ink">
              3:30
            </span>
            <span className="tabular rounded-full border border-line bg-sunken px-1 py-0.5 text-micro text-ink-soft">
              5:00
            </span>
          </div>
        </div>

        {/* Floating chips */}
        <div className="q-scene-chip q-scene-chip-a q-bob-alt rounded-full border border-line bg-surface px-2.5 py-1 shadow-2">
          <ShieldCheck aria-hidden="true" className="size-3.5 text-brand" />
          <span className="text-xs font-medium text-ink-soft">
            Verified institution
          </span>
        </div>
        <div className="q-scene-chip q-scene-chip-b q-bob rounded-full border border-line bg-surface px-2 py-1 shadow-2">
          <span className="size-1.5 shrink-0 rounded-full bg-success" />
          <span className="text-xs font-medium text-ink-soft">4 waiting</span>
        </div>
      </div>
    </div>
  );
}
