---
title: Publishing a write-up
description: Turn a retired or own-lab box from mklab into a /writeups page, structured by the htpx attacks it used.
section: Guides
order: 3
---

# Publishing a write-up

A practice box goes from notes to a page on this site in three steps. The page is built
around the [htpx](https://github.com/dotgibson/htpx) attacks the box used, so each step on
it appears beside the detection that would have caught it.

## 1. Work the box

`mklab <box> <target> htb` in dotfiles-Offense creates `~/labs/<box>/` and seeds
`writeup.md`. Fill it in as you go. Two fields matter for publishing:

- **`Status:`** must be `retired` or `own-lab`. Writing up a live box breaks the platform's
  terms, so anything else is refused.
- **`htpx:`** lists the red entry ids you used, for example
  `asreproast-getnpusers, dcsync-secretsdump`. Browse them with `htpx`.

## 2. Generate the page

```sh
writeup <box> --check    # validate only
writeup <box>            # writes src/content/writeups/<box>.md in your dotfiles-web checkout
```

`writeup` reads `$DOTFILES_WEB`, or `~/code/dotgibson/dotfiles-web` when that exists. It
refuses a page with an empty TL;DR, Foothold or Lessons section, a leftover template
prompt, an unknown or blue htpx id, or anything that looks like a flag or hash. Write
`<redacted>` in its place.

## 3. Review and commit here

Read the generated page, then commit it on a branch in this repo. The build checks every
htpx id against `src/data/corpus.json` and fails on one it does not know, which usually
means the corpus data here is behind htpx. Edit the lab's `writeup.md` and re-run
`writeup <box> --force` rather than hand-editing the generated file.
