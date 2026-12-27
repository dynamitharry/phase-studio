// A package that somebody else has on their page, played in a frame there. The page around
// it says `open` and hands over the bytes, and is told how it went. docs/exchange.md
//
//   here:   { phaseTry: "ready" }                          the page is here
//   there:  { phaseTry: "open", bytes, item?, light? }     play this one
//   here:   { phaseTry: "open", names } or { phaseTry: "wrong", text }
import { mount } from "svelte";
import "../style.css";
import Trial from "./Trial.svelte";
const at = document.getElementById("try")!;
if ((window as any).shutIn) mount(Trial, { target: at });
else at.innerHTML = '<p style="max-width:34em;margin:20vh auto;padding:0 24px;font:16px/1.6 ui-monospace,monospace;color:#f3f0e9">This page plays things for the Exchange, in a frame that is shut in. There is nothing to see when it is opened by itself. <a href="../" style="color:inherit">Open Phase</a></p>';
