# CLAUDE.md: gphill1396.github.io

Grant Phillips's portfolio, served at grantphillips.studio by GitHub Pages. Its first job is to help Grant get hired as a product owner. Every change is judged against that.

## Layout

- `index.html`: the home page. Hero, case studies (one shown at a time), how I work, testimonials from LinkedIn, the career and projects board, contact form.
- Skills on the home page: one closed `<details class="skill-src">` list in `index.html` holds every skill and the places it was used. `site.js` turns it into chips with one panel. Add `data-lead` to a skill to show it in the first row, and `data-app` to a place that is a side project (jobs are listed first). A skill with no confirmed place goes on the group's "Also" line, not in a chip.
- `projects/index.html`: side projects. Linked from the board.
- `elsewhere/index.html`: personal creative work. Reached only through the dot in the home page footer. `music/index.html` just forwards to it.
- `404.html`: not-found page. Uses absolute paths because it is served at any depth.
- `assets/site.css`, `assets/site.js`, `assets/theme.js`: shared styles and behaviour. `assets/otherside.css` restyles `elsewhere/`.
- `Grant-Phillips-Resume.pdf`: the public resume.
- `tests/check.py`: run before every push.

There is no build step. The HTML files are the source of truth, so edit them directly and keep the header, footer and logo markup the same on every page.

## Rules

- **Contact details:** no email address, phone number or street address anywhere, including the resume PDF. People reach Grant through the contact form or LinkedIn. Location is "Dayton, Ohio area".
- **Home page scope:** professional work only. Personal creative work stays on `elsewhere/` and is not added to the menu. The one exception Grant has cleared: the About bio may mention music in a plain sentence, with no band names, links or embeds.
- **Claims:** numbers and wording must match the resume or something Grant has confirmed. Do not round up or infer results.
- **Public detail:** about Grant's current employer and its client, exact incident counts and the causes of incidents stay off the site and the public resume. They are for interviews, and the full figures live in the Master Resume in Drive. Grant has cleared team size, the move from four clients to seven, and "largest clients" for public pages.
- **Copy:** plain and informational. Buttons use verbs. Error messages say what to do next. No slogans.
- **Links:** outside links, project links and the resume open in a new tab with `rel="noopener"`. Jumps within the site stay in the same tab.
- **Logo:** the header mark carries its own `fill`, `stroke` and width attributes on the `<svg>`, so both letters draw even if the stylesheet is stale or missing. The stylesheet only sets the colours.
- **Photo:** one headshot, `assets/grant-phillips.jpg`, in the hero at every width. Below 1100px it floats to the right of the headline and must stay shorter than two headline lines, so it adds no height. It is not repeated in About.
- **Security:** each page carries a content security policy, so no inline scripts and no `style=""` attributes. Set styles from the stylesheet or from script.
- **Embeds:** nothing from another site loads until the visitor asks. The Spotify player on `elsewhere/` is built by `site.js` when its button is pressed; no page has an `<iframe>` in its markup, and only that page's policy has a `frame-src`. Never on the home page.
- **Without scripts:** the page must still read correctly. Tabs fall back to stacked sections and the board shows every card.
- **Accessibility:** a link that opens a new tab ends with `<span class="sr"> (opens in a new tab)</span>`. Form fields use `--field` for their border so the edge is visible. A link on its own line needs a target at least 24px tall. Nothing may widen the page at 320px.
- **Testimonials:** four short highlights from recommendations on Grant's LinkedIn profile, quoted exactly and never reworded. No names, titles or links on a quote, only the relationship (manager, teammate). One link under them goes to his LinkedIn profile.
- **About:** the section opens with who Grant is (`.me`), then the board. Personal statements there must be things Grant has said himself.
- **Commits:** leave them attributed to Claude. Do not commit under Grant's name.

## Before pushing

1. `python3 tests/check.py` must pass. After changing anything in `assets/`, run `python3 tests/check.py --stamp` first: it puts a content version on every stylesheet and script link, so a phone never shows a new page with an old cached stylesheet.
2. Look at the change at phone width (390px) and desktop width (1280px), in light and dark mode.
3. After any change to links or jumps, click through them: the case study switcher, the board cards, the number line, the skill panel and the sprint strip all point at case studies.
4. The case studies must not start lower on the page than they do now: about 1,430px down at 390px wide, 1,090px at 1280px.

Grant prefers features scoped as user stories with acceptance criteria.
