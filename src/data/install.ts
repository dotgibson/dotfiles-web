// Per-platform install guides. Each platform has ordered steps; each step has a
// short title, optional prose, and a code block (lang drives the prompt glyph).
export interface InstallStep {
  title: string;
  body?: string;
  code?: string;
  lang?: 'bash' | 'powershell';
}

export interface Platform {
  id: string;
  label: string;
  repo: string; // repo slug under the owner
  available: boolean; // false -> show "coming soon" note
  intro: string;
  steps: InstallStep[];
}

export const platforms: Platform[] = [
  {
    id: 'macos',
    label: 'macOS',
    repo: 'dotfiles-MacBook',
    available: true,
    intro: 'For Apple Silicon. Homebrew does the heavy lifting; Core is vendored, so a clone is ready to go. Homebrew no longer installs on Intel Macs, so a new one can only link the config: ./bootstrap.sh --links-only.',
    steps: [
      {
        title: 'Clone the repo',
        body: 'The Core layer is already vendored under core/ — no submodule flags.',
        code: 'git clone https://github.com/dotgibson/dotfiles-MacBook ~/dotfiles-MacBook\ncd ~/dotfiles-MacBook',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'A dry run prints every symlink it would create and changes nothing.',
        code: './bootstrap.sh --links-only --dry-run',
      },
      {
        title: 'Provision + wire',
        body: 'Homebrew, brew bundle, then symlinks. Idempotent — re-run any time.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Optional system prefs',
        body: 'Apply the opt-in macOS defaults (may require a logout).',
        code: './bootstrap.sh --macos-defaults',
      },
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    repo: 'dotfiles-Windows',
    available: true,
    intro: 'PowerShell 7 + Developer Mode (or run elevated) so symlinks work. The host layer only — WSL distros configure themselves.',
    steps: [
      {
        title: 'One-line bootstrap',
        body: 'Clones the repo and runs the installer. Needs git and pwsh 7+.',
        code: 'irm https://raw.githubusercontent.com/dotgibson/dotfiles-Windows/main/bootstrap.ps1 | iex',
        lang: 'powershell',
      },
      {
        title: 'Or install manually',
        body: 'Clone, then run the installer. -DryRun previews everything; -SkipPackages only re-wires links.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Windows.git\ncd dotfiles-Windows\n.\\install.ps1',
        lang: 'powershell',
      },
      {
        title: 'Finish up',
        body: 'Open a new PowerShell window, set git identity, and apply mirrored WSL networking.',
        code: '# set name/email in ~/.gitconfig.local, then:\nwsl --shutdown',
        lang: 'powershell',
      },
    ],
  },
  {
    // A ROLE layer, so this guide is a TWO-REPO stack: the OS-native layer first,
    // then this on top. dotfiles-Offense owns no package manager, clipboard or paths.
    id: 'offense',
    label: 'Offense (role layer)',
    repo: 'dotfiles-Offense',
    available: true,
    intro:
      'The offensive role layer, stacked on an OS-native layer rather than replacing one. Kali is the box it is built for, and dotfiles-Debian provisions that — so this is two repos, in order. It installs nothing by default. Engagement data never lives in the repo.',
    steps: [
      {
        title: 'Install the OS-native layer first',
        body: 'dotfiles-Debian covers Ubuntu, Debian and Kali. Skip this step only if you already run one of the fleet’s OS layers.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Debian ~/dotfiles-Debian\n~/dotfiles-Debian/bootstrap.sh',
      },
      {
        title: 'Clone the role layer',
        code: 'git clone https://github.com/dotgibson/dotfiles-Offense ~/dotfiles-Offense\ncd ~/dotfiles-Offense',
      },
      {
        title: 'Wire it, and see what you have',
        body: 'The default run creates the symlinks and reports which offensive tools are on $PATH, installed but unreachable, or missing. It installs nothing.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Install the tool stack (opt-in)',
        body: 'On Kali this is apt from install/offensive-packages.txt. On any other Debian-family box it is a smaller portable subset via pipx and go — the rest of that list is Kali-packaged.',
        code: './bootstrap.sh --install',
      },
      {
        title: 'Apply WSL networking',
        body: 'Running Kali under WSL2? It is NAT’d — a listener isn’t reachable from your LAN until you enable mirrored networking on the Windows side. The example file ships in dotfiles-Debian.',
        code: '# drop wsl/windows.wslconfig.example at %UserProfile%\\.wslconfig, then from Windows:\nwsl.exe --shutdown',
      },
    ],
  },
  {
    // The BLUE mirror of the Offense guide, and a role layer on the same terms — the
    // OS-native layer goes on first. Unlike Offense this does not single out Kali:
    // the detection stack is containers, so any OS-native layer will do.
    id: 'defense',
    label: 'Defense (role layer)',
    repo: 'dotfiles-Defense',
    available: true,
    intro:
      'The defensive role layer — detection engineering and investigation, stacked on an OS-native layer rather than replacing one. Genuinely distro-agnostic: the heavy stack is containers, so you do not need Security Onion or any dedicated blue-team distro. It installs nothing. Case data never lives in the repo.',
    steps: [
      {
        title: 'Install the OS-native layer first',
        body: 'Any of the fleet’s OS layers works — this repo owns no package manager, clipboard or paths. Skip this step if you already run one.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Fedora ~/dotfiles-Fedora\n~/dotfiles-Fedora/bootstrap.sh',
      },
      {
        title: 'Clone the role layer',
        code: 'git clone https://github.com/dotgibson/dotfiles-Defense ~/dotfiles-Defense\ncd ~/dotfiles-Defense',
      },
      {
        title: 'Wire it, and see what you have',
        body: 'The default run creates the symlinks, adds the defense stage to the loader, and probes for the forensics tools and Docker. It installs nothing. Use --dry-run first if you want the plan without the changes.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Bring up the detection lab (opt-in)',
        body: 'The blue stack runs in containers from docker/detection-lab.compose.yml — siemup starts it detached, siemdown tears it down. Both need Docker; they are HAVE_*-guarded, so they simply say so when it is missing.',
        code: 'siemup\n# ... and when you are done:\nsiemdown',
      },
      {
        title: 'Open a case',
        body: 'mkcase scaffolds an investigation under ~/cases — outside the repo by design, exactly as dotfiles-Offense keeps engagements in ~/engagements. Version-controlled detection content (Sigma, Sysmon, Zeek/Suricata, SIEM) lives under detections/.',
        code: 'mkcase suspicious-powershell',
      },
    ],
  },
  {
    id: 'linux',
    label: 'Linux distros',
    repo: 'dotfiles-Fedora',
    available: true,
    intro:
      'Fedora is the template; Arch, Debian/Ubuntu/Kali, openSUSE, Alpine, and Gentoo are stamped from it — same structure every time, only the package manager and a few distro quirks change. Pick the repo for your distro; the flow below is identical across all of them. Debian/Ubuntu is the one with a twist: it targets a frozen LTS, so it installs more from pinned upstream assets than the rest.',
    steps: [
      {
        title: 'Clone your distro’s repo',
        body: 'Swap Fedora for Arch, Debian, openSUSE, Alpine, or Gentoo. Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Fedora ~/dotfiles-Fedora\ncd ~/dotfiles-Fedora',
      },
      {
        title: 'Preview the plan (optional)',
        body:
          'A dry run prints every planned action and changes nothing — every distro repo supports it, and on every one provisioning is skipped rather than faked, while the host probe still runs. Adding --links-only narrows the preview to the symlinks, leaving out both the package manager and the probe.',
        code: './bootstrap.sh --links-only --dry-run',
      },
      {
        title: 'Provision + wire',
        body: 'Installs the distro package layer, then symlinks. Idempotent — re-run any time. exec zsh to land in the new shell.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Per-distro flags',
        body:
          'Fedora / openSUSE: --no-flatpak skips Flatpak. Gentoo: --no-sync skips the slow emerge --sync on re-runs. Arch: a manual/minimal box needs the stage-0 prep in SETUP.md first (git, sudo, a UTF-8 locale). Alpine: run as root or with doas; enable the community repo. Debian/Ubuntu: the same repo also covers Kali rolling — --no-upgrade keeps apt-get update but skips full-upgrade, --no-unattended leaves automatic security updates off, and --force-os is needed on other derivatives like Mint or Pop!_OS.',
      },
      {
        title: 'Close relatives',
        body:
          'Three of these repos also cover the systems built on or beside their distro, with the same commands. Fedora: RHEL, Rocky, AlmaLinux, Oracle Linux and CentOS Stream 9 and 10, and Amazon Linux 2023. openSUSE: SUSE Linux Enterprise 15 and 16. Alpine: Nura, which was called postmarketOS until release 26.12. What their own repositories lack is downloaded and checked against a pinned SHA-256, and the installer lists anything it could not get.',
      },
    ],
  },
  {
    // Its own platform, not a line in `linux`: NixOS is not stamped from Fedora and its
    // bootstrap installs nothing — nix declares the packages, so the order inverts.
    id: 'nixos',
    label: 'NixOS',
    repo: 'dotfiles-NixOS',
    available: true,
    intro:
      'The one declarative host. nix owns the package set, PATH and the login-shell declaration (nix/nixos.nix + nix/home.nix); bootstrap.sh installs nothing, never escalates, and only wires the links. So the order inverts: nix first, bootstrap last.',
    steps: [
      {
        title: 'Clone the repo',
        body: 'Clone before anything else — the next step imports a module from this checkout. Core is already vendored under core/.',
        code: 'git clone https://github.com/dotgibson/dotfiles-NixOS ~/dotfiles-NixOS',
      },
      {
        title: 'Rebuild the system',
        body: 'Import ~/dotfiles-NixOS/nix/nixos.nix from your configuration.nix, and set users.users.<you>.shell = pkgs.zsh there — the bootstrap never runs chsh. On channels, add nixos-25.05 and home-manager release-25.05 first (nix/README.md); flake users import the same modules and skip that.',
        code: 'sudo nixos-rebuild switch',
      },
      {
        title: 'Apply the home profile',
        body: 'The package set, PATH and tpm come from nix/home.nix. It deliberately declares no home.file or programs.zsh — the bootstrap owns those links, and two owners deadlock activation.',
        code: 'home-manager switch',
      },
      {
        title: 'Only now, the links',
        body: 'Wires Core + the NixOS layer. --dry-run previews; --links-only also skips the report-only host probe.',
        code: 'cd ~/dotfiles-NixOS\n./bootstrap.sh\nexec zsh',
      },
    ],
  },
  {
    // Its own platform, not a line in `linux`: a fresh FreeBSD has no bash, git or sudo, so
    // there is a step as root before the clone.
    id: 'freebsd',
    label: 'FreeBSD',
    repo: 'dotfiles-FreeBSD',
    available: true,
    intro:
      'The same terminal on FreeBSD, installed from its own packages. Tested on 15.2 and 14.5 on Intel and AMD; ARM is untested. The desktop is optional.',
    steps: [
      {
        title: 'Prepare the system, as root',
        body: 'FreeBSD starts without bash, git or sudo, and the installer needs all three. Put your own user name in place of you, then log out and back in as yourself.',
        code: "pkg install -y bash git sudo\necho '%wheel ALL=(ALL:ALL) ALL' > /usr/local/etc/sudoers.d/wheel\npw groupmod wheel -m you",
      },
      {
        title: 'Clone the repo',
        body: 'Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-FreeBSD ~/dotfiles-FreeBSD\ncd ~/dotfiles-FreeBSD',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'Lists every package and link it would add, and changes nothing.',
        code: './bootstrap.sh --dry-run',
      },
      {
        title: 'Install',
        body: 'Installs the packages, links the configuration and makes zsh your login shell. It is safe to run again.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Desktop (optional)',
        body: 'Adds the i3 desktop and remote access to it. Set a password, then connect any remote desktop (RDP) client to the machine. The login opens the desktop, with a FreeBSD wallpaper.',
        code: './bootstrap.sh --desktop\nsudo passwd "$USER"',
      },
      {
        title: 'Updating later',
        body: 'up updates your packages and never the base system. It ends by saying how the base system stands and which command updates it.',
        code: 'up',
      },
    ],
  },
  {
    // Its own platform, not a line in `linux`: a fresh Void has no git, and the installer
    // updates the whole system first because Void is a rolling release.
    id: 'void',
    label: 'Void Linux',
    repo: 'dotfiles-Void',
    available: true,
    intro:
      'The same terminal on Void Linux, installed from its own packages. For the standard (glibc) edition on Intel, AMD and ARM; the musl edition is not supported. The desktop is optional.',
    steps: [
      {
        title: 'Install git',
        body: 'A new Void system has no git. The first line updates the package manager itself, which Void asks for before anything else.',
        code: 'sudo xbps-install -Syu xbps\nsudo xbps-install -Syu git',
      },
      {
        title: 'Clone the repo',
        body: 'Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Void ~/dotfiles-Void\ncd ~/dotfiles-Void',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'Lists every package and link it would add, and changes nothing.',
        code: './bootstrap.sh --dry-run',
      },
      {
        title: 'Install',
        body: 'Updates the system, installs the packages, links the configuration, turns on cron and makes zsh your login shell. It is safe to run again.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Desktop (optional)',
        body: 'Adds the i3 desktop and remote access to it, which is built from source in a few minutes. Set a password, then connect any remote desktop (RDP) client to the machine. The login opens the desktop, with Void’s logo as the wallpaper. Run the installer with --desktop again after an upgrade of xorg-server.',
        code: './bootstrap.sh --desktop\nsudo passwd "$USER"',
      },
      {
        title: 'Updating later',
        body: 'up updates the whole system, because Void has no safe way to update only some packages. Reboot after a kernel update.',
        code: 'up',
      },
    ],
  },
  {
    // Its own platform: a fresh OpenBSD has no bash or git, and doas allows nothing.
    id: 'openbsd',
    label: 'OpenBSD',
    repo: 'dotfiles-OpenBSD',
    available: true,
    intro:
      'The same terminal on OpenBSD, installed from its own packages. Tested on 8.0 on Intel and AMD; ARM is untested. There is no desktop yet.',
    steps: [
      {
        title: 'Prepare the system, as root',
        body: 'OpenBSD starts without bash or git, and doas allows nothing until you say so. The user you made in the installer is already in wheel. For another one, use the last line without its #, with its name in place of you. Then log out and back in as yourself.',
        code: "pkg_add bash git\necho 'permit persist :wheel' >> /etc/doas.conf\n# usermod -G wheel -L staff you",
      },
      {
        title: 'Clone the repo',
        body: 'Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-OpenBSD ~/dotfiles-OpenBSD\ncd ~/dotfiles-OpenBSD',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'Lists every package and link it would add, and changes nothing.',
        code: './bootstrap.sh --dry-run',
      },
      {
        title: 'Install',
        body: 'Installs the packages, links the configuration and makes zsh your login shell. It is safe to run again.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Updating later',
        body: 'up updates your packages and never the base system. It ends by saying how many base patches are waiting and which command installs them.',
        code: 'up',
      },
    ],
  },
  {
    // Its own platform: a fresh NetBSD has no bash, git, sudo or package installer.
    id: 'netbsd',
    label: 'NetBSD',
    repo: 'dotfiles-NetBSD',
    available: true,
    intro:
      'The same terminal on NetBSD, installed from pkgsrc’s ready-made packages. Tested on 11.1 on Intel and AMD; ARM is untested. There is no desktop yet.',
    steps: [
      {
        title: 'Prepare the system, as root',
        body: 'NetBSD starts without bash, git, sudo or pkgin, the package installer. If you already took pkgin in the NetBSD installer, skip the first two lines. Put your own user name in place of you, then log out and back in as yourself.',
        code: "export PKG_PATH=\"https://cdn.NetBSD.org/pub/pkgsrc/packages/NetBSD/$(uname -p)/$(uname -r)/All\"\npkg_add pkgin\npkgin -y update\npkgin -y install bash git sudo\necho '%wheel ALL=(ALL:ALL) ALL' > /usr/pkg/etc/sudoers.d/wheel\nusermod -G wheel you",
      },
      {
        title: 'Clone the repo',
        body: 'Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-NetBSD ~/dotfiles-NetBSD\ncd ~/dotfiles-NetBSD',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'Lists every package and link it would add, and changes nothing.',
        code: './bootstrap.sh --dry-run',
      },
      {
        title: 'Install',
        body: 'Installs the packages, links the configuration and makes zsh your login shell. It is safe to run again. The first start of Neovim then builds its syntax parsers, which takes a few minutes.',
        code: './bootstrap.sh\nexec zsh',
      },
      {
        title: 'Updating later',
        body: 'up updates your packages and never the base system. It ends by saying which release is running and where the upgrade guide is.',
        code: 'up',
      },
    ],
  },
  {
    // Its own platform: not a Linux distro in practice. No root, no /usr, and the app itself
    // has to come from the right place.
    id: 'termux',
    label: 'Android (Termux)',
    repo: 'dotfiles-Termux',
    available: true,
    intro:
      'The same terminal on an Android phone, tablet or Chromebook, in the Termux app, with no root. Tested in Termux’s own image on ARM and Intel, not yet on a real phone. Plan for about 4 GB of storage.',
    steps: [
      {
        title: 'Install Termux, then git',
        body: 'Get Termux from F-Droid or from its GitHub releases. The one in the Play Store is a cut-down version. Then, in Termux:',
        code: 'pkg upgrade\npkg install git',
      },
      {
        title: 'Clone the repo',
        body: 'Core is already vendored under core/, so the clone is self-contained.',
        code: 'git clone https://github.com/dotgibson/dotfiles-Termux ~/dotfiles-Termux\ncd ~/dotfiles-Termux',
      },
      {
        title: 'Preview the plan (optional)',
        body: 'Lists every package and link it would add, and changes nothing.',
        code: './bootstrap.sh --dry-run',
      },
      {
        title: 'Install',
        body: 'Upgrades Termux, installs the packages, links the configuration, makes zsh your login shell and gives the app a font with icons and the Tokyo Night colours. Open a new session afterwards. It is safe to run again.',
        code: './bootstrap.sh',
      },
      {
        title: 'Updating later',
        body: 'up updates every package, because Termux keeps one version of each library. maint-run does the daily maintenance when you ask; Android stops programs that run in the background, so there is no nightly job.',
        code: 'up',
      },
    ],
  },
];
