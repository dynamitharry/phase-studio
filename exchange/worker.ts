// On Cloudflare: a D1 database, an R2 bucket and this. See docs/exchange.md.
import { answer, type Env } from "./service";
export default {
  fetch: (request: Request, env: Env) => answer(request, env, request.headers.get("cf-connecting-ip") ?? ""),
};
