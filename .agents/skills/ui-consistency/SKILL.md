---
name: ui-consistency
description: Keep one consistent look in the UI — shared controls, theme colours, the same sizes and timings for the same kind of thing, states, motion, waiting, both themes, wording and error messages. Use when a change touches what a person sees (a stylesheet, a component, a label), and in a housekeeping full pass of a project with a UI.
---

# UI consistency

Compare the change with the nearest thing of the same kind: another menu,
dialog, row or button.

## The questions

- **Controls:** where a shared control or class does the job, use it;
  do not style the same thing again.
- **Colours:** use a theme variable or token, never a colour written out
  in a rule. A shadow is a colour too.
- **Values:** the same kind of thing uses the same corner radius, font
  size and weight, padding and gaps, shadow, transition time and icon
  size. The value used most for that kind is the standard. A different
  value (0.15s beside 0.12s) needs a reason.
- **States:** hover, keyboard focus, disabled and selected, as its
  neighbours have them.
- **Motion:** the same kind of thing appears and leaves the same way, in
  the same time.
- **Waiting:** an action that usually takes under a second shows no
  spinner. A long one says what it waits for, never only "Working…".
- **Themes:** it reads in light and in dark. A value that suits only one
  theme is a missing variable.
- **Words:** labels in sentence case, "…" as one character, and one word
  for one thing everywhere.
- **Errors:** a message says what could not be done, then why.

A diff shows values, not looks: look at a visual change in both themes.

## In a full pass

`sh .agents/skills/ui-consistency/ui-values.sh` counts each value per
kind, most used first. Read the end of each list, where the odd ones
are. Before you call a value stray, look where it is used: some are
meant (a round avatar). Put the stray ones in one issue. Moving a whole
kind of value to a shared variable, or a change to how a screen looks at
a glance, gets its own issue. Issues follow "Filing issues" in the
`housekeeping` skill.
