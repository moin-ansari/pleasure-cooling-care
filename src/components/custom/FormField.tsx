import React from "react";

// A label, one input and its error. The error is tied to the input, so a screen reader reads it with the field.
export default function FormField({
  id,
  label,
  error,
  errorClass = "text-red-600",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  errorClass?: string;
  children: React.ReactElement<React.AriaAttributes>;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {error ? React.cloneElement(children, { "aria-invalid": true, "aria-describedby": `${id}-error` }) : children}
      {error && (
        <p id={`${id}-error`} role="alert" className={`text-xs ${errorClass}`}>
          {error}
        </p>
      )}
    </div>
  );
}
