/** Estado de publicación derivado de `status` + `publishAt`. Módulo puro. */

export type PublishState = "published" | "scheduled" | "draft";

export function publishState(
  status: string,
  publishAt: Date | null | undefined,
  now: Date = new Date(),
): PublishState {
  if (status !== "published") return "draft";
  if (publishAt && publishAt.getTime() > now.getTime()) return "scheduled";
  return "published";
}

export const PUBLISH_LABELS: Record<PublishState, string> = {
  published: "Publicado",
  scheduled: "Programado",
  draft: "Borrador",
};
