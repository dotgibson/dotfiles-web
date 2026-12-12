---
title: Onboarding an existing Kali box
description: Turn a Kali install you already use (desktop, laptop or VM) into a dotgibson box — the OS layer, then the offensive role, then the terminal bits a Linux desktop needs.
section: Guides
order: 4
---

# Onboarding an existing Kali box

This is the path for a Kali install that **already exists and already works**: a
desktop, a laptop or a VM with a graphical session. It applies the layers onto that
machine in place. If you would rather not touch the host at all, use the
[attack box image](https://github.com/dotgibson/dotfiles-Offense/blob/main/image/README.md)
instead. It is the same stack, built into a container.

Two repos do the work, in this order:

| Order | Repo               | Layer     | What it brings                                                                     |
| ----- | ------------------ | --------- | ---------------------------------------------------------------------------------- |
| 1     | `dotfiles-Debian`  | OS-native | Core (zsh, tmux, nvim, git, starship, mise), the apt stack, the managed `~/.zshrc` |
| 2     | `dotfiles-Offense` | Role      | The offensive zsh stage, the `prefix + e` popup, the field references, `--install` |

Both repos carry their own vendored `core/`, so there is no Core step. If the two
checkouts are on different Core releases, the newer one wins whichever bootstrap runs
last (the downgrade guard in `core/lib/bootstrap-lib.sh`). There is also no
`slim` / `full` choice. Those are image tags. On a real box the choice is whether you
pass `--install` to the role layer.

## 1. Clone both repos

Run everything as your normal user, not root. The bootstraps call `sudo` only where
they need it.

```bash
sudo apt update && sudo apt install -y git curl
mkdir -p ~/code/dotgibson && cd ~/code/dotgibson
git clone https://github.com/dotgibson/dotfiles-Debian
git clone https://github.com/dotgibson/dotfiles-Offense
```

Pick the location once. Every link the bootstraps make points into these checkouts,
so moving them later leaves dangling links. If that happens, re-run both bootstraps
with `--links-only` from the new location.

## 2. The OS layer

```bash
cd ~/code/dotgibson/dotfiles-Debian
./bootstrap.sh --dry-run    # optional: the full plan, changes nothing
./bootstrap.sh
```

What it does on Kali:

- `apt update` and `apt full-upgrade`. On rolling Kali that can be large. Add
  `--no-upgrade` to skip it this time.
- Installs the apt list, read through the Kali tier. Kali has most of the
  modern-CLI stack in apt, so far less arrives as a pinned tarball than on Ubuntu.
- Never configures `unattended-upgrades` on Kali. Engagement boxes are updated by
  hand between ops. On a checkout from before that change, pass `--no-unattended`.
- Links Core and the Debian layer into `~/.config`, writes the managed `~/.zshrc`
  loader and makes zsh the login shell.

Anything it replaces is backed up first as `<file>.pre-dotfiles.<epoch>`. That
includes **Kali's stock `~/.zshrc`**, with its prompt and aliases. Move anything you
want to keep from that backup into `~/.config/zsh/99-local.zsh`, which the loader
sources last.

## 3. The offensive role layer

```bash
cd ~/code/dotgibson/dotfiles-Offense
./bootstrap.sh --dry-run    # optional
./bootstrap.sh --install
exec zsh
```

Without `--install` it only links things and reports which offensive tools the box
already has. With it, it apt-installs `install/offensive-packages.txt` (Kali only)
and pipx-installs ROADtools, which apt cannot supply anywhere. A desktop Kali with the
default metapackage already has a lot of that list, so the install is mostly a
top-up.

The first `exec zsh` fetches the pinned zsh plugins, so it needs network.
`attackbox-prewarm` and a GHCR login are only for the image. You don't need them here.

## 4. The terminal

This is the part a Linux desktop adds. On the Mac, Ghostty and the font come from
`dotfiles-MacBook`. On Windows, Windows Terminal comes from `dotfiles-Windows`.
Nothing in the Linux layers configures a terminal emulator.

### Install a Nerd Font

**Required.** Core draws Nerd Font glyphs in three places: the tmux bar's rounded
pills and icons, the starship prompt, and the `eza` icons behind `ls` / `ll`. Kali's
apt has no Nerd Font package, and the bootstrap does not fetch one. Without it those
glyphs render as boxes. Nothing breaks, but it looks broken.

```bash
mkdir -p ~/.local/share/fonts && cd /tmp
curl -fLO https://github.com/ryanoasis/nerd-fonts/releases/latest/download/CascadiaCode.tar.xz
tar -xf CascadiaCode.tar.xz -C ~/.local/share/fonts && fc-cache -f
```

Then set the terminal's font to **CaskaydiaCove Nerd Font**, the same family the
Mac uses.

### Pick the terminal

- **QTerminal**, Kali's default, is fine. It does truecolor and OSC 52, which is all
  tmux and nvim ask for. Set the font and a dark scheme, plus transparency if you
  want it.
- **Ghostty** also runs on Linux if you want the Mac's feel. `dotfiles-MacBook`'s
  `ghostty/config` mostly carries over. Drop the `macos-*` keys and
  `background-blur`. The starfield shader needs a real GPU, so leave it off in a VM
  without passthrough. No Linux repo links a Ghostty config yet, so this is a hand
  copy for now.

### Things that behave differently on a desktop

- **Every local terminal window attaches to the same tmux session.** `os/debian.zsh`
  auto-attaches local interactive shells to one `main` session, so two windows mirror
  each other. That suits a single WSL window or a console. On a desktop you may prefer
  to run `tmux` yourself:

  ```bash
  echo 'export DOTFILES_NO_AUTOTMUX=1' >> ~/.zshenv
  ```

  It has to be in `~/.zshenv`, not `99-local.zsh`. The attach happens in the OS stage
  at band 80, before the local overrides load.

- **Transparency is the terminal's job.** The tmux bar and prompt are drawn to float
  on a translucent window. Without terminal opacity you get a solid dark background,
  which is also fine.

- **The clipboard is native.** The Kali tier installs `xclip` and `wl-clipboard`, so
  `clip`, tmux copy-mode and nvim's `"+y` reach the desktop clipboard directly. OSC 52
  is only the fallback over SSH.

- **The desktop may claim some shortcuts first.** XFCE binds some Ctrl+Alt and Super
  combinations before the terminal sees them. tmux works through its prefix and is not
  affected. If an nvim Alt binding seems dead, check the desktop's keyboard shortcuts.

## 5. After the bootstrap

- `op signin` — the 1Password CLI is installed. Signing in is up to you.
- `mise install` — the pinned language runtimes from Core's mise config. The
  bootstrap does not install them.
- Put HTB / PG `.ovpn` profiles in `~/.config/attackbox/vpn` for `vpnup`. It is the
  same folder the attack box mounts.
- Engagement data lives in `~/engagements` (`mkengagement <name>`) and practice boxes
  in `~/labs` (`mklab <box>`), both outside the repos.

## Updating later

```bash
cd ~/code/dotgibson/dotfiles-Debian  && git pull && ./bootstrap.sh --links-only
cd ~/code/dotgibson/dotfiles-Offense && git pull && ./bootstrap.sh --links-only
```

Drop `--links-only` when you also want new packages. Core's `up` does the full,
deliberate system upgrade.
