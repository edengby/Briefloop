const SENSITIVE_KEYS = new Set([
  "demo_key",
  "password",
  "api_key",
  "apikey",
  "secret",
  "token",
  "authorization",
]);

export function redactSensitiveData(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((v) => redactSensitiveData(v));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
        continue;
      }
      out[k] = redactSensitiveData(v);
    }
    return out;
  }
  return value;
}

export function safeJsonForLog(value: unknown): string {
  return JSON.stringify(redactSensitiveData(value));
}