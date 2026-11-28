/**
 * At server start: keep a way to run work outside any request, start keeping
 * a record of the server, and print the setup code if the dashboard has no
 * account yet.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { keepOutsideRequests } = await import('@/lib/background');
  keepOutsideRequests();
  const { monitorEnabled, startMonitor } =
    await import('@/lib/monitor/monitor');
  if (monitorEnabled()) startMonitor();
  // Not awaited, and never throwing: Next keeps a failed register() and
  // answers every request with it, so a database still starting (as after a
  // power cut, when Postgres and dash start together) would take the whole
  // dashboard down until it's restarted
  void printSetupCodeWhenReady();
}

/** How long to wait before asking the database again. */
const RETRY_MS = 5_000;
/** How many times to ask: a few minutes of waiting for it to start. */
const TRIES = 60;

/**
 * Prints the setup code once the database answers and has no account. If it
 * never answers, /setup still makes and prints the code when it's first
 * opened, so giving up loses nothing.
 */
async function printSetupCodeWhenReady() {
  const { setTimeout: wait } = await import('node:timers/promises');
  const { hasAccount } = await import('@/lib/auth/session');
  const { setupCode } = await import('@/lib/auth/setup');
  for (let tries = 1; ; tries++) {
    try {
      if (!(await hasAccount())) setupCode();
      return;
    } catch (error) {
      if (tries === TRIES) {
        console.error('Could not check for an account at start:', error);
        return;
      }
      await wait(RETRY_MS);
    }
  }
}
