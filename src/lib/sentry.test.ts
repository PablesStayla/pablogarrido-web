import { describe, expect, it } from "vitest";
import {
  buildSentryBaseOptions,
  isSafeSentryHost,
  parseSentryDsn,
  resolveSentryDsn,
  SENTRY_TUNNEL_PATH,
  scrubSentryEvent,
  validateSentryEnvelope,
} from "./sentry";

const VALID_DSN = "https://abc123public@o450012.ingest.us.sentry.io/987654";

describe("parseSentryDsn", () => {
  it("parsea un DSN válido de Sentry SaaS y calcula envelopeUrl", () => {
    const parsed = parseSentryDsn(`  ${VALID_DSN}  `);
    expect(parsed).toEqual({
      raw: VALID_DSN,
      publicKey: "abc123public",
      host: "o450012.ingest.us.sentry.io",
      projectId: "987654",
      envelopeUrl: "https://o450012.ingest.us.sentry.io/api/987654/envelope/",
    });
  });

  it("soporta prefijo de ruta para despliegues autoalojados HTTPS", () => {
    const parsed = parseSentryDsn("https://key99@sentry.ejemplo.cl/subruta/42");
    expect(parsed?.envelopeUrl).toBe("https://sentry.ejemplo.cl/subruta/api/42/envelope/");
    expect(parsed?.projectId).toBe("42");
  });

  it("rechaza DSN vacíos, no HTTPS, sin projectId numérico o con credenciales extra", () => {
    expect(parseSentryDsn(undefined)).toBeNull();
    expect(parseSentryDsn("   ")).toBeNull();
    expect(parseSentryDsn("http://abc@o1.ingest.sentry.io/123")).toBeNull();
    expect(parseSentryDsn("https://abc:secret@o1.ingest.sentry.io/123")).toBeNull();
    expect(parseSentryDsn("https://abc@o1.ingest.sentry.io/no-numero")).toBeNull();
    expect(parseSentryDsn("https://abc@o1.ingest.sentry.io/123?x=1")).toBeNull();
    expect(parseSentryDsn("https://@o1.ingest.sentry.io/123")).toBeNull();
  });

  it("bloquea hosts internos o direcciones IP para evitar SSRF", () => {
    expect(isSafeSentryHost("localhost")).toBe(false);
    expect(isSafeSentryHost("127.0.0.1")).toBe(false);
    expect(isSafeSentryHost("metadata.google.internal")).toBe(false);
    expect(isSafeSentryHost("sentry.local")).toBe(false);
    expect(parseSentryDsn("https://abc@127.0.0.1/123")).toBeNull();
    expect(parseSentryDsn("https://abc@localhost/123")).toBeNull();
    expect(resolveSentryDsn("https://abc@localhost/123")).toBeUndefined();
    expect(resolveSentryDsn(VALID_DSN)).toBe(VALID_DSN);
  });
});

describe("validateSentryEnvelope", () => {
  const expected = parseSentryDsn(VALID_DSN);
  const encode = (value: string) => new TextEncoder().encode(value);

  it("acepta un sobre con DSN coincidente y devuelve el destino del servidor", () => {
    if (!expected) throw new Error("DSN esperado inválido");
    const envelope = `${JSON.stringify({ dsn: VALID_DSN, event_id: "1" })}\n{"type":"event"}\n{}`;
    const result = validateSentryEnvelope(encode(envelope), expected);
    expect(result).toEqual({ ok: true, envelopeUrl: expected.envelopeUrl });
  });

  it("bloquea SSRF cuando el host, proyecto o clave pública no coinciden", () => {
    if (!expected) throw new Error("DSN esperado inválido");
    const evilHost = `${JSON.stringify({ dsn: "https://abc123public@atacante.example/987654" })}\n{}`;
    const evilProject = `${JSON.stringify({ dsn: "https://abc123public@o450012.ingest.us.sentry.io/111" })}\n{}`;
    const evilKey = `${JSON.stringify({ dsn: "https://otraclave@o450012.ingest.us.sentry.io/987654" })}\n{}`;

    expect(validateSentryEnvelope(encode(evilHost), expected)).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateSentryEnvelope(encode(evilProject), expected)).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateSentryEnvelope(encode(evilKey), expected)).toMatchObject({
      ok: false,
      status: 400,
    });
  });

  it("rechaza sobres vacíos, malformados o que exceden el límite de tamaño", () => {
    if (!expected) throw new Error("DSN esperado inválido");
    expect(validateSentryEnvelope(new Uint8Array(), expected)).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateSentryEnvelope(encode("no-es-json\n{}"), expected)).toMatchObject({
      ok: false,
      status: 400,
    });
    const huge = encode(`${JSON.stringify({ dsn: VALID_DSN })}\n${"x".repeat(512)}`);
    expect(validateSentryEnvelope(huge, expected, 128)).toMatchObject({ ok: false, status: 413 });
  });
});

describe("scrubSentryEvent y buildSentryBaseOptions", () => {
  it("elimina querystring, cabeceras, cookies, cuerpo y usuario", () => {
    const event = scrubSentryEvent({
      request: {
        url: "https://pablogarrido.cl/proyectos?token=secreto#top",
        headers: { cookie: "session=abc" },
        cookies: { session: "abc" },
        data: { password: "123" },
      },
      user: { email: "persona@ejemplo.cl" },
    });

    expect(event.request).toEqual({ url: "https://pablogarrido.cl/proyectos#top" });
    expect(event.user).toBeUndefined();
  });

  it("preserva rutas relativas sin querystring y elimina URLs inválidas", () => {
    const relative = scrubSentryEvent({ request: { url: "/cv?email=test#exp" } });
    expect(relative.request).toEqual({ url: "/cv#exp" });

    const broken = scrubSentryEvent({ request: { url: "http://[invalid" } });
    expect(broken.request).toBeUndefined();
  });

  it("incluye el túnel /monitoring solo en el cliente y desactiva dataCollection", () => {
    const client = buildSentryBaseOptions({
      dsn: VALID_DSN,
      environment: "production",
      isClient: true,
    });
    const server = buildSentryBaseOptions({ dsn: VALID_DSN, environment: "production" });

    expect(client.tunnel).toBe(SENTRY_TUNNEL_PATH);
    expect("tunnel" in server).toBe(false);
    expect(client.dataCollection.userInfo).toBe(false);
    expect(client.dataCollection.cookies).toBe(false);
    expect(client.beforeSend).toBe(scrubSentryEvent);
  });
});
