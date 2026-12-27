import adapter from "@sveltejs/adapter-static";
export default {
  kit: {
    adapter: adapter(),
    paths: { base: process.env.BASE_PATH || "" },
    // Cloudflare reads _headers and never hands it out. One file that cannot be fetched, and
    // nothing at all is kept for when there is no net.
    serviceWorker: { files: (f) => !/^_headers$|\.DS_Store/.test(f) },
  },
};
