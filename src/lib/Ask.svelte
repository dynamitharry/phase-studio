<script lang="ts">
  import { answer, type Question } from "./question.svelte";
  let { q }: { q: Question } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(q.name ?? "");
  const typed = $derived(name.trim());
  const trouble = $derived(q.name !== undefined && typed ? q.wrong?.(typed) : undefined);
  const ready = $derived(q.name === undefined || (!!typed && !trouble));
  const show = (el: HTMLDialogElement) => {
    el.showModal();
    const input = el.querySelector("input");
    if (input) input.select();
    return () => el.close();
  };
</script>

<!-- What is typed here is not a shortcut, and what is dragged here moves nothing behind. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
  {@attach show}
  aria-labelledby="ask-title"
  onkeydown={(e) => e.stopPropagation()}
  onpointerdown={(e) => (e.stopPropagation(), e.target === e.currentTarget && answer())}
  oncancel={(e) => (e.preventDefault(), answer())}
>
  <form onsubmit={(e) => (e.preventDefault(), ready && answer(typed))}>
    <h3 id="ask-title">{q.title}</h3>
    {#if q.text}<p>{q.text}</p>{/if}
    {#if q.name !== undefined}
      <!-- svelte-ignore a11y_autofocus -->
      <input aria-labelledby="ask-title" maxlength="60" autocomplete="off" spellcheck="false" autofocus bind:value={name} />
      <p class="trouble" role="status">{trouble ?? ""}</p>
    {/if}
    <div class="choices">
      <button type="button" onclick={() => answer()}>Cancel</button>
      {#if q.other?.(typed)}<button type="button" onclick={() => answer(q.other!(typed)!.name)}>{q.other(typed)!.label}</button>{/if}
      <button class={["yes", { danger: q.danger }]} disabled={!ready}>{q.says?.(typed) ?? q.yes}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(400px, calc(100vw - 32px));
    margin: auto;
    padding: 0;
    color: var(--ink);
    background: var(--panel);
    border: 2px solid var(--ink);
    user-select: none;
    -webkit-user-select: none;
  }
  dialog::backdrop {
    background: #000000a0;
  }
  form {
    padding: 20px;
  }
  h3 {
    font: 750 18px/1.25 var(--display);
    overflow-wrap: anywhere;
  }
  p {
    margin: 10px 0 0;
    font: 13px/1.55 var(--ui);
    color: var(--sub);
    white-space: pre-line;
  }
  input {
    width: 100%;
    margin-top: 14px;
    padding: 11px 12px;
    font: 16px var(--ui);
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--edge);
    outline: none;
  }
  input:focus {
    border-color: var(--ink);
  }
  .trouble {
    min-height: 20px;
    margin-top: 6px;
    color: var(--ink);
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  .trouble + .choices {
    margin-top: 6px;
  }
  .choices button {
    min-height: 42px;
    padding: 0 16px;
    font: 600 13px var(--ui);
    border: 1px solid var(--edge);
  }
  .choices .yes {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  .choices .yes.danger {
    color: #08080a;
    background: #ff6a5e;
    border-color: #ff6a5e;
  }
  .choices .yes:disabled {
    opacity: 0.4;
  }
  .choices button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
