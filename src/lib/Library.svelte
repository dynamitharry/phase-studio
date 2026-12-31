<script lang="ts">
  import docs from "./reference.json";
  import { instruments, audition, cancelPreview } from "./library";
  import { onDestroy } from "svelte";
  import { clock } from "./playback.svelte";
  import {
    BookOpen,
    AudioLines,
    X,
    Search,
    Plus,
    Play,
    ChevronDown,
    ChevronRight,
    Copy,
  } from "lucide-svelte";
  let {
    tab,
    close,
    insert,
  }: {
    tab: string;
    close: () => void;
    insert: (value: string, append: boolean) => void;
  } = $props();
  let query = $state(""),
    category = $state("All"),
    selected = $state(""),
    limit = $state(50),
    notice = $state(""),
    list: HTMLElement;
  const sounds = instruments();
  const kinds = ["All", ...new Set(sounds.map((s) => s.kind))];
  const match = $derived(query.trim().toLowerCase().replace(/^\./, ""));
  let variants = $state<Record<string, number>>({});
  const matches = $derived(
    sounds
      .filter(
        (s) =>
          (category === "All" || s.kind === category) && s.name.includes(match),
      )
      .sort((a, b) => rank(b.name) - rank(a.name)),
  );
  function rank(name: string) {
    const n = name.toLowerCase();
    return n === match ? 2 : n.startsWith(match) ? 1 : 0;
  }
  const refs = $derived(
    docs
      .filter((d) =>
        [d.name, d.aliases, d.tags, d.description]
          .join(" ")
          .toLowerCase()
          .includes(match),
      )
      .sort((a, b) => rank(b.name) - rank(a.name)),
  );
  const ref = $derived(tab === "Reference");
  function reset() {
    limit = 50;
    selected = "";
    notice = "";
    list?.scrollTo(0, 0);
  }
  let current = 0;
  onDestroy(cancelPreview);
  async function preview(sound: (typeof sounds)[number]) {
    if (clock.status === "Paused") {
      notice = "Resume or stop playback to audition sounds.";
      return;
    }
    const id = ++current;
    notice = "Loading " + sound.name + "…";
    try {
      await audition(sound, variants[sound.name] || 0);
      if (current === id) notice = "Preview · " + sound.name;
    } catch {
      if (current === id)
        notice =
          "Could not play " +
          sound.name +
          ". Check the connection or try another sound.";
    }
  }
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      notice = "Copied";
    } catch {
      notice = "Select and copy the example manually.";
    }
  }
</script>

