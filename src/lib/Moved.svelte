<script lang="ts">
  // On the old address, once Phase has a new one. Projects belong to an address in the browser, so
  // nobody is sent on before they have had the chance to take their things with them.
  let { to, room, close }: { to: string; /** Show the library, where everything can be saved. */ room: () => void; close: () => void } = $props();
  // What came after # goes along, since it may be a link to something on the Exchange.
  const there = $derived(to + location.hash);
</script>

<div class="moved" role="region" aria-label="Phase has moved">
  <h2>Phase has moved</h2>
  <p>It is at <b>{new URL(to).host}</b> now. What you have made is kept in this browser for this address, and does not come along by itself.</p>
  <ol>
    <li>Open the library here and press <b>Save a copy of everything</b>, at the end of the list.</li>
    <li>Go to the new address, open the library there, and bring the file in.</li>
    <li>If you have published something: save your key too, under <b>Exchange → Yours</b>.</li>
  </ol>
  <div><button class="bordered strong" onclick={room}>Open the library</button><a class="bordered" href={there}>Go to the new address</a><button class="bordered" onclick={close}>Stay here for now</button></div>
</div>

<style>
  .moved {
    position: fixed;
    z-index: 70;
    left: 50%;
    bottom: max(24px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 24px));
    padding: 16px 18px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-top: 3px solid var(--accent);
    box-shadow: 0 18px 60px #000a;
    line-height: 1.55;
    color: var(--soft);
  }
  h2 {
    font: 750 17px/1.2 var(--display);
    color: var(--ink);
  }
  p {
    margin: 8px 0 0;
  }
  ol {
    margin: 8px 0 0;
    padding-left: 20px;
    list-style: decimal;
  }
  b {
    color: var(--ink);
  }
  div div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
  }
  button,
  a {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 0 14px;
    font-size: 13px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
</style>
