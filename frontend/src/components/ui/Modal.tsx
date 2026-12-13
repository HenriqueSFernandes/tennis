import { useEffect } from "react";
import { createPortal } from "react-dom";

// Modal chassis: ink scrim, cream card, Escape + scrim dismissal, body
// scroll lock. Modals stay centered (not anchored to a trigger) so the
// entrance keeps its origin at center.

interface ModalProps {
  title: string;
  onClose: () => void;
  /** false while a request is in flight — blocks Escape/scrim dismissal */
  locked?: boolean;
  /** wider variant for multi-step dialogs */
  wide?: boolean;
  children: React.ReactNode;
}

export function Modal({
  title,
  onClose,
  locked = false,
  wide = false,
  children,
}: ModalProps) {
  useEffect(() => {
    document.body.classList.add("overflow-hidden");
    return () => {
      document.body.classList.remove("overflow-hidden");
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !locked) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [locked, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fade-in absolute inset-0 bg-ink/30 backdrop-blur-[2px]"
        onClick={locked ? undefined : onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`scale-in relative w-full rounded-md border border-ink/10 bg-cream p-6 shadow-xl shadow-ink/10 ${wide ? "max-w-lg" : "max-w-sm"}`}
      >
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <div className="mt-5 space-y-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// Hairline detail rows: mono label left, value right.

export function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-ink/10 py-2 last:border-b-0">
      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink/50">
        {label}
      </span>
      <span className="text-[14px] font-medium">{value}</span>
    </div>
  );
}
