// Error alert component — Campo alert tokens, flip with the theme.

import { AlertIcon } from "./Icons";

interface ErrorAlertProps {
  message: string;
  className?: string;
}

export function ErrorAlert({ message, className = "" }: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className={`error-reveal flex items-start gap-2.5 rounded-md border border-alert-text/15 bg-alert-surface px-3.5 py-3 ${className}`}
    >
      <AlertIcon className="mt-px h-4 w-4 shrink-0 text-alert-text/70" />
      <p className="text-[13px] leading-snug text-alert-text">{message}</p>
    </div>
  );
}
