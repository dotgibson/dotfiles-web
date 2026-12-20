// @ts-check
import { defineConfig } from "astro/config";

// Served from GitHub Pages on the custom domain https://dotgibson.g3rt.com/, at the
// domain root. The domain itself is set in the repo's Pages settings (the deploy goes
// through actions/deploy-pages, so no CNAME file is needed in public/). The old
// https://dotgibson.github.io/dotfiles-web/ URLs redirect here once that is set.
// If the site ever moves back under a project subpath, set BASE to that path
// (e.g. "/dotfiles-web") and every internal link follows: withBase() for components,
// the rehype plugin below for Markdown.
const BASE = "/";

// Rewrite root-relative Markdown links (`/docs/...`) so they respect the `base` path.
// At the domain root this prepends nothing; it stays so a subpath deploy keeps working.
// Astro applies `base` to `withBase()`/asset URLs but NOT to raw Markdown link hrefs, so
// a `[x](/docs/y)` would deploy as `/docs/y` and 404 under the project subpath. This lets
// doc authors keep writing simple root-relative links; every internal one gets `base`
// prepended at build time. Protocol-relative (`//host`) and external links are left alone.
function rehypeBaseLinks() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === "element" && node.tagName === "a") {
      const href = node.properties?.href;
      if (typeof href === "string" && href.startsWith("/") && !href.startsWith("//")) {
        node.properties.href = BASE.replace(/\/$/, "") + href;
      }
    }
    node.children?.forEach(walk);
  };
  return (/** @type {any} */ tree) => walk(tree);
}

export default defineConfig({
  site: "https://dotgibson.g3rt.com",
  base: BASE,
  trailingSlash: "ignore",
  build: {
    format: "directory",
  },
  markdown: {
    // Match the docs-hub Markdown code blocks to the site's Tokyo Night theme.
    shikiConfig: {
      theme: "tokyo-night",
    },
    rehypePlugins: [rehypeBaseLinks],
  },
});
