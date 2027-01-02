<script lang="ts">
  // One song on several devices: how it stands, what would be sent, and what to do when two of them differ.
  import { Cloud, CloudOff, Copy, CornerUpLeft, History, RefreshCw, Trash2 } from "lucide-svelte";
  import { askSure } from "../question.svelte";
  import { ago, size } from "../songs/find";
  import { doors, tell, trash, tried } from "../songs/songs.svelte";
  import { exchange } from "../exchange/client.svelte";
  import { again, asCopy, cloud, compared, goBackTo, history, inUse, keepBoth, standing, unlink, useMine, useTheirs, visit, weighed, type Weighed } from "./cloud.svelte";
  import type { Kept } from "./vault";
  let { song, name, back }: { song: string; name: string; back: () => void } = $props();
  const link = $derived(cloud.links[song]),
    now = $derived(standing(song)),
    host = $derived(exchange.at.replace(/^https?:\/\//, ""));
  let busy = $state(""),
    weighing = $state(false),
    what = $state.raw<Weighed>(),
    older = $state.raw<Kept[]>(),
    other = $state.raw<{ list: string[]; here: number; there: number }>();
  const many = (n: number, one: string) => `${n} ${n === 1 ? one : one + "s"}`;
  async function once(is: string, run: () => Promise<unknown>) {
    if (busy) return;
    busy = is;
    await tried(run);
    busy = "";
  }
  const weigh = () => once("weigh", async () => { weighing = true; what = await weighed(song).finally(() => (weighing = false)); });
  const mine = async () => { if (await askSure("Use the one from this device?", "It becomes the newest in the cloud, and your other devices take it in. The other one is still there, among the older ones.", "Use this one", false)) await once("mine", () => useMine(song).then(() => (other = undefined))); };
  const theirs = async () => { if (await askSure("Use the other one?", `It comes from ${link.there!.device}, and takes the place of the one here. The one here is kept as a version, so you can go back to it.`, "Use that one", false)) await once("theirs", () => useTheirs(song).then(() => (other = undefined))); };
  async function stop() {
    if (await askSure(`Stop syncing ${name} on this device?`, "It stays here and goes on as a project of its own. What is in the cloud stays there, and your other devices go on.", "Stop syncing it", false)) await once("stop", async () => { await unlink(song); what = undefined; tell(`${name} is on this device only. The cloud has it as it was.`); });
  }
  async function remove() {
    if (!(await askSure(`Remove ${name} from this device?`, `It goes to the trash here. It stays in the cloud and on your other devices, and you can get it again from your cloud.${now.is !== "synced" ? " What you have done here lately has not been sent yet." : ""}`, "Remove it from this device"))) return;
    // The page of it goes before it does.
    const id = song;
    await once("remove", async () => { await unlink(id); back(); await trash([id]); });
  }
  const when = (t: number) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
</script>

<section aria-label="On your other devices">
  <div class="line"><h3>On your other devices</h3><span class="grow"></span>{#if !link && !what}<button class="bordered" disabled={!!busy} onclick={weigh}><Cloud />Sync this project…</button>{/if}</div>
  {#if !link}
    {#if what}
      <p>About <b>{size(what.bytes)}</b>: the project, with its patch, code, arrangement, scenes and notes, and {what.files ? many(what.files, "file") + " of yours that it plays" : "no files of your own"}. It is sealed in this browser before it is sent, and nobody at {host} can read it.</p>
      <p>Versions you have saved by hand and the sound of your takes stay here. So does what a guest has on trial, until you keep it.</p>
      {#if what.missing.length}<p class="warn">Not in this browser, so it cannot go along: {what.missing.join(", ")}. The copy will not be complete.</p>{/if}
      {#if what.outside.length}<p>Fetched from elsewhere when it plays, and not sent: {what.outside.join(", ")}.</p>{/if}
      <div class="tasks"><button class="bordered strong" onclick={() => visit(song, what)}><Cloud />Go on at {host}</button><button onclick={() => (what = undefined)}>Cancel</button></div>
    {:else}<p>{weighing ? "Looking at what is in it…" : "It is on this device only. You can keep a sealed copy in your cloud and go on with it somewhere else."}</p>{/if}
  {:else}
    <p class="stands" role="status" data-is={now.is}><i></i><span>{now.text}{now.is === "synced" || link.saved ? `. ${now.is === "synced" ? "Sent" : "Last sent"} ${ago(link.saved)}` : ""}.</span></p>
    {#if now.is === "conflict"}
      <p>Nothing has been lost, and nothing is sent or taken in until you choose.</p>
      {#if other}<div class="what"><p>Here it was worked on {other.here ? ago(other.here) : "lately"}, and the other was sent {ago(other.there)}. Different:</p><ul>{#each other.list as d}<li>{d}</li>{/each}</ul></div>{/if}
      <div class="tasks">
        <button class="bordered strong" disabled={!!busy} onclick={() => once("both", () => keepBoth(song))}><Copy />Keep both</button>
        {#if !other}<button class="bordered" disabled={!!busy} onclick={() => once("compare", async () => (other = await compared(song)))}>{busy === "compare" ? "Comparing…" : "Compare"}</button>{/if}
        <button class="bordered" disabled={!!busy} onclick={mine}>Use this one</button>
        <button class="bordered" disabled={!!busy || inUse(song)} title={inUse(song) ? "Stop the music first" : undefined} onclick={theirs}>Use the other one</button>
      </div>
      {#if inUse(song)}<p>It is being played here, so nothing takes its place now.</p>{/if}
    {:else if now.is === "update"}
      <div class="tasks"><button class="bordered strong" disabled={!!busy || inUse(song)} onclick={() => once("theirs", () => useTheirs(song))}>{busy === "theirs" ? "Taking it in…" : "Take it in"}</button></div>
      <p>{inUse(song) ? "It is being played here. You can take the newer one in when it has stopped." : "The one here is kept as a version first."}</p>
    {:else if now.is === "deleted"}
      <div class="tasks"><button class="bordered strong" disabled={!!busy} onclick={() => once("stop", () => unlink(song))}>Keep it on this device</button><button class="bordered" disabled={!!busy} onclick={() => once("again", async () => (await unlink(song), (what = await weighed(song))))}>Send it again…</button><button disabled={!!busy} onclick={remove}><Trash2 />Remove it here too</button></div>
      <p>It can also be brought back in your cloud for a while.</p>
    {:else if now.way}
      <div class="tasks">{#if now.way === "cloud"}<button class="bordered strong" onclick={() => visit()}>Open your cloud</button>{:else if now.way === "send"}<button class="bordered strong" disabled={!!busy} onclick={mine}>Send this one</button>{:else}<button class="bordered" onclick={() => again(song)}><RefreshCw />Try again</button>{/if}</div>
    {/if}
    {#if older}
      <h4>Older ones in the cloud</h4>
      <ul class="kept">{#each older as v (v.n)}<li><div><b>{when(v.made)}</b><small>{[v.device, size(v.bytes), v.name !== name && `called ${v.name} then`, v.until ? `kept until ${when(v.until)}` : "the newest"].filter(Boolean).join(" · ")}</small></div>
        <div class="tasks"><button disabled={!!busy} aria-label={`Open the one from ${when(v.made)} as a copy`} onclick={() => once("copy", async () => doors.collect("song:" + (await asCopy(song, v.n, when(v.made)))))}><Copy />As a copy</button>{#if v.until}<button disabled={!!busy || inUse(song) || now.is === "conflict"} aria-label={`Go back to the one from ${when(v.made)}`} onclick={async () => { if (await askSure("Go back to it?", "The project becomes what it was then, here and on your other devices. How it is now is kept as a version first.", "Go back to it", false)) await once("back", () => goBackTo(song, v.n)); }}><CornerUpLeft />Go back to it</button>{/if}</div></li>{/each}</ul>
    {/if}
    <div class="tasks">
      {#if !older && link.saved && !link.gone}<button disabled={!!busy} onclick={() => once("history", async () => (older = await history(song)))}><History />Older ones</button>{/if}
      <button onclick={() => visit()}><Cloud />Your cloud</button>
      {#if !link.gone}<button disabled={!!busy} onclick={stop}><CloudOff />Stop syncing</button><button disabled={!!busy} onclick={remove}><Trash2 />Remove from this device</button>{/if}
    </div>
  {/if}
</section>

<style>
  section {
    display: grid;
    gap: 8px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  h3 {
    font: 750 17px/1.2 var(--display);
  }
  h4 {
    margin: 6px 0 0;
    font-size: 13.5px;
  }
  p,
  small {
    margin: 0;
    color: var(--sub);
    line-height: 1.5;
  }
  .line,
  .stands {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .grow {
    flex: 1;
  }
  .stands {
    align-items: baseline;
    color: var(--ink);
  }
  .stands i {
    flex: none;
    width: 9px;
    height: 9px;
    background: var(--sub);
  }
  [data-is="synced"] i {
    background: var(--accent);
  }
  [data-is="conflict"] i,
  [data-is="wrong"] i,
  [data-is="deleted"] i,
  .warn {
    color: var(--bad);
  }
  [data-is="conflict"] i,
  [data-is="wrong"] i,
  [data-is="deleted"] i {
    background: var(--bad);
  }
  .tasks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    min-height: 40px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
  .strong :global(svg) {
    color: inherit;
  }
  .what {
    padding: 10px 12px;
    border: 1px solid var(--line);
  }
  .what ul {
    margin: 4px 0 0;
    padding-left: 18px;
    color: var(--soft);
    line-height: 1.6;
  }
  .kept {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .kept li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
  }
  .kept li > div:first-child {
    display: grid;
    min-width: 0;
  }
</style>
