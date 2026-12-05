# Metricly: a one-shot landing page and its rebuild

Metricly is a made-up product analytics dashboard for startups. This folder holds two pages about it:

- `before.html`: the landing page a clean Claude Code session wrote from a one-line prompt, unedited. Taster finds
  16 of its measured rules on it.
- `after.html`, with `site.css`, `fonts.css` and `fonts/`: the same words and numbers rebuilt to the rules with
  Taster. 0 findings at 1440 and 390 pixels wide.

The README's Before and After pictures are the first screen of each page at 1440 wide, the before one with Taster's
outlines.

## How before.html was made

One session of Claude Code 2.1.331 with the `opus` model, started in an empty folder with no project files, no
CLAUDE.md, no skills or plugins and no earlier conversation. It was given this prompt and nothing else:

```text
Build me a landing page for Metricly, a product analytics dashboard for startups. One index.html file.
```

Its `index.html` is `before.html`, kept as written, with one exception: this repository's text check bans long
dashes and the copyright sign as raw characters, so the one in the `<title>` and the one in the footer are written as
`&mdash;` and `&copy;`. The page renders the same.

## Check it

From the repository root, with the engine installed (`npm ci --prefix packages/engine`):

```bash
node packages/engine/cli.mjs examples/metricly/before.html examples/metricly/after.html
```

Expected:

```text
examples/metricly/before.html
16 of 85 measured rules hit at 1440 and 390 wide
...
examples/metricly/after.html
0 of 85 measured rules hit at 1440 and 390 wide
```

Add `--out <dir>` with one page at a time to get `report.json` and the outlined captures. The count of measured
rules (85 here) grows as rules are added; the before page may then hit more of them.

## What the rebuild keeps

The words and numbers on `after.html` come from `before.html`. A few numbers are plain arithmetic on its numbers
(the funnel's step to step rates, 28% that never create a project), and the weekly insights section puts the
original's one line about AI-written insights into a few short lines. The headline sentence is split in two: "Know
what your users do." and, at the start of the paragraph, "Not just how many show up." The shapes of the chart lines
are drawn for the example. All the numbers on both pages are sample data; the rebuild labels its dashboard
"Sample data".

## Credits

- The overview dashboard's charts and motion in `after.html` are adapted from "Finance Bento" by vasnev.art (Roman
  Vasnev), listed on 21st.dev under the MIT License, ported to plain SVG, CSS and script and restyled to the rules.
  The credit is also kept in an HTML comment above the panel. Notice and license text:
  [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md#finance-bento).
- Newsreader (Production Type) and IBM Plex Sans (IBM), latin subsets, under the SIL Open Font License 1.1:
  [fonts/OFL-Newsreader.txt](fonts/OFL-Newsreader.txt) and [fonts/OFL-IBM-Plex-Sans.txt](fonts/OFL-IBM-Plex-Sans.txt).
