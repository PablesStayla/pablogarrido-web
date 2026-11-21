import { createHmac } from "node:crypto";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { analyticsEvents } from "@/db/schema";
import {
  detectBrowser,
  detectDevice,
  isBotUserAgent,
  resolveCountry,
} from "@/lib/analytics/detect";
import {
  cleanCampaign,
  EVENT_NAMES,
  isLocalHostname,
  PUBLIC_PATHS,
  safeLabel,
} from "@/lib/analytics/shared";
import { dailyVisitorId } from "@/lib/analytics/visitor";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { isSameOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";
const eventSchema = z
  .object({
    id: z.uuid(),
    pageId: z.uuid(),
    name: z.enum(EVENT_NAMES),
    path: z.string().refine((path) => PUBLIC_PATHS.includes(path)),
    label: z.string().max(80).default("").refine(safeLabel),
    value: z.number().finite().min(0).max(60000).default(0),
    activeSeconds: z.number().int().min(0).max(3600).default(0),
    scrollDepth: z.number().int().min(0).max(100).default(0),
  })
  .strict();
const payloadSchema = z
  .object({
    sessionId: z.uuid(),
    source: z
      .string()
      .max(100)
      .regex(/^[a-zA-Z0-9_. -]+$/),
    campaign: z.string().max(64),
    events: z.array(eventSchema).min(1).max(20),
  })
  .strict();

const empty = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
const reject = (status: number) => new Response(null, { status });

const MAX_PAYLOAD_BYTES = 16000;

/** IP del cliente según la plataforma; solo alimenta el hash diario en memoria. */
function clientIp(request: NextRequest): string {
  const forwarded =
    request.headers.get("x-forwarded-for") ?? request.headers.get("x-vercel-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim().slice(0, 100) || "unknown";
}

/** Filtros perimetrales: cualquier respuesta distinta de null detiene la ingesta. */
async function perimeterRejection(request: NextRequest): Promise<Response | null> {
  if (process.env.ANALYTICS_DISABLED === "true") return empty();
  if (!isSameOrigin(request)) return reject(403);
  if (!process.env.DATABASE_URL?.trim()) return empty();
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return empty();
  if (isLocalHostname(request.nextUrl.hostname) && process.env.ANALYTICS_ALLOW_LOCALHOST !== "true")
    return empty();
  const ua = request.headers.get("user-agent") ?? "";
  if (isBotUserAgent(ua)) return empty();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token && (await verifySessionToken(token))) return empty();
  if (Number(request.headers.get("content-length")) > MAX_PAYLOAD_BYTES) return reject(413);
  return null;
}

type ParseResult =
  | { ok: true; data: z.infer<typeof payloadSchema> }
  | { ok: false; response: Response };

async function parsePayload(request: NextRequest): Promise<ParseResult> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES)
    return { ok: false, response: reject(413) };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, response: reject(400) };
  }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return { ok: false, response: reject(400) };
  return { ok: true, data: parsed.data };
}

async function persistEvents(
  data: z.infer<typeof payloadSchema>,
  request: NextRequest,
  secret: string | undefined,
  ua: string,
): Promise<Response> {
  const resolvedSecret = secret ?? "local-analytics-development";
  const digest = (value: string) =>
    createHmac("sha256", resolvedSecret).update(value).digest("hex");
  const now = Date.now();
  const visitorId = dailyVisitorId(resolvedSecret, now, clientIp(request), ua);
  const sessionId = digest(`session:${data.sessionId}`);
  const db = await getDb();
  // Límite persistente, compartido entre instancias; el filtrado perimetral complementa esto.
  const [recent] = await db
    .select({ n: count() })
    .from(analyticsEvents)
    .where(
      and(eq(analyticsEvents.sessionId, sessionId), gte(analyticsEvents.createdAt, now - 60000)),
    );
  if (recent.n + data.events.length > 100) return reject(429);
  const device = detectDevice(ua);
  const browser = detectBrowser(ua);
  const country = resolveCountry(
    process.env.VERCEL === "1",
    request.headers.get("x-vercel-ip-country"),
  );
  await db.transaction(async (tx) => {
    for (const event of data.events) {
      const id = digest(`${visitorId}:${event.id}`);
      await tx
        .insert(analyticsEvents)
        .values({
          ...event,
          id,
          pageId: digest(`${visitorId}:${event.pageId}`),
          visitorId,
          sessionId,
          source: data.source,
          campaign: cleanCampaign(data.campaign),
          device,
          browser,
          country,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: analyticsEvents.id,
          set: {
            activeSeconds: sql`greatest(${analyticsEvents.activeSeconds}, ${event.activeSeconds})`,
            scrollDepth: sql`greatest(${analyticsEvents.scrollDepth}, ${event.scrollDepth})`,
            value: event.value,
            updatedAt: now,
          },
          setWhere: and(
            eq(analyticsEvents.sessionId, sessionId),
            eq(analyticsEvents.name, event.name),
          ),
        });
    }
    // Retención acotada: evita crecer indefinidamente en el plan gratuito.
    await tx.delete(analyticsEvents).where(lt(analyticsEvents.createdAt, now - 180 * 86400000));
  });
  return empty();
}

export async function POST(request: NextRequest) {
  const rejected = await perimeterRejection(request);
  if (rejected) return rejected;
  const parsed = await parsePayload(request);
  if (!parsed.ok) return parsed.response;
  const secret = process.env.ANALYTICS_SECRET ?? process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") return reject(503);
  try {
    return await persistEvents(
      parsed.data,
      request,
      secret,
      request.headers.get("user-agent") ?? "",
    );
  } catch (error) {
    console.error(
      "[analytics] no se pudieron registrar eventos",
      error instanceof Error ? error.name : "error",
    );
    return reject(503);
  }
}