<aside aria-label="Strudel library">
  <div class="flex items-center gap-1">
    {#each ["Reference", "Sounds"] as name}
      <button
        class={{ chosen: tab === name }}
        onclick={() => {
          tab = name;
          category = "All";
          query = "";
          reset();
        }}
      >
        {#if name === "Reference"}<BookOpen />{:else}<AudioLines />{/if}{name}
      </button>
    {/each}
    <div class="grow"></div>
    <button title="Close" aria-label="Close library" onclick={close}><X /></button>
  </div>
  <label>
    <Search /><input
      placeholder={ref
        ? "Find a function, alias or effect…"
        : "Search sounds, e.g. piano, shaker, bd…"}
      type="search"
      bind:value={query}
      oninput={reset}
    />
  </label>
  {#if !ref}
    <div class="flex flex-wrap gap-1">
      {#each kinds as group}<button
          class={{ chosen: category === group }}
          onclick={() => {
            category = group;
            reset();
          }}
        >
          {group}
        </button>{/each}
    </div>
  {/if}
  <div class="status" aria-live="polite">
    {notice ||
      (ref
        ? refs.length + " entries · Strudel API"
        : matches.length + " sounds · Samples stream on demand")}
  </div>
  <div class="scroll" bind:this={list}>
    {#if ref}
      {#each refs.slice(0, limit) as d}
        <section>
          <button
            class="item"
            onclick={() => (selected = selected === d.name ? "" : d.name)}
            aria-expanded={selected === d.name}
          >
            {#if selected === d.name}<ChevronDown />{:else}<ChevronRight />{/if}
            <b>{d.name}</b><small class="truncate">{d.tags}</small>
          </button>
          {#if selected === d.name}
            <article>
              {#if d.aliases}<small>Aliases · {d.aliases}</small>{/if}
              <p>{d.description}</p>
              {#each d.params as param}<div class="param">{param}</div>{/each}
              {#each d.examples as example}
                <pre>{example}</pre>
                <div class="flex gap-2">
                  <button onclick={() => copy(example)}>
                    <Copy />Copy
                  </button><button onclick={() => insert(example, false)}>
                    <Plus />Insert at cursor
                  </button>
                </div>
              {/each}
              {#if !d.examples.length}<button
                  onclick={() => insert(d.name, false)}
                >
                  Insert name
                </button>{/if}
            </article>
          {/if}
        </section>
      {:else}<p>No matching references</p>{/each}
    {:else}
      {#each matches.slice(0, limit) as sound (sound.name)}
        <section class="flex items-center gap-1">
          <button
            class="preview"
            title={"Preview " + sound.name}
            onclick={() => preview(sound)}
          >
            <Play fill="currentColor" />
          </button>
          <button
            class="name truncate"
            title={"Insert name at cursor · " + sound.name}
            onclick={() =>
              insert(
                sound.name +
                  (variants[sound.name] ? ":" + variants[sound.name] : ""),
                false,
              )}
          >
            {sound.name}
          </button>
          <div class="grow"></div>
          {#if sound.count > 1}
            <select
              aria-label={sound.name + " variant"}
              value={variants[sound.name] ?? 0}
              onchange={(e) => {
                variants[sound.name] = Number(e.currentTarget.value);
                preview(sound);
              }}
            >
              {#each Array(sound.count) as _, i}<option value={i}>
                  :{i} / {sound.count}
                </option>{/each}
            </select>
          {:else}<small>{sound.kind}</small>{/if}
          <button
            title={"Add track · " + sound.name}
            onclick={() =>
              insert(
                '$: s("' +
                  sound.name +
                  (variants[sound.name] ? ":" + variants[sound.name] : "") +
                  '")',
                true,
              )}
          >
            <Plus />
          </button>
        </section>
      {:else}<p>No matching sounds</p>{/each}
    {/if}
    {#if (ref ? refs : matches).length > limit}<button
        class="more"
        onclick={() => (limit += 50)}
      >
        Show more
      </button>{/if}
  </div>
  <small>
    {#if ref}<a
        href="https://strudel.cc/learn/"
        target="_blank"
        rel="noreferrer"
      >
        Strudel documentation ↗
      </a> · Examples run only after Update{:else}<a href="https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE" target="_blank" rel="noreferrer">VCSL · CC0 ↗</a> Tap a name to insert it or +
      to add a track. Press Update to apply.{/if}
  </small>
</aside>

<style>
  aside {
    position: fixed;
    /* Above what closes a menu when it is pressed, or the first press in here would close this. */
    z-index: 45;
    right: 0;
    top: 0;
    bottom: 0;
    width: min(470px, 49vw);
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--panel);
    border-left: 2px solid var(--ink);
    padding: 14px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 10px 12px;
    background: var(--lift);
    color: var(--sub);
  }
  input {
    flex: 1;
    outline: none;
    color: white;
    font: 13px var(--ui);
  }
  .scroll {
    min-height: 0;
    flex: 1;
    overflow: auto;
    overscroll-behavior: contain;
  }
  section {
    border-bottom: 1px solid var(--line);
    padding: 5px 0;
  }
  .item {
    width: 100%;
    justify-content: start;
    padding: 9px 5px;
  }
  b,
  .name {
    font: 13px var(--mono);
    color: var(--ink);
  }
  small,
  .status {
    font: 11px/1.5 var(--ui);
    color: var(--sub);
  }
  .item small {
    margin-left: auto;
    max-width: 48%;
  }
  button.chosen {
    background: var(--ink);
    color: var(--bg);
  }
  .preview,
  .more {
    background: var(--lift);
    color: var(--ink);
  }
  select {
    font: 11px var(--ui);
    background-color: var(--raised);
    border-radius: var(--nook);
    padding: 7px 24px 7px 9px;
  }
  article {
    padding: 4px 10px 10px;
    font: 13px/1.6 var(--ui);
    color: var(--soft);
    overflow-wrap: anywhere;
  }
  pre,
  .param {
    white-space: pre-wrap;
    background: var(--panel);
    color: #b9e8d3;
    padding: 10px;
    font: 12px/1.5 var(--mono);
    margin-top: 8px;
  }
  .param {
    color: var(--soft);
    background: transparent;
    padding: 0;
  }
  p {
    margin: 8px 0;
  }
  a {
    color: var(--accent);
  }
  .more {
    width: 100%;
    margin-top: 8px;
  }
  @media (max-width: 600px) {
    aside {
      width: 100%;
      border-left: 0;
    }
  }
</style>
