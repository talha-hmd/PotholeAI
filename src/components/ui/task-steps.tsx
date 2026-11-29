"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const POP = { type: "spring", stiffness: 640, damping: 22, mass: 0.7 } as const;
const CELL = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.45,
} as const;
const STILL = { duration: 0 } as const;

export type TaskStep = {
  id: string;
  label: string;
  meta?: string;
  description?: string;
};

export type TaskStepStatus = "pending" | "active" | "done" | "error";

export type UseTaskStepsOptions = {
  steps: TaskStep[];
  current: number;
  failed?: boolean;
};

export function useTaskSteps({
  steps,
  current,
  failed = false,
}: UseTaskStepsOptions) {
  const complete = !failed && current >= steps.length;

  const rows = steps.map((step, i) => ({
    ...step,
    status: (i < current
      ? "done"
      : i === current && failed
        ? "error"
        : i === current && !complete
          ? "active"
          : "pending") as TaskStepStatus,
  }));

  const active = rows.find((r) => r.status === "active");
  const sentence = failed
    ? `Failed at ${steps[Math.min(current, steps.length - 1)]?.label ?? "step"}`
    : complete
      ? `All ${steps.length} steps complete`
      : active
        ? `${active.label}, step ${current + 1} of ${steps.length}`
        : "";

  return { rows, complete, failed, sentence };
}

