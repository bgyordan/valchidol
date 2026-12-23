// Код, който работи при заявка в Cloudflare (само /api/* и /files/*): дава връзките (DB, FILES, AI) на lib/.
import { env } from 'cloudflare:workers';
import { state } from '../shims/state';

export function useEnv() {
  state.env = env as unknown as Record<string, any>;
  return state.env;
}
