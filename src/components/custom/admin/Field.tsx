import React from "react";

// A label, its input, and under it either what is wrong or a hint.
export default function Field({
  id,
  label,
  error,
  hint,
  labelClass = "text-xs font-medium text-slate-700",
  hintClass = "text-xs text-slate-600",
  className = "gap-1",
  children,
}: {
  id?: string;
  label: string;
  error?: string;
  hint?: string;
  labelClass?: string;
  hintClass?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`grid ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {error ? <FieldError id={id}>{error}</FieldError> : hint && <p className={hintClass}>{hint}</p>}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id && `${id}-error`} role="alert" className="text-xs text-red-600">
      {children}
    </p>
  );
}
