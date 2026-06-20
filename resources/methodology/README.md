# Methodology source materials

This folder holds canonical source material the `bloom-eos-coach` agent reads to ground its recommendations. Without these files the agent will fall back to general knowledge (reasonable, but it can hallucinate specifics).

## What to drop here

### EOS (Wickman) — for the Coach to cite
- `traction.pdf` — *Traction: Get a Grip on Your Business*
- `get-a-grip.pdf` — *Get a Grip*
- `rocket-fuel.pdf` — *Rocket Fuel* (Visionary / Integrator)
- `how-to-be-a-great-boss.pdf`
- `what-the-heck-is-eos.pdf`

### Bloom Growth — methodology only, not marketing
- `bloom-8-essentials.md` — your own notes on the 8 Essentials, or saved markdown of bloomgrowth.com methodology pages
- `bloom-weekly-agenda.md` — the canonical agenda + timing + facilitator script
- `bloom-quarterly-agenda.md`
- `bloom-annual-agenda.md`
- `accountability-chart-guide.md`
- `rprs-guide.md` — Right Person Right Seat / People Analyzer

### Internal interpretations
- `xood-customizations.md` — anything Company X (the first org) has chosen to do differently from the canon, with the *reason*

## What NOT to drop here

- bloomgrowth.com marketing copy, screenshots, logos, color palettes. The product positioning forbids copying these (see [CLAUDE.md](../../CLAUDE.md) §Positioning).
- Any material licensed under terms that prohibit local copies. Use links instead.

## Why this matters

The Coach agent is referenced from [.claude/agents/bloom-eos-coach.md](../../.claude/agents/bloom-eos-coach.md). When you ask it to review a feature for fidelity, it will consult these files. Better source material = sharper review.
