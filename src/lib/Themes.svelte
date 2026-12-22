<script lang="ts">
  import { Palette, Check } from "lucide-svelte";
  import { onMount } from "svelte";
  let {open,toggle}:{open:boolean;toggle:()=>void}=$props();
  const themes = [
    ["Midnight","#08090c","#0a0b10","#262730","#b69aff"],
    ["Terminal","#030403","#080a08","#2b302a","#b6ff58"],
    ["Lagoon","#041416","#092124","#234447","#54e2c2"],
    ["Ember","#180f0d","#241815","#49322b","#ffb175"],
    ["Glacier","#071121","#101e34","#2a415f","#84cbff"],
    ["Graphite","#101010","#191919","#393939","#efefef"]
  ];
  let current=$state("Midnight");
  function paint(theme:string[]){
    const [name,bg,panel,line,accent]=theme;
    current=name;
    const root=document.documentElement;
    root.dataset.theme=name;
    for(const [key,value] of Object.entries({bg,panel,line,accent}))
      root.style.setProperty("--"+key,value);
  }
  onMount(()=>{
    try {const saved=localStorage.getItem("phase-theme");paint(themes.find(t=>t[0]===saved)??themes[0]);} catch {paint(themes[0]);}
  });
  function choose(theme:string[]){
    paint(theme);
    try {localStorage.setItem("phase-theme",current);} catch {}
    toggle();
  }
</script>
<div class="relative">
  <button title="Themes" aria-label="Themes" aria-expanded={open} onclick={toggle}><Palette /></button>
  {#if open}
    <div class="menu right-0">
      <small>Themes</small>
      {#each themes as theme}
        <button aria-pressed={current===theme[0]} onclick={()=>choose(theme)}>
          <span style:background={'linear-gradient(120deg,'+theme[2]+' 50%,'+theme[4]+' 50%)'}></span>
          {theme[0]}
          {#if current===theme[0]}<Check />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
<style>
  span {width:24px;height:16px;border:1px solid #ffffff36;border-radius:4px}
  button[aria-pressed=true]{color:var(--accent)}
</style>
