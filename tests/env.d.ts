import type { Bindings } from '../src/server/types';
declare global {
  namespace Cloudflare {
    interface Env extends Bindings {}
  }
}
