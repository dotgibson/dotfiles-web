import generated from "./generated.json";

// Central site metadata. Edit these and the whole site updates.
export const site = {
  name: "dotgibson",
  title: "dotgibson — a layered terminal ecosystem",
  description:
    "A portable, layered dotfiles ecosystem: one vendored Core (zsh, tmux, Neovim, git, starship, mise) shared across every machine, OS-native layers per platform, and operator role layers — offensive for Kali, defensive for Defense. Clone-and-go, fully reproducible.",
  owner: "dotgibson",
  githubUser: "dotgibson",
  githubBase: "https://github.com/dotgibson",
  // The ecosystem's canonical hub repo. The global "GitHub" link (header/footer)
  // points here so visitors land on Core, not the user profile.
  coreRepo: "dotfiles-core",
  tagline: "One Core. Every machine. Clone-and-go.",
} as const;

// Convenience: full URL to the core repo, used by the top-level GitHub links.
export const coreRepoUrl = `${site.githubBase}/${site.coreRepo}`;

// A git ref we're willing to drop into a copy/pastable clone command. Deliberately
// strict — tag/branch characters only (letters, digits, . _ / -), no whitespace or
// shell metacharacters — so an operator typo in `release.channels` can't generate a
// broken or unsafe command line. Mirrored verbatim by the client-side rewrite on the
// Get Started page.
const REF_PATTERN = /^[A-Za-z0-9._/-]+$/;
export function isValidRef(channel: string): boolean {
  return REF_PATTERN.test(channel);
}

// Release channels surfaced by the docs version-switcher (Get Started + Generator).
// DERIVED FROM THE FLEET, not hand-maintained: scripts/collect-metrics.mjs reads
// dotfiles-core's CHANGELOG version headers and writes them to
// `generated.json.releases` (the newest few releases + the rolling 'main'). The site
// just consumes that snapshot — cut a release, regenerate the data, and the switcher
// updates itself. The docs still never hit the GitHub API at build time, so every
// published install command stays deterministic and an older rebuild can't silently
// change which versions it offers.
//
//   • 'main' is always the rolling channel — clones track the default branch, so no
//     `--branch` flag is emitted.
//   • Each tag (e.g. 'v2.2.0') pins a hermetic release: because Core is vendored as a
//     real copy and the commit is recorded in `core.lock`, a tagged OS-repo clone carries
//     the exact Core it was tested with, so the same three-command install works for ANY tag.
//
// Defensive: an older generated.json without `releases`, or any malformed entry,
// degrades to a main-only rolling pill rather than throwing. Typed with widened
// `string` fields (not `as const`) so the 'main' sentinel comparisons type-check.
const fleetReleases = (generated as {
  releases?: { current?: string; channels?: readonly string[] };
}).releases;
const fleetChannels = (fleetReleases?.channels ?? []).filter(
  (c): c is string => typeof c === "string" && (c === "main" || isValidRef(c)),
);
const channels = fleetChannels.length ? fleetChannels : ["main"];
const current =
  fleetReleases?.current &&
  (fleetReleases.current === "main" || isValidRef(fleetReleases.current))
    ? fleetReleases.current
    : channels[0];
export const release: { current: string; channels: readonly string[] } = {
  current,
  channels,
};

// Fail the build LOUDLY on a malformed channel, at import time — not lazily when a
// visitor happens to select it. 'main' is the sentinel rolling channel; every other
// entry must be a clean git ref.
for (const c of [release.current, ...release.channels]) {
  if (c !== "main" && !isValidRef(c)) {
    throw new Error(
      `src/data/site.ts: release channel "${c}" is not a valid git ref ` +
        `(allowed: letters, digits, and . _ / -). Fix release.current/release.channels.`,
    );
  }
}

// The clone-ref flag for a channel: '' for the rolling 'main' channel, or
// '--branch <tag> ' for a pinned tag. Throws on an invalid ref (the import-time
// check above normally catches it first; this guards direct callers too).
export function cloneRef(channel: string): string {
  if (channel === "main") return "";
  if (!isValidRef(channel)) {
    throw new Error(`cloneRef: "${channel}" is not a valid git ref`);
  }
  return `--branch ${channel} `;
}

// Primary navigation. An item is either a direct link (`{ label, href }`) or a
// group (`{ label, children: [...] }`) that the header renders as a dropdown and
// the footer flattens into its link list. `href` values are root-relative page
// paths; each render site (Header.astro / Footer.astro) wraps them in `withBase()`
// to apply the deploy base path. Kept deliberately short — see `footerNav` for the
// secondary/meta links that used to crowd the primary bar.
export const nav = [
  { label: "Home", href: "/" },
  { label: "Start Here", href: "/start-here" },
  { label: "Get Started", href: "/getting-started" },
  {
    label: "Tools",
    children: [
      { label: "Playground", href: "/playground" },
      { label: "Generator", href: "/generator" },
      { label: "Config", href: "/config" },
    ],
  },
  {
    label: "Learn",
    children: [
      { label: "Architecture", href: "/architecture" },
      { label: "Docs", href: "/docs" },
      { label: "Purple", href: "/purple" },
      { label: "Scoreboard", href: "/scoreboard" },
    ],
  },
] as const;

// Secondary/meta links. Demoted out of the primary bar (which had grown to 11
// tabs) and surfaced in the footer instead — reachable, but off the main journey.
export const footerNav = [
  { label: "Repos", href: "/#repos" },
  { label: "Status", href: "/status" },
  { label: "Changelog", href: "/changelog" },
  { label: "Digest", href: "/digest" },
] as const;

// One leaf link in the footer sitemap: a label and a root-relative path.
//
// Written as an explicit type rather than left to inference, because `as const`
// could not do the job and quietly failed at it. That assertion applies to an
// ARRAY LITERAL, asking TypeScript for a readonly tuple of literal types — but
// these elements come from a flatMap whose two branches return differently shaped
// arrays (a group's readonly children, or a one-element array built from a direct
// link). There is no tuple to form, so the assertion did not narrow the type, it
// ERRORED, and `footerLinks` degraded to a value Footer.astro could only see as
// `unknown` — three type errors, one of them reported against site.ts and two
// against a component that is not at fault.
//
// The annotation on the CALLBACK is the other half, and it is the half that
// actually silences the error. `flatMap<U>` takes `(item) => U | ReadonlyArray<U>`,
// and an unannotated callback here returns a UNION OF TWO ARRAY TYPES —
// `A[] | B[]`, not `(A | B)[]` — which `U` cannot be inferred through. Naming the
// return type collapses both branches to one array type before inference runs.
//
// Nothing here wanted literal types anyway: the single consumer renders
// `.label` and `.href` as strings. `nav` and `footerNav` keep their `as const`,
// which is load-bearing — Header.astro discriminates groups from direct links
// with `"children" in item`, and that needs the literal member types.
export type FooterLink = { readonly label: string; readonly href: string };

// Flattened leaf links for the footer sitemap: every primary destination
// (unwrapping groups into their children) followed by the meta links.
export const footerLinks: readonly FooterLink[] = [
  ...nav.flatMap((item): FooterLink[] =>
    "children" in item ? [...item.children] : [{ label: item.label, href: item.href }],
  ),
  ...footerNav,
];
