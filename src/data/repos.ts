// The repo map for the showcase grid. `status` drives the badge + whether we link out.
//   stable  -> public + ready to use (links to GitHub)
//   beta    -> public but still settling
//   wip     -> being built right now
//   planned -> on the roadmap, not yet public
export type RepoStatus = 'stable' | 'beta' | 'wip' | 'planned';

export type Layer = 'core' | 'os' | 'role' | 'host';

// A "what actually bites" note for a repo's generated hub page — the deep detail the
// lean README defers here instead of carrying inline.
export interface RepoSpecific {
  label: string; // the short claim (bolded)
  detail: string; // the explanation
}

// A related deep-dive page elsewhere on this hub. `slug` is the docs id (no leading
// /docs), resolved through withBase(`/docs/${slug}`) in the template.
export interface RepoDoc {
  label: string;
  slug: string;
}

export interface Repo {
  name: string; // repo name (also the GitHub slug under the owner)
  layer: Layer;
  status: RepoStatus;
  blurb: string;
  highlights: string[];
  icon: string; // short glyph/emoji used on the card
  mirrors?: string[]; // host only: the Core assets it mirrors via sync scripts instead of vendoring core/
  // Optional, render only on the generated per-repo hub page (src/pages/docs/repos/[repo].astro).
  install?: string; // getting-started snippet (raw, no code fence — the template adds it)
  installNote?: string; // one-line note under the snippet (flags, prereqs)
  specifics?: RepoSpecific[]; // the things that actually bite on this layer
  docs?: RepoDoc[]; // deep-dive pages to read next
}

// Live, source-derived numbers (per-repo package counts, Core metrics) are merged
// in at render time from src/data/generated.json — produced by
// scripts/collect-metrics.mjs reading the sibling repos. Keep prose here and keep
// counts out of this file so they can't drift from the actual repositories.

export const layerMeta: Record<Layer, { label: string; accent: string; desc: string }> = {
  core: {
    label: 'Core',
    accent: 'purple',
    desc: 'Authored once, vendored everywhere, fanned out on release.',
  },
  os: {
    label: 'OS-native',
    accent: 'blue',
    desc: 'Package manager, paths, clipboard — what changes with the OS.',
  },
  host: {
    label: 'Native host',
    accent: 'cyan',
    desc: 'The Windows host layer: pwsh, Terminal, the WSL bridge.',
  },
  role: {
    label: 'Role',
    accent: 'red',
    desc: 'Operator role — offensive or defensive — stacked on top of an OS layer.',
  },
};

export const statusMeta: Record<RepoStatus, { label: string; tone: string }> = {
  stable: { label: 'Stable', tone: 'green' },
  beta: { label: 'Beta', tone: 'cyan' },
  wip: { label: 'In progress', tone: 'orange' },
  planned: { label: 'Planned', tone: 'muted' },
};

