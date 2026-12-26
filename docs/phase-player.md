# Phase Player — Share a playable project

Phase Studio handoff · 2 of 3 · Uses [Performance Lab](performance-lab.md) · Later [Space Lab](space-lab.md)

Someone sends you a link. You tap Start, touch a glowing pad and hear an instrument respond. You can play immediately without an account, the editor or knowledge of Strudel. The creator decides whether this feels like a synth, an interactive album, a generative installation or a music video.

## Creator journey

1. Pick a performance surface, opening scene, safe starting volume, title, credits, cover and one line of instructions. Offer a minimal transport and picture view for projects without a custom panel.
2. Preview the exact audience experience at phone, landscape tablet and desktop sizes. Reset to the saved opening state after rehearsing.
3. Review everything leaving the browser. List required samples, presets, shaders, worlds, external requests and permissions. Flag missing local files, unclear redistribution rights and unsupported features by name. Offer replacement or exclusion and explain the audible consequence.
4. Export a versioned static folder or ZIP that works under a subpath on GitHub Pages or Cloudflare Pages. Give the author a direct link and responsive embed snippet once hosted. Keep hosting optional and publishing explicit.

## Audience experience

Start audio on a user gesture. Show loading progress and surface any failed asset with a retry. Keep stop, volume, reset, fullscreen exit, credits and source accessible. Make reduced motion and a lower graphics quality available. Returning from a background tab should never start a second transport. A host page must be able to contain the experience without trapping scroll outside the player.

## Boundaries for release

- Export a snapshot independent of the creator's IndexedDB. Exclude unrelated projects, history, credentials and private metadata. Treat everything shipped to the browser as inspectable.
- Start with supported declarative patches. Identify custom JavaScript, scripts and external dependencies before export. Keep untrusted execution isolated from Studio storage and privileges. Never auto-run arbitrary project code from a URL in Studio.
- Include applicable Strudel and Phase notices, license texts and a working route to the exact corresponding source and build instructions. Distinguish software licensing from permissions for music and assets. Keep standard Strudel code export available separately.

## Shared demo · Night Garden

Export the panel from Performance Lab with the instruction “Hold a light and drag across the garden.” Open it on a second device with empty site storage. Verify all three voices, the Walk pad, the scene glide and reset. Repeat inside an iframe under a nested path. Remove a required sample and verify the author sees which voice needs repair. Test Safari, iPadOS and Chromium and document limitations.
