// Player: one piece, and nothing of the studio. It reads the project that lies
// beside it, and never opens anything that an address asks for.
import { mount } from "svelte";
import "../style.css";
import Player from "../lib/player/Player.svelte";
if (location.protocol !== "file:") mount(Player, { target: document.getElementById("player")! });
