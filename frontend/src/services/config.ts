import { connectedService } from './connected';
import { createDemo } from './demo';
import type { PrecinctService } from './precinct';
import { userToken, type Account } from './auth';

export function configuredService(account?: Account): PrecinctService {
  const mode = process.env.EXPO_PUBLIC_REPORT_MODE || 'demo';
  if (mode === 'demo') return createDemo();
  const loopback =
    typeof window === 'undefined' ||
    !window.location ||
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  try {
    if (mode !== 'local' && mode !== 'test' && mode !== 'shared') throw new Error('Unknown mode');
    return connectedService({
      mode,
      development: __DEV__ && loopback,
      baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
      getAccessToken: mode === 'shared' && account ? userToken(account) : undefined,
    });
  } catch {
    // Misconfiguration must never reveal demo data or send an unauthenticated request.
    const unavailable = async (): Promise<never> => {
      throw new Error('Missing API configuration');
    };
    return { mode: 'shared', load: unavailable, submit: unavailable, ask: unavailable };
  }
}
