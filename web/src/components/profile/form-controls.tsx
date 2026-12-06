import type { ReactNode } from "react";

export function Field({
  name,
  label,
  value,
  onChange,
  errors,
  multiline,
  hint,
  required,
  maxLength,
  type = "text",
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  errors: Record<string, string>;
  multiline?: boolean;
  hint?: string;
  required?: boolean;
  maxLength: number;
  type?: string;
}) {
  const id = `profile-${name}`;
  const common = {
    id,
    name,
    value,
    maxLength,
    required,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name]
      ? `${id}-error`
      : hint
        ? `${id}-hint`
        : undefined,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };
  return (
    <div className={`profile-field ${multiline ? "full-field" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      {multiline ? (
        <textarea {...common} rows={4} />
      ) : (
        <input {...common} type={type} />
      )}
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
      {errors[name] && (
        <span id={`${id}-error`} className="field-error">
          {errors[name]}
        </span>
      )}
    </div>
  );
}
export function Section({
  number,
  title,
  description,
  children,
  id,
}: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="profile-section" id={id} tabIndex={id ? -1 : undefined}>
      <header className="profile-section-heading">
        <span>{number}</span>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}
