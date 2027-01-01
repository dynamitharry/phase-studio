import { DurableObject } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { dashboard } from "./dashboard";

const hour = 3600000;
export type Presence = {
  token: string;
  hosted: boolean;
  guests: number;
  expires: number;
  opened: boolean;
};
export type Summary = {
  now: number;
  rooms: number;
  playing: number;
  guests: number;
  waiting: number;
  hours: number[];
};

// One private object. Only membership changes reach it. Never send a room code or socket data.
export class Monitor extends DurableObject<unknown> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS live(token TEXT PRIMARY KEY, hosted INTEGER, guests INTEGER, expires INTEGER)",
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS starts(bucket INTEGER PRIMARY KEY, n INTEGER)",
    );
  }
  async update(p: Presence) {
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      if (p.expires <= now) {
        this.sql.exec("DELETE FROM live WHERE token=?", p.token);
        return;
      }
      if (
        p.opened &&
        !this.sql.exec("SELECT 1 FROM live WHERE token=?", p.token).toArray()
          .length
      ) {
        this.sql.exec(
          "INSERT INTO starts VALUES (?,1) ON CONFLICT(bucket) DO UPDATE SET n=n+1",
          Math.floor(now / hour),
        );
      }
      this.sql.exec(
        "INSERT OR REPLACE INTO live VALUES (?,?,?,?)",
        p.token,
        +p.hosted,
        p.guests,
        p.expires,
      );
    });
    if ((await this.ctx.storage.getAlarm()) === null)
      await this.ctx.storage.setAlarm(now + hour);
  }
  async alarm() {
    const now = Date.now();
    this.sql.exec("DELETE FROM live WHERE expires<=?", now);
    this.sql.exec(
      "DELETE FROM starts WHERE bucket<=?",
      Math.floor(now / hour) - 168,
    );
    if (
      this.sql
        .exec("SELECT 1 FROM starts UNION ALL SELECT 1 FROM live LIMIT 1")
        .toArray().length
    )
      await this.ctx.storage.setAlarm(now + hour);
  }
  snapshot(): Summary {
    const now = Date.now(),
      first = Math.floor(now / hour) - 167,
      hours = Array<number>(168).fill(0);
    for (const { bucket, n } of this.sql.exec<{ bucket: number; n: number }>(
      "SELECT * FROM starts WHERE bucket>=?",
      first,
    ))
      hours[bucket - first] = n;
    const [counts] = this.sql
      .exec<{
        rooms: number;
        playing: number;
        guests: number;
        waiting: number;
      }>(
        `
      SELECT coalesce(sum(hosted),0) rooms, count(*) FILTER(WHERE hosted=1 AND guests>0) playing,
      coalesce(sum(guests),0) guests, count(*) FILTER(WHERE hosted=0) waiting FROM live WHERE expires>?`,
        now,
      )
      .toArray();
    return { now, hours, ...counts };
  }
}

export type Monitoring = {
  MONITOR: DurableObjectNamespace<Monitor>;
  ACCESS_ISSUER?: string;
  ACCESS_AUD?: string;
};
let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
let team = "";
export async function admin(request: Request, env: Monitoring) {
  const issuer = env.ACCESS_ISSUER,
    audience = env.ACCESS_AUD;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const headers = {
    "cache-control": "private, no-store",
    "referrer-policy": "no-referrer",
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex, nofollow",
  };
  const denied = () =>
    new Response("Access required", { status: 403, headers });
  if (
    request.method !== "GET" ||
    new URL(request.url).hostname !== "together.openphase.app" ||
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !audience ||
    !token
  )
    return denied();
  try {
    if (!keys || team !== issuer) {
      keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
      team = issuer;
    }
    await jwtVerify(token, keys, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
  } catch {
    return denied();
  }
  try {
    const stats = await env.MONITOR.getByName("summary").snapshot();
    return new Response(dashboard(stats), {
      headers: { ...headers, "content-type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Statistics unavailable", { status: 503, headers });
  }
}
