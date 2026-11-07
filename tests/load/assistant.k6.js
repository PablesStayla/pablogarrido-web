/**
 * Carga sintética barata sobre el asistente IA (modo recuperación local,
 * sin claves externas). Reproduccion:
 *   BASE_URL=http://127.0.0.1:3000 k6 run tests/load/assistant.k6.js
 *
 * Criterio de aceptación (nightly):
 *  - < 1% de peticiones fallidas · p95 < 1500 ms en runner frío
 *  - Respuestas con `mode` y `reply` no vacío (contrato mínimo del widget)
 */
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3000";
const QUESTIONS = [
  "¿Cuál es la experiencia de Pablo?",
  "¿Está disponible para oportunidades?",
  "Explícame la flotación",
  "¿Qué proyectos ha liderado?",
  "¿Cómo descargo su CV?",
];
export const options = {
  vus: 10,
  duration: "30s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
  },
};
export default function () {
  const body = JSON.stringify({
    locale: "es",
    messages: [
      { role: "user", content: QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)] },
    ],
  });
  const res = http.post(`${BASE_URL}/api/assistant`, body, {
    headers: {
      "Content-Type": "application/json",
      // Mismo origen (proxy/CSP del sitio): sin él, 403.
      Origin: BASE_URL,
      "User-Agent": "Mozilla/5.0 (compatible; k6-nightly-load/1.0)",
    },
  });
  check(res, {
    "status 200": (r) => r.status === 200,
    "body parseable": (r) => {
      try {
        return Boolean(JSON.parse(r.body)?.reply);
      } catch {
        return false;
      }
    },
  });
}
