import { createHmac } from "node:crypto";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import { after, type NextRequest } from "next/server";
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
  isTrackablePublicPath,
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
    path: z.string().max(120).refine(isTrackablePublicPath),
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

function hasOptOutHeader(headers: Headers): boolean {
  return headers.get("dnt") === "1" || headers.get("sec-gpc") === "1";
}

function isLocalBlocked(hostname: string): boolean {
  return isLocalHostname(hostname) && process.env.ANALYTICS_ALLOW_LOCALHOST !== "true";
}

function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function isBotRequest(headers: Headers): boolean {
  return isBotUserAgent(headers.get("user-agent") ?? "");
}

function isSilentSkip(request: NextRequest): boolean {
  if (!hasDatabaseUrl() || hasOptOutHeader(request.headers)) return true;
  return isLocalBlocked(request.nextUrl.hostname) || isBotRequest(request.headers);
}

async function hasActiveAdminSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return Boolean(token && (await verifySessionToken(token)));
}

async function shouldSilence(request: NextRequest): Promise<boolean> {
  if (process.env.ANALYTICS_DISABLED === "true") return true;
  if (isSilentSkip(request)) return true;
  return hasActiveAdminSession(request);
}

/** Filtros perimetrales: cualquier respuesta distinta de null detiene la ingesta. */
async function perimeterRejection(request: NextRequest): Promise<Response | null> {
  if (process.env.ANALYTICS_DISABLED === "true") return empty();
  if (!isSameOrigin(request)) return reject(403);
  if (await shouldSilence(request)) return empty();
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
  });
  // Retención acotada en segundo plano (`after`): no bloquea la respuesta 204.
  after(async () => {
    try {
      await db.delete(analyticsEvents).where(lt(analyticsEvents.createdAt, now - 180 * 86400000));
    } catch (error) {
      console.warn(
        "[analytics] error en purga diferida:",
        error instanceof Error ? error.name : "error",
      );
    }
  });
  return empty();
}

function resolveAnalyticsSecret(): string | undefined {
  return process.env.ANALYTICS_SECRET ?? process.env.AUTH_SECRET;
}

function missingProductionSecret(secret: string | undefined): boolean {
  return !secret && process.env.NODE_ENV === "production";
}

async function safePersistEvents(
  data: z.infer<typeof payloadSchema>,
  request: NextRequest,
  secret: string | undefined,
): Promise<Response> {
  try {
    const ua = request.headers.get("user-agent") ?? "";
    return await persistEvents(data, request, secret, ua);
  } catch (error) {
    console.error(
      "[analytics] no se pudieron registrar eventos",
      error instanceof Error ? error.name : "error",
    );
    return reject(503);
  }
}

export async function POST(request: NextRequest) {
  const rejected = await perimeterRejection(request);
  if (rejected) return rejected;
  const parsed = await parsePayload(request);
  if (!parsed.ok) return parsed.response;
  const secret = resolveAnalyticsSecret();
  if (missingProductionSecret(secret)) return reject(503);
  return safePersistEvents(parsed.data, request, secret);
}
