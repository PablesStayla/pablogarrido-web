import type { ComponentPropsWithoutRef, ReactNode } from "react";

export const fieldControlClass =
  "w-full border border-line bg-bg px-3 py-2 text-sm text-ink transition-colors placeholder:text-muted focus:border-accent";

export function FormFieldRoot({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className ? `block ${className}` : "block"}>{children}</div>;
}

export function FormFieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
    >
      {children}
    </label>
  );
}

export function FormFieldInput({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return (
    <input
      {...props}
      className={className ? `${fieldControlClass} ${className}` : fieldControlClass}
    />
  );
}

export function FormFieldTextArea({ className, ...props }: ComponentPropsWithoutRef<"textarea">) {
  return (
    <textarea
      {...props}
      className={
        className ? `${fieldControlClass} resize-y ${className}` : `${fieldControlClass} resize-y`
      }
    />
  );
}

export function FormFieldSelect({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return (
    <select
      {...props}
      className={
        className
          ? `${fieldControlClass} bg-surface ${className}`
          : `${fieldControlClass} bg-surface`
      }
    />
  );
}

export function FormFieldHint({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className="mt-1 block text-xs text-muted">
      {children}
    </span>
  );
}

export function FormFieldCheckbox({
  label,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "type"> & { label: string }) {
  return (
    <label className="flex items-center gap-2.5 text-sm">
      <input type="checkbox" {...props} className="size-4 accent-accent" />
      {label}
    </label>
  );
}

/** Primitivas compuestas de formularios del panel (compatibles con Server Components). */
export const FormField = {
  Root: FormFieldRoot,
  Label: FormFieldLabel,
  Input: FormFieldInput,
  TextArea: FormFieldTextArea,
  Select: FormFieldSelect,
  Hint: FormFieldHint,
  Checkbox: FormFieldCheckbox,
};
