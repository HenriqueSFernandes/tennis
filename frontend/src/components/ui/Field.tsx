// Labeled form field in the Campo voice: mono uppercase label, hairline
// input with the optic focus ring, inline error note.

interface FieldProps {
  id?: string;
  label: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  maxLength?: number;
  autoComplete?: string;
}

export function Field({
  id,
  label,
  type = "text",
  placeholder,
  value,
  onChange,
  onBlur,
  error,
  required,
  maxLength,
  autoComplete,
}: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink/60"
      >
        {label}
        {required && <span className="ml-1 text-alert-text">*</span>}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        maxLength={maxLength}
        autoComplete={autoComplete}
        className={`h-11 w-full rounded-md border bg-field px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:ring-2 ${
          error
            ? "border-alert-text/40 focus:border-alert-text focus:ring-alert-text/30"
            : "border-ink/15 focus:border-court focus:ring-optic/70"
        }`}
      />
      {error && (
        <p className="text-[12px] text-alert-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