const Tick = (
  <svg viewBox="0 0 256 256" width="12" height="12" fill="none" aria-hidden>
    <polyline
      points="216 72 104 184 48 128"
      stroke="currentColor"
      strokeWidth="28"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Cross = (
  <svg viewBox="0 0 256 256" width="10" height="10" fill="none" aria-hidden>
    <path
      d="M200 56 56 200 M56 56l144 144"
      stroke="currentColor"
      strokeWidth="26"
      strokeLinecap="round"
    />
  </svg>
);

const Arc = ({ spin }: { spin: boolean }) => (
  <motion.svg
    viewBox="0 0 16 16"
    className="size-3.5"
    aria-hidden
    animate={spin ? { rotate: 360 } : { rotate: 0 }}
    transition={
      spin ? { duration: 0.8, ease: "linear", repeat: Infinity } : STILL
    }
  >
    <circle
      cx="8"
      cy="8"
      r="6"
      fill="none"
      stroke="currentColor"
      strokeOpacity="0.25"
      strokeWidth="2"
    />
    <path
      d="M8 2 a6 6 0 0 1 6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </motion.svg>
);

export type TaskStepsProps = UseTaskStepsOptions & {
  label?: string;
  className?: string;
};

export function TaskSteps({
  steps,
  current,
  failed = false,
  label = "Task progress",
  className = "",
}: TaskStepsProps) {
  const { rows, complete, sentence } = useTaskSteps({ steps, current, failed });
  const reduced = useReducedMotion() === true;
  const tooltipId = useId();
  const [tooltip, setTooltip] = useState<{ id: string; text: string; x: number; y: number; above: boolean }>();
  const showTooltip = (id: string, text: string, row: HTMLElement) => {
    const rect = row.getBoundingClientRect();
    const above = rect.top > 100;
    setTooltip({
      id, text, above, x: Math.max(8, Math.min(rect.left, window.innerWidth - 256)),
      y: above ? rect.top - 5 : rect.bottom + 5,
    });
  };
  useEffect(() => {
    if (!tooltip) return;
    const dismiss = () => setTooltip(undefined);
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && !target.closest(`[aria-describedby="${tooltipId}"]`)) dismiss();
    };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    document.addEventListener("pointerdown", dismissOutside, true);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("pointerdown", dismissOutside, true);
    };
  }, [tooltip, tooltipId]);

  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (!sentence) return;
    const t = setTimeout(() => setSpoken(sentence), 500);
    return () => clearTimeout(t);
  }, [sentence]);

  return (
    <div className={`w-full ${className}`}>
      <ol aria-label={label} className="space-y-1">
        {rows.map((row) => {
          const tone =
            row.status === "done"
              ? "text-[#4b5563]"
              : row.status === "active"
                ? "font-medium text-[#111111]"
                : row.status === "error"
                  ? "font-medium text-red-600"
                  : "text-[#9ca3af]";

          return (
            <li
              key={row.id}
              aria-current={row.status === "active" ? "step" : undefined}
              aria-describedby={tooltip?.id === row.id ? tooltipId : undefined}
              tabIndex={row.description ? 0 : undefined}
              onPointerEnter={(event) => {
                if (row.description && event.pointerType !== "touch") {
                  showTooltip(row.id, row.description, event.currentTarget);
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== "touch") setTooltip(undefined);
              }}
              onPointerUp={(event) => {
                if (row.description && event.pointerType === "touch") {
                  showTooltip(row.id, row.description, event.currentTarget);
                }
              }}
              onFocus={(event) => {
                if (row.description) showTooltip(row.id, row.description, event.currentTarget);
              }}
              onBlur={() => setTooltip(undefined)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && tooltip) {
                  event.stopPropagation();
                  setTooltip(undefined);
                }
              }}
              className="flex h-8 items-center gap-2.5 px-1"
            >
              <span className="relative grid size-4 shrink-0 place-items-center">
                <AnimatePresence initial={false}>
                  {row.status === "done" ? (
                    <motion.span
                      key="done"
                      className="col-start-1 row-start-1 grid size-4 place-items-center rounded-[5px] bg-black/[0.08] text-[#111111]"
                      initial={
                        reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, transition: STILL }}
                      transition={reduced ? STILL : POP}
                    >
                      {Tick}
                    </motion.span>
                  ) : row.status === "error" ? (
                    <motion.span
                      key="error"
                      className="col-start-1 row-start-1 grid size-4 place-items-center rounded-[5px] bg-red-500/[0.12] text-red-600"
                      initial={
                        reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, transition: STILL }}
                      transition={reduced ? STILL : POP}
                    >
                      {Cross}
                    </motion.span>
                  ) : row.status === "active" ? (
                    <motion.span
                      key="active"
                      className="col-start-1 row-start-1 text-[#111111]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: STILL }}
                      transition={reduced ? STILL : CELL}
                    >
                      <Arc spin />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="pending"
                      className="col-start-1 row-start-1 size-[5px] rounded-[2px] bg-[#d1d5db]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: STILL }}
                      transition={STILL}
                    />
                  )}
                </AnimatePresence>
              </span>

              {row.status === "active" && !reduced ? (
                <motion.span
                  className="min-w-0 flex-1 truncate bg-[linear-gradient(90deg,#78716c_38%,#111111_50%,#78716c_62%)] bg-clip-text text-[13px] font-medium text-transparent [background-size:220%_100%]"
                  animate={{ backgroundPosition: ["120% 0", "-120% 0"] }}
                  transition={{
                    duration: 1.4,
                    ease: "linear",
                    repeat: Infinity,
                  }}
                >
                  {row.label}
                </motion.span>
              ) : (
                <span
                  className={`min-w-0 flex-1 truncate text-[13px] transition-colors duration-200 ${tone}`}
                >
                  {row.label}
                </span>
              )}

              {row.meta ? (
                <span
                  className={`shrink-0 font-mono text-[12px] font-semibold tabular-nums transition-opacity duration-200 ${
                    row.status === "done"
                      ? "text-[#111111] opacity-100"
                      : "opacity-0"
                  }`}
                  aria-hidden={row.status !== "done"}
                >
                  {row.meta}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {tooltip && (
            <div className="pointer-events-none fixed z-[300] w-[248px] max-w-[calc(100vw-16px)]"
              style={{ left: tooltip.x, top: tooltip.y, transform: tooltip.above ? "translateY(-100%)" : undefined }}>
              <motion.div
                id={tooltipId}
                role="tooltip"
                initial={{ opacity: 0, y: reduced ? 0 : 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.16 }}
                className="rounded-md bg-black px-3 py-2 text-xs leading-relaxed text-white shadow-md"
              >
                {tooltip.text}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <span role="status" className="sr-only">
        {spoken}
      </span>
      <span
        className="sr-only"
        aria-live={complete || failed ? "polite" : "off"}
      >
        {complete ? "Run complete" : failed ? "Run failed" : ""}
      </span>
    </div>
  );
}

export default TaskSteps;
