import type { Summary } from "./monitor";

export function dashboard({
  now,
  rooms,
  playing,
  guests,
  waiting,
  hours,
}: Summary) {
  const values = hours.slice(-24),
    max = Math.max(1, ...values);
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  const time = (offset: number) =>
    new Date(now - offset * 3600000).toISOString().slice(11, 13);
  const tiles = [
    [rooms, "Open rooms", "Host connected"],
    [playing, "Together", "Host + at least one guest"],
    [guests, "Guests", "Connected guest devices"],
    [waiting, "Reconnecting", "Rooms without a host"],
  ];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="30"><title>Play Together · Phase Admin</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#09090b;color:#f6f5fa;font:14px/1.5 ui-monospace,monospace}
main{width:min(1020px,94%);margin:5vh auto}header,.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{padding-bottom:18px;border-bottom:1px solid #343438}strong,h1,h2,b{font-family:system-ui,sans-serif;letter-spacing:-.04em}
strong{font-size:23px}h1{font-size:clamp(28px,5vw,46px);margin:28px 0 18px}h2{font-size:20px;margin:0}
small,footer,span{color:#aaaab6;font-size:12px}a{color:#d0bbff}em{color:#5ce5ba;font-style:normal}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
article,section{background:#131317;border:1px solid #2d2d34;padding:clamp(12px,2vw,24px);border-radius:8px}
b{display:block;font-size:44px}article:first-child b{color:#5ce5ba}section{margin:12px 0 22px}
.chart{margin:28px 0;display:grid;grid-template-columns:repeat(24,1fr);gap:4px;text-align:center;font-size:12px}
.bar{height:124px;display:flex;align-items:end;border-bottom:1px solid #49484f;margin:6px 0}
i{background:#b49aff;display:block;width:100%;border-radius:2px 2px 0 0}.chart div:last-child i{background:#5ce5ba}
footer{line-height:1.9}@media(max-width:720px){.grid{grid-template-columns:1fr 1fr}.chart{grid-template-columns:repeat(12,1fr);row-gap:14px}.bar{height:68px}.chart,small{font-size:10px}}
</style><main><header><strong>Phase <span>/ ADMIN</span></strong><span><em>●</em> ${new Date(now).toISOString().slice(11, 19)} UTC · <a href="/admin">Refresh</a></span></header>
<h1>Play Together</h1><div class="grid">${tiles.map(([n, title, sub]) => `<article>${title}<b>${n}</b><small>${sub}</small></article>`).join("")}</div>
<section><div class="row"><h2>Rooms opened</h2><span>24 hours · ${sum(values)} &nbsp; 7 days · ${sum(hours)}</span></div>
<div class="chart">${values.map((n, j) => `<div title="${time(23 - j)}:00 UTC · ${n} rooms">${n}<div class="bar"><i style="height:${(100 * n) / max}%"></i></div><small>${time(23 - j)}</small></div>`).join("")}</div>
<div class="row"><span>Hourly totals · UTC</span><em>Current hour in progress</em></div></section>
<footer>Updates every 30 seconds. Totals include the current hour. Rejoining a room does not count as a new room.<br>
Counts reflect connections, not musical activity. Guest counts include devices waiting for a host.<br>
No names, room codes, music or recordings in these statistics.</footer></main></html>`;
}
