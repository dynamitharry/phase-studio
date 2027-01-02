// The page for those who play along on a telephone. It has no sound and no song of its own,
// so it is small, and opens at once. docs/together.md
import { mount } from "svelte";
import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/spline-sans-mono";
import "./write.css";
import Join from "./Join.svelte";
mount(Join, { target: document.getElementById("join")! });
