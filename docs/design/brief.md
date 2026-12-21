# Design brief (committed before markup)

Domain: local service scheduling (healthcare adjacent), multi-tenant operations SaaS.
Audience: receptionists and clinic owners in Hawassa who are not technical, plus
patients on mid-range Android phones. Calm and legible beats decorative.
Mood: trustworthy, quietly modern, human. Not clinical-cold, not startup-loud.
Motion depth: subtle feedback only (state transitions, focus, drawers). No ambient
animation, no entrance choreography.
Layout family:
- Discovery: editorial directory, left-aligned masthead, inline search, category rail,
  then a ranked list of businesses (not four equal cards).
- Business profile and booking: read-first column plus a sticky booking summary on
  desktop, stacked on mobile.
- Dashboard: persistent sidebar on wide screens, bottom tab bar on phones, one leading
  number per screen rather than a wall of stat cards.
Reference anchor: the restraint of Linear's chrome plus the plain-language clarity of a
well-designed public health service. Public pages read like a city directory, not a
marketing landing page.

## Tokens

- Neutral: warm stone scale, off-black ink `#16181A` on paper `#FBFBF9` (no pure black
  or pure white).
- Brand: deep teal `#0D5C4F` for primary actions and current navigation state. One
  accent only; status colours come from semantic tokens.
- Semantic: success `#1F6B4A`, warning `#8A5312`, danger `#9A2F26`, info `#2B4C6F`.
- Type: Inter (UI, tabular numerals for times and money). Noto Sans Ethiopic for Amharic
  text. Display sizes: page title 2.5x body minimum; body 15px/1.55; dense table text
  13px with 1.45 line height.
- Spacing on a 4px rhythm. Radii 6px controls, 10px surfaces. One hairline border token;
  shadows only for overlays.
- Status is never colour alone: always icon plus word.

## Copy rules

Plain language, sentence case, no exclamation marks, no marketing filler, no em dashes,
no emoji. Every empty state names the next action. Every destructive dialog names the
record and the consequence. Times are shown as `09:30` with the branch timezone stated
once per screen.
