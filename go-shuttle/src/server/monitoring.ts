/** Structured error reporting. Forwards to ERROR_WEBHOOK_URL when configured. */
// Reads process.env directly: error reporting must work even when configuration is invalid.
export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  const err = error instanceof Error ? error : new Error(String(error));
  const payload = {
    level: 'error',
    time: new Date().toISOString(),
    message: err.message,
    stack: err.stack,
    ...context,
  };
  console.error(JSON.stringify(payload));
  const url = process.env.ERROR_WEBHOOK_URL;
  if (url) {
    fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => {});
  }
}