export const repos: Repo[] = [
  {
    name: 'dotfiles-core',
    layer: 'core',
    status: 'stable',
    icon: '◆',
    blurb:
      'The keystone. Single source of truth for everything identical on every machine — shell modules, tmux base, Neovim, git, starship, mise.',
    highlights: ['zsh module chain', 'lazy.nvim tree', 'tmux + starship + mise', 'audited & benchmarked'],
    installNote:
      'Core is never installed directly — clone the repo for your platform (macOS, Kali, Fedora, …), which already carries Core vendored inside it.',
    specifics: [
      {
        label: 'Load order is load-bearing',
        detail:
          'The zsh chain is tools → capabilities → ui → options → history → aliases → git → functions → fzf → bindings → plugins → op → maint → update → os → role → local. Reordering it breaks detection and completion.',
      },
      {
        label: 'Modern-CLI swaps are guarded',
        detail:
          '00-tools.zsh resolves HAVE_* flags at load time, so every alias (eza/bat/zoxide/…) falls back to the classic command on a box that lacks the newer one. Nothing breaks; it just gets nicer where it can.',
      },
      {
        label: 'One gate defines healthy',
        detail:
          'scripts/audit-core.sh (make audit) checks manifest drift, exec-bits, syntax, shellcheck, luacheck, markdownlint, and a behavioral suite. A red tree must never be vendored out.',
      },
      {
        label: 'A change here fans out N-way',
        detail:
          'Core is vendored into every OS repo — except Windows, which replicates it natively — so a defect fixed once lands in all of them on the next fan-out. Treat every change as if it ships to all of them — because it does.',
      },
    ],
    docs: [
      { label: 'The audit gate', slug: 'reference/the-audit-gate' },
      { label: 'Alias reference', slug: 'reference/aliases' },
      { label: 'Porting matrix', slug: 'reference/porting-matrix' },
      { label: 'Security policy', slug: 'reference/security-policy' },
    ],
  },
  {
    name: 'dotfiles-MacBook',
    layer: 'os',
    status: 'stable',
    icon: '⌘',
    blurb:
      'macOS (Apple Silicon) terminal environment. Homebrew + brew bundle, Ghostty, 1Password agent, native pbcopy clipboard — plus a committed tiling-desktop layer: AeroSpace, SketchyBar, and Karabiner.',
    highlights: ['Homebrew + Brewfile', 'Ghostty + 1Password', 'AeroSpace · SketchyBar · Karabiner', 'macOS defaults'],
    install: `git clone https://github.com/dotgibson/dotfiles-MacBook ~/dotfiles-MacBook
cd ~/dotfiles-MacBook
./bootstrap.sh --links-only --dry-run   # preview the symlink plan
./bootstrap.sh                          # Homebrew + brew bundle + symlinks
exec zsh
./bootstrap.sh --macos-defaults         # optional: apply system prefs`,
    installNote:
      'Core is already vendored in a clone. Flags: --dry-run/-n, --links-only, --no-brew, --set-shell, --macos-defaults.',
    specifics: [
      {
        label: 'Homebrew on either arch',
        detail:
          'Lives at /opt/homebrew (Apple Silicon) or /usr/local (Intel Macs that already have it; Homebrew no longer installs on new ones); .zprofile handles both. Packages live in the committed Brewfile (brew bundle), not install/packages.txt.',
      },
      {
        label: 'Native clipboard + keychain',
        detail:
          "Core's clip/clip-paste shell out to pbcopy/pbpaste; git credentials use the macOS keychain via osxkeychain.",
      },
      {
        label: '1Password SSH agent',
        detail:
          '.zprofile points SSH_AUTH_SOCK at the 1Password socket — comment it out if you do not use it.',
      },
      {
        label: 'A committed desktop layer',
        detail:
          'Beyond the terminal: AeroSpace (tiling WM), SketchyBar (menu bar, tokyonight-storm), and Karabiner (caps→ctrl/esc + a hyper layer) all live here and are themed to match Core.',
      },
    ],
    docs: [{ label: 'Migrating macOS onto the system', slug: 'guides/migrating-macos' }],
  },
  {
    name: 'dotfiles-Windows',
    layer: 'host',
    status: 'stable',
    icon: '⊞',
    mirrors: ['nvim/', 'starship.toml', 'theme/palette.toml'],
    blurb:
      'The native Windows host: PowerShell 7 as daily driver, Windows Terminal, scoop/winget, psmux, and the bridge into WSL2.',
    highlights: ['pwsh profile loader', 'scoop + winget', 'psmux multiplexer', 'WSL2 bridge'],
    install: `irm https://raw.githubusercontent.com/dotgibson/dotfiles-Windows/main/bootstrap.ps1 | iex

# or clone + install manually:
git clone https://github.com/dotgibson/dotfiles-Windows.git
cd dotfiles-Windows
.\\install.ps1            # packages + symlinks (-SkipPackages, -DryRun, -Help)`,
    installNote:
      'Requires PowerShell 7 (pwsh) and Developer Mode (or run elevated) so symlinks work. The bootstrap one-liner is integrity-gated — verify its pinned SHA-256 before piping to iex.',
    specifics: [
      {
        label: 'No vendored core/ here',
        detail:
          'Unlike every OS repo, Windows does NOT vendor Core at all — host config is replicated natively in PowerShell. Only nvim/, starship.toml and theme/palette.toml are mirrored from Core (via nvim-sync.ps1 / starship-sync.ps1 / theme-sync.ps1).',
      },
      {
        label: 'A pwsh loader that mirrors the zsh one',
        detail:
          'profile.ps1 dot-sources core/ → os/ → local.ps1 in name order, so dropping a core/NN-name.ps1 or os/NN-name.ps1 in is all it takes — same feel as the zsh loader everywhere else.',
      },
      {
        label: 'No offensive layer — it bridges to one',
        detail:
          'This is a host/productivity repo only; the offensive role lives on the Kali station inside WSL (dotfiles-Debian + dotfiles-Offense). kali / cdwsl bridge you there from the host shell.',
      },
      {
        label: 'Supply-chain-gated bootstrap',
        detail:
          "bootstrap.ps1 clones over git (pin DOTFILES_REF for an exact checkout) and never pipes a further network script into iex; scoop's installer stays behind the DOTFILES_SCOOP_SHA256 gate.",
      },
    ],
    docs: [{ label: 'Windows architecture audit', slug: 'reference/windows-architecture-audit' }],
  },
  {
    name: 'dotfiles-Offense',
    layer: 'role',
    status: 'stable',
    icon: '⚔',
    blurb:
      'The offensive role layer for authorized engagements — stacked on whatever OS-native layer the box already runs. The red twin of dotfiles-Defense.',
    highlights: ['engagement scaffolding', 'scope-first workflow', 'NetExec / BloodHound CE', 'installs nothing by default'],
    install: `git clone https://github.com/dotgibson/dotfiles-Debian ~/dotfiles-Debian
~/dotfiles-Debian/bootstrap.sh  # the OS-native layer first (it covers Kali)
git clone https://github.com/dotgibson/dotfiles-Offense ~/dotfiles-Offense
cd ~/dotfiles-Offense
./bootstrap.sh                  # symlinks + a report of which tools you have
./bootstrap.sh --install        # opt-in: the offensive tool stack`,
    installNote:
      'Distro-agnostic and report-only by default. Flags: --install (opt into the tool install), --links-only, --no-check.',
    specifics: [
      {
        label: 'A role layer, not an OS one',
        detail:
          'It adds an offensive stage to the zsh loader (… os offensive local) at band 85 — after the OS layer so paths/clipboard resolve first, before local so a machine override still wins. It owns no package manager, clipboard or paths; that is the OS repo’s job. It used to own an apt OS layer too, which now lives in dotfiles-Debian.',
      },
      {
        label: 'Engagement data never lives in the repo',
        detail:
          'Everything goes under ~/engagements (outside any git tree); the paranoid .gitignore is only a backstop. mkengagement writes scope/scope.txt first — installing a tool is not permission to point it at anything.',
      },
      {
        label: 'The naming changes that bite',
        detail:
          'CrackMapExec is gone — it is nxc (NetExec) now, the single highest-leverage tool in the kit. BloodHound is Community Edition; the bhce helper drives nxc’s --bloodhound module for a CE-ready collection.',
      },
      {
        label: 'Two routes for --install, and they differ',
        detail:
          'On Kali it apt-installs install/offensive-packages.txt. On any other Debian-family box it installs a smaller portable subset via pipx and go — the rest of that list is Kali-packaged. Anywhere else it refuses and says why, rather than guessing at a package manager.',
      },
      {
        label: 'WSL2 is NAT’d',
        detail:
          'A listener / reverse shell / C2 in Kali is not LAN-reachable until you set networkingMode=mirrored in the Windows-side %UserProfile%\\.wslconfig (Win11 22H2+) — not /etc/wsl.conf. That config now ships in dotfiles-Debian.',
      },
    ],
    docs: [
      { label: 'Onboarding an existing Kali box', slug: 'guides/kali-desktop' },
      { label: 'Offensive methodology', slug: 'reference/offensive-methodology' },
    ],
  },
  {
    name: 'dotfiles-Debian',
    layer: 'os',
    status: 'stable',
    icon: '◈',
    blurb:
      'Debian-family apt layer targeting Ubuntu 24.04 LTS. The fleet’s only frozen release — so most of the modern-CLI stack arrives as pinned, checksum-verified upstream assets.',
    highlights: ['apt + vendor repos', 'SHA-256 pinned assets', 'version-floor CI gate', 'Ubuntu 24.04 + Debian trixie'],
    install: `git clone https://github.com/dotgibson/dotfiles-Debian ~/dotfiles-Debian
cd ~/dotfiles-Debian
./bootstrap.sh
exec zsh`,
    installNote:
      'Targets Ubuntu 24.04 LTS; Debian trixie is proven in CI. Flags: --links-only, --no-upgrade, --no-unattended, --force-os (for Mint/Pop!_OS/Raspbian).',
    specifics: [
      {
        label: 'A frozen archive changes the question',
        detail:
          'Ubuntu LTS froze in April 2024, so “apt has it” is not the same as “apt has a version Core can use”. noble resolves neovim 0.9.5 and tree-sitter-cli 0.20.8 perfectly happily; Core needs 0.12 and 0.26.1. install/packages.txt declares # min: floors and CI enforces them — a resolution-only check would call that box healthy.',
      },
      {
        label: 'Pinned assets, never curl | sh',
        detail:
          'The tools apt cannot supply come from GitHub release assets pinned by version AND SHA-256 in install/tool-versions.env. It is fail-closed: a missing pin, failed download, or hash mismatch skips that tool loudly rather than installing anything unverified. Neovim needs a tree install (bin/ + share/nvim/runtime), not a lone binary.',
      },
      {
        label: 'Vendor apt repos yes, PPAs no',
        detail:
          'glow/gum come from Charm’s signed repo and op from 1Password’s — both vendor-signed and identical on Debian and Ubuntu. A PPA is keyed to an Ubuntu series, so it 404s on Debian and would break the trixie CI lane, and it is unpinned and single-maintainer besides.',
      },
      {
        label: 'This is the Kali repo now, too',
        detail:
          'It accepts ID=kali as a first-class target alongside Ubuntu and Debian, and it carries the WSL bootstrap. The three do not share an archive age — Ubuntu 24.04 froze in April 2024 while Kali tracks sid — so install/packages.txt is distro-tiered with # only:kali annotations: names Kali gets straight from apt are fetched as pinned, checksum-verified assets on the frozen LTS. The offensive tooling lives in dotfiles-Offense, stacked on top.',
      },
    ],
    docs: [
      { label: 'Onboarding an existing Kali box', slug: 'guides/kali-desktop' },
      { label: 'Porting matrix', slug: 'reference/porting-matrix' },
    ],
  },
  {
    name: 'dotfiles-Defense',
    layer: 'role',
    status: 'stable',
    icon: '⛨',
    blurb:
      'The blue mirror of dotfiles-Offense — the defensive role. Detection engineering & investigation: hunt/triage tooling, version-controlled detection content (Sigma, Sysmon, Zeek/Suricata, SIEM), and a Dockerized detection lab. Distro-agnostic.',
    highlights: ['Sigma / Sysmon / Zeek', 'mkcase hunt workflow', 'Dockerized detection lab', 'distro-agnostic + Core'],
    install: `git clone https://github.com/dotgibson/dotfiles-Defense ~/dotfiles-Defense
cd ~/dotfiles-Defense
./bootstrap.sh                 # symlinks Core + defense; checks docker
exec zsh`,
    installNote:
      'Distro-agnostic: host tools come from your OS-native layer; the heavy detection stack comes up in containers via docker/ (siemup / siemdown). Flags: --dry-run (preview, change nothing), --links-only, --no-check (skip the host-tool + Docker probe). Module selection: --only zsh,git (or --only=zsh,git), and likewise --skip.',
    specifics: [
      {
        label: 'A defense stage on the loader',
        detail:
          'Adds one stage just before local overrides (… os defense local). defense/defense.zsh holds workflow helpers only (mkcase, gocase, note, siemup/siemdown), all HAVE_*-guarded.',
      },
      {
        label: 'Case data never lives in the repo',
        detail:
          'Investigation data lives under ~/cases (outside the repo), exactly like dotfiles-Offense keeps engagements in ~/engagements. mkcase scaffolds a case outside the repo by design; the .gitignore is a backstop.',
      },
      {
        label: 'No blue-team distro required',
        detail:
          'The blue stack is overwhelmingly containers, so this repo assumes no specific OS — you do not need Security Onion or a dedicated distro. Version-controlled detection content (Sigma/Sysmon/network/SIEM) lives under detections/.',
      },
      {
        label: 'Red vs blue is a split, not a merge',
        detail:
          "Attacker-authored detections stay in dotfiles-Offense's PURPLE-TEAM.md; defender-authored capability lives here. The two cross-link rather than copy.",
      },
    ],
    docs: [{ label: 'Offensive methodology (the red mirror)', slug: 'reference/offensive-methodology' }],
  },
  {
    name: 'dotfiles-Fedora',
    layer: 'os',
    status: 'stable',
    icon: '◉',
    blurb: 'The Linux template every other distro repo is stamped from. dnf + RPM Fusion, Flathub, Wayland clipboard, SELinux helpers.',
    highlights: ['dnf package layer', 'distro template', 'Wayland/X11 clip', 'SELinux helpers'],
    install: `git clone https://github.com/dotgibson/dotfiles-Fedora ~/dotfiles-Fedora
cd ~/dotfiles-Fedora
./bootstrap.sh
exec zsh`,
    installNote: 'Core is already vendored in a clone. Flags: --links-only (re-link only), --no-flatpak.',
    specifics: [
      {
        label: 'The template the others stamp from',
        detail:
          'OS-native structure changes start here, then propagate to Arch/Debian/openSUSE/Alpine/Gentoo per the porting matrix — swap the package manager and clipboard backend, keep the structure.',
      },
      {
        label: 'dnf5 + RPM Fusion',
        detail:
          'dnf5 is the default engine since Fedora 41 (the dnf command is unchanged); dnf-undo rolls back the last transaction. RPM Fusion (free + nonfree) is enabled for codecs.',
      },
      {
        label: 'Wayland-first clipboard',
        detail:
          'wl-copy/wl-paste, shimmed to pbcopy/pbpaste so Mac muscle memory carries over; X11 xclip fallback for SSH.',
      },
      {
        label: 'SELinux is enforcing',
        detail:
          'se-restore, se-denials, and se-why helpers ship in os/fedora.zsh — worth knowing, since SELinux context issues are a common troubleshooting surface.',
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-Arch',
    layer: 'os',
    status: 'stable',
    icon: '▲',
    blurb: 'Rolling-release Arch. pacman + AUR + multilib, with a bare-metal stage-0 SETUP guide for a minimal install.',
    highlights: ['pacman + AUR', 'multilib + mirrors', 'stage-0 SETUP.md', 'rolling release'],
    install: `git clone https://github.com/dotgibson/dotfiles-Arch ~/dotfiles-Arch
cd ~/dotfiles-Arch
./bootstrap.sh
exec zsh`,
    installNote:
      'A fresh/minimal Arch box needs stage-0 groundwork first (user, sudo, git, UTF-8 locale) — see the Arch stage-0 setup guide. Flags: --links-only, --no-flatpak.',
    specifics: [
      {
        label: 'Never partial-upgrade',
        detail:
          'pacman -Sy <pkg> without -u can pull a package built against newer libraries than your un-upgraded system and break things. bootstrap always does a full -Syu; the shell layer exposes only pacu (full -Syu), never a -Sy <pkg> alias.',
      },
      {
        label: 'Everything is in the official repos',
        detail:
          'eza/bat/fd/… plus starship, atuin, yazi, mise, and lazygit all live in core/extra — Fedora installs the last five from upstream; Arch just pacman -S’s them. The cleanest distro for this stack.',
      },
      {
        label: 'The AUR is not automated',
        detail:
          'Arch ships no AUR helper. Build paru once and the aur/aurs/auru aliases in os/arch.zsh light up. multilib (32-bit / Wine) is opt-in — uncomment [multilib] in pacman.conf yourself.',
      },
      {
        label: 'No transaction undo',
        detail:
          'pacman has no dnf history undo; recover by reinstalling an older build from the cache — pacdowngrade <pkg> lists cached versions, then pacman -U.',
      },
    ],
    docs: [
      { label: 'Arch stage-0 setup', slug: 'guides/arch-setup' },
      { label: 'Porting matrix', slug: 'reference/porting-matrix' },
    ],
  },
  {
    name: 'dotfiles-openSUSE',
    layer: 'os',
    status: 'stable',
    icon: '❖',
    blurb: 'zypper with the best dependency solver of the bunch. Packman, AppArmor, Btrfs/snapper, Tumbleweed (dup) + Leap (up) aware.',
    highlights: ['zypper + Packman', 'Btrfs / snapper', 'AppArmor', 'Tumbleweed + Leap'],
    install: `git clone https://github.com/dotgibson/dotfiles-openSUSE ~/dotfiles-openSUSE
cd ~/dotfiles-openSUSE
./bootstrap.sh
exec zsh`,
    installNote: 'Core is already vendored in a clone. Flags: --links-only, --no-flatpak.',
    specifics: [
      {
        label: 'Two flavors, different update command',
        detail:
          'Tumbleweed (rolling) upgrades with zypper dup (zdup); Leap (stable) uses zypper up (zup). Get it wrong and you either do not update or you half-update. bootstrap only refreshes metadata — the choice stays yours.',
      },
      {
        label: 'The best solver of the set',
        detail:
          'Lean on it. On a Tumbleweed dup, vendor-change / package-split prompts are normal — read them, do not reflexively decline.',
      },
      {
        label: 'AppArmor + Btrfs rollback',
        detail:
          'AppArmor (aa-status/aa-complain/aa-enforce) is the default MAC, not SELinux. Rollback is Btrfs + snapper (snaps, snapper undochange) snapshotted around each transaction — not package history.',
      },
      {
        label: 'Packman for codecs',
        detail:
          "openSUSE's analog to RPM Fusion. Not auto-added (the URL differs Tumbleweed-vs-Leap and it is not needed for the CLI stack); add it manually if you want codecs.",
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-Alpine',
    layer: 'os',
    status: 'stable',
    icon: '❄',
    blurb: 'The lean outlier: musl libc, busybox, doas. The small-footprint / container / rescue layer — bootstrap detects doas vs sudo.',
    highlights: ['musl + busybox', 'apk + doas', 'container / rescue'],
    install: `git clone https://github.com/dotgibson/dotfiles-Alpine ~/dotfiles-Alpine
cd ~/dotfiles-Alpine
./bootstrap.sh
exec zsh`,
    installNote:
      'Run as root, or as a user with doas (or sudo) configured — bootstrap detects which. Make sure the community repo is enabled in /etc/apk/repositories. Flag: --links-only.',
    specifics: [
      {
        label: 'musl libc, not glibc',
        detail:
          'Prebuilt glibc binaries will not run, so the stack comes from apk wherever possible. starship/mise install via scripts that detect musl; yazi and tree-sitter-cli are compiled with cargo (why build-base is in the package list).',
      },
      {
        label: 'doas, not sudo',
        detail:
          'bootstrap auto-detects doas → sudo → root; the shell layer aliases sudo→doas so muscle memory works. Configure /etc/doas.d/doas.conf or run as root.',
      },
      {
        label: 'ash is the default shell',
        detail:
          'zsh is installed explicitly and the login shell is switched with chsh (from the shadow package — busybox has none). bootstrap reads the current shell from /etc/passwd directly because busybox has no getent.',
      },
      {
        label: 'No MAC framework, no flatpak',
        detail:
          "Alpine ships no default SELinux/AppArmor and flatpak isn't idiomatic, so those Fedora/openSUSE helper blocks are removed entirely — keeping the lean/container/rescue layer small.",
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-Gentoo',
    layer: 'os',
    status: 'stable',
    icon: '◢',
    blurb: 'Source-based capstone. emerge + full category/name atoms + USE flags — the most educational build in the fleet.',
    highlights: ['emerge from source', 'USE flags', 'full atoms', '--no-sync re-runs'],
    install: `git clone https://github.com/dotgibson/dotfiles-Gentoo ~/dotfiles-Gentoo
cd ~/dotfiles-Gentoo
./bootstrap.sh
exec zsh`,
    installNote:
      'Run as root or with sudo/doas configured. Flags: --no-sync (skip the slow emerge --sync on re-runs), --links-only.',
    specifics: [
      {
        label: 'It compiles — so cut build time two ways',
        detail:
          'The official binhost (bootstrap auto-adds --getbinpkg when binrepos.conf is configured) installs prebuilt binpkgs instead of compiling, and dev-lang/rust-bin gives you a prebuilt Rust so you skip a multi-hour toolchain compile.',
      },
      {
        label: 'USE flags are the whole point',
        detail:
          'They gate features at compile time — inspect with equery uses / emerge -pv, apply with emerge -auvDN --newuse @world. See gentoo/package.use.example for the mechanism.',
      },
      {
        label: 'Keyword masking',
        detail:
          "On a stable profile, fast-moving Rust CLIs may be ~amd64 only and emerge refuses them; bootstrap's resilient loop skips a blocked atom and tells you. Unmask via gentoo/package.accept_keywords.example. Atoms are full category/name.",
      },
      {
        label: 'Living with Portage',
        detail:
          'After a world update Portage often wants @preserved-rebuild and dispatch-conf; actually read eselect news (gnews) — that is how breaking changes are announced.',
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-NixOS',
    layer: 'os',
    status: 'beta',
    icon: 'λ',
    blurb:
      'The one declarative host. nix owns the packages, PATH and the login-shell declaration (nixos-rebuild + home-manager); bootstrap.sh installs nothing and only wires the links.',
    highlights: ['nixos-rebuild', 'home-manager', 'declarative', 'installs nothing'],
    install: `git clone https://github.com/dotgibson/dotfiles-NixOS ~/dotfiles-NixOS
# import ~/dotfiles-NixOS/nix/nixos.nix from configuration.nix, then:
sudo nixos-rebuild switch
home-manager switch            # the package set, PATH and tpm
cd ~/dotfiles-NixOS
./bootstrap.sh                 # only now, the links
exec zsh`,
    installNote:
      'Order matters: nix first, bootstrap last. bootstrap.sh never escalates and never runs chsh. Flags: --dry-run (preview, change nothing), --links-only (skip the report-only host probe), --only / --skip module selection.',
    specifics: [
      {
        label: 'Two owners, one boundary',
        detail:
          'nix/ owns the package set, PATH, tpm and the login-shell declaration; bootstrap.sh owns every link and the zsh entry. The fleet\'s only PROVISIONER=declarative host — packages-check is a stub by design.',
      },
      {
        label: "Don't let home-manager claim the links",
        detail:
          'nix/home.nix must not declare home.file or programs.zsh for anything the driver links — two owners of one path and home-manager activation deadlocks.',
      },
      {
        label: 'The shell is declared, not chsh\'d',
        detail:
          'nix/nixos.nix enables programs.zsh (which puts zsh in /etc/shells) and carries the users.users.<you>.shell = pkgs.zsh line for you to set; the bootstrap prints that declaration at the end instead of changing the shell itself.',
      },
      {
        label: 'Channels or flakes',
        detail:
          'nix/README.md tracks the nixos-25.05 and home-manager release-25.05 channels; flake users skip the channel step and import the same modules.',
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-FreeBSD',
    layer: 'os',
    status: 'beta',
    icon: '◭',
    blurb:
      'The one BSD. Everything comes from pkg, and updates leave the FreeBSD base system alone. The tiling desktop is optional.',
    highlights: ['pkg', 'not Linux', 'base system left alone', 'optional desktop'],
    install: `# as root, once (put your user name in place of "you"):
pkg install -y bash git sudo
echo '%wheel ALL=(ALL:ALL) ALL' > /usr/local/etc/sudoers.d/wheel
pw groupmod wheel -m you
# log out and back in as yourself, then:
git clone https://github.com/dotgibson/dotfiles-FreeBSD ~/dotfiles-FreeBSD
cd ~/dotfiles-FreeBSD
./bootstrap.sh
exec zsh`,
    installNote:
      'FreeBSD starts without bash, git or sudo, and the installer needs all three. Tested on FreeBSD 15.2 and 14.5 on Intel and AMD; ARM is untested. Flags: --desktop (the i3 desktop over RDP), --dry-run (preview, change nothing), --links-only (skip the packages), --only / --skip module selection.',
    specifics: [
      {
        label: 'Packages and the base system stay apart',
        detail:
          'On FreeBSD 15 the base system can itself be made of packages, so a plain pkg upgrade would replace the kernel too. up updates only your packages, then says how the base system stands and which command updates it.',
      },
      {
        label: 'Languages come from pkg',
        detail:
          'Node, Python, Go, Ruby, Rust and Lua are FreeBSD packages here. mise, which installs them on the Linux distros, is not used.',
      },
      {
        label: 'Two tools are missing',
        detail: 'sesh and watchexec have no FreeBSD package, so they are left out.',
      },
      {
        label: 'Beware the package named op',
        detail:
          'It is a sudo-like tool, not the 1Password command. That one is 1password-client2.',
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
  {
    name: 'dotfiles-Void',
    layer: 'os',
    status: 'beta',
    icon: '◌',
    blurb:
      'Void Linux: binary packages from xbps, and runit instead of systemd. The tiling desktop is optional.',
    highlights: ['xbps', 'runit', 'rolling release', 'optional desktop'],
    install: `sudo xbps-install -Syu xbps
sudo xbps-install -Syu git
git clone https://github.com/dotgibson/dotfiles-Void ~/dotfiles-Void
cd ~/dotfiles-Void
./bootstrap.sh
exec zsh`,
    installNote:
      'For the standard (glibc) edition on Intel, AMD and ARM; the installer refuses the musl edition. It has been installed for real in Void containers on both kinds of processor, not yet on a booted machine. Flags: --desktop (the i3 desktop over RDP), --dry-run (preview, change nothing), --links-only (skip the packages), --only / --skip module selection.',
    specifics: [
      {
        label: 'Services are runit’s',
        detail:
          'There is no systemd. svs shows the running services, and svon and svoff turn one on or off. The daily maintenance job runs through cron.',
      },
      {
        label: 'Old packages stay until you ask',
        detail:
          'Updates never remove anything. xborphans lists what nothing needs any more and asks first. Reboot after a kernel update before using it, because the kernel still running can be on that list.',
      },
      {
        label: 'Six tools are pinned downloads',
        detail:
          'viddy, jnv, sesh and 1Password’s op are not packaged, the packaged tree-sitter is too old for Neovim’s parsers, and shellcheck is not built for ARM. Each download is checked against a SHA-256.',
      },
      {
        label: 'Two package names are traps',
        detail:
          'jujutsu is the version-control tool; jj is something else. yq-go is the yq used here; yq is an unrelated Python tool.',
      },
    ],
    docs: [{ label: 'Porting matrix', slug: 'reference/porting-matrix' }],
  },
];
