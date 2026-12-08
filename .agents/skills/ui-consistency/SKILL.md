---
name: ui-consistency
description: Keep one consistent look in the UI — shared controls, theme colours, the same sizes and timings for the same kind of thing, states, motion, waiting, both themes, wording and error messages. Use when a change touches what a person sees (a stylesheet, a component, a label), and in a housekeeping full pass of a project with a UI.
---

# UI consistency

The `housekeeping` skill sends here (question 8) when a change touches
what a person sees. Compare the change with the nearest thing of the same
kind: another menu, dialog, row or button.

## The questions

- **A control that exists already:** does the new code style again what a
  shared control or class does? Use that.
- **Colours:** a variable or token of the theme, never a colour written
  out in a rule. A shadow is a colour too.
- **The same kind of thing, the same values:** corner radius, font size
  and weight, padding and gaps, shadow, how long a transition takes, icon
  size. The value most used for that kind of thing is the standard, and a
  value of its own (0.15s beside 0.12s) needs a reason.
- **States:** hover, keyboard focus, disabled and selected, as its
  neighbours have them.
- **Motion:** the same kind of thing appears and leaves the same way, in
  the same time.
- **Waiting:** something that's usually quick doesn't flash a spinner;
  something that takes long says what it's waiting for, never just
  "Working…".
- **Both themes:** does it read in light and in dark? A value that only
  suits one of them is a variable missing.
- **Words:** labels in sentence case, "…" as one character, and the same
  word for the same thing everywhere.
- **Errors:** a message says what couldn't be done, then why.

A diff shows values, not how they look together. When the change is about
looks, look at it, in both themes.

## In a full pass

Count what the stylesheets and components use (font sizes and weights,
radii, shadows, transitions, icon sizes, colours written out) and read the
tail of each list, where the odd ones are. Look at where a value is used
before calling it stray: some are meant (a round avatar). The stray ones
go in one issue together. Moving a whole kind of value to a shared
variable, or anything that changes how a screen looks at a glance, gets an
issue of its own. Issues follow "Filing issues" in the `housekeeping`
skill.
