import { Icon, icons } from "@/components/icons";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <span id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-accent">
      <Icon path={icons.x} className="size-3.5 shrink-0" />
      <span>{message}</span>
    </span>
  );
}
