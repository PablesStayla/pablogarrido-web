/**
 * Tests de carga con k6 para el panel de administración y endpoints públicos.
 *
 * Uso:
 *   k6 run k6.load-test.js
 *
 * Variables de entorno:
 *   BASE_URL: URL del servidor bajo prueba (default: http://localhost:3000)
 *   AUTH_TOKEN: Token de sesión de administrador (para endpoints protegidos)
 */

import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const AUTH_TOKEN = __ENV.AUTH_TOKEN || "";

// Métricas personalizadas
const errorRate = new Counter("errors");
const responseTime = new Trend("response_time");

// Opciones de carga
export const options = {
  stages: [
    { duration: "30s", target: 10 },  // Ramp up
    { duration: "1m", target: 10 },   // Sostener
    { duration: "30s", target: 50 },  // Pico
    { duration: "1m", target: 50 },   // Sostener pico
    { duration: "30s", target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],  // 95% de peticiones < 500ms
    http_req_failed: ["rate<0.05"],     // < 5% de peticiones fallan
    errors: ["count<10"],               // < 10 errores totales
  },
};

const authHeaders = AUTH_TOKEN
  ? { Authorization: `Bearer ${AUTH_TOKEN}` }
  {};

// ── Endpoints públicos ──
export function testPublicCourses() {
  const res = http.get(`${BASE_URL}/api/public/courses`);
  const ok = check(res, {
    "courses status is 200": (r) => r.status === 200,
    "courses response time < 500ms": (r) => r.timings.duration < 500,
  });
  if (!ok) errorRate.add(1);
  responseTime.add(res.timings.duration);
  sleep(1);
}

export function testPublicTemplates() {
  const res = http.get(`${BASE_URL}/api/public/templates`);
  const ok = check(res, {
    "templates status is 200": (r) => r.status === 200,
  });
  if (!ok) errorRate.add(1);
  responseTime.add(res.timings.duration);
  sleep(1);
}

// ── Health check ──
export function testHealth() {
  const res = http.get(`${BASE_URL}/api/health`);
  const ok = check(res, {
    "health status is 200": (r) => r.status === 200,
    "health has status field": (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.status === "ok" || body.status === "degraded";
      } catch {
        return false;
      }
    },
  });
  if (!ok) errorRate.add(1);
  responseTime.add(res.timings.duration);
  sleep(1);
}

// ── Endpoints de admin (requieren autenticación) ──
export function testAdminProjects() {
  const res = http.get(`${BASE_URL}/api/admin/projects`, {
    headers: authHeaders,
  });
  const ok = check(res, {
    "admin projects status is 200 or 401": (r) =>
      r.status === 200 || r.status === 401,
  });
  if (!ok) errorRate.add(1);
  responseTime.add(res.timings.duration);
  sleep(1);
}

export function testAdminMetrics() {
  const res = http.get(`${BASE_URL}/api/admin/metrics`, {
    headers: authHeaders,
  });
  const ok = check(res, {
    "admin metrics status is 200 or 401": (r) =>
      r.status === 200 || r.status === 401,
  });
  if (!ok) errorRate.add(1);
  responseTime.add(res.timings.duration);
  sleep(1);
}

// ── Escenario principal: mezcla de endpoints ──
export default function () {
  const scenario = Math.random();

  if (scenario < 0.4) {
    testPublicCourses();
  } else if (scenario < 0.7) {
    testHealth();
  } else if (scenario < 0.9) {
    testAdminProjects();
  } else {
    testAdminMetrics();
  }
}
