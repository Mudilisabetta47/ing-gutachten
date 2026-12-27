export async function onRequestError(error: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { reportError } = await import('./server/monitoring');
    reportError(error, { path: request.path, method: request.method });
  }
}
