import { env } from '../env';

export const sessionCookie = (expires: Date) => ({ httpOnly: true, secure: env().APP_URL.startsWith('https://'), sameSite: 'lax' as const, path: '/', expires });
