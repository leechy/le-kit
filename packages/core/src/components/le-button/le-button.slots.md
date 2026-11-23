---
views:
  text: >-
    Children of any slot can be marked with `view`, and `view` on the button picks which
    ones are shown. All views share one place, so the button keeps the size of the largest
    one and doesn't move (`view-size="current"` follows the current view instead).
    `motion-preset` picks how the views switch.
  sample: |
    <le-button view="idle" variant="solid">
      <le-icon slot="icon-start" name="save" view="idle"></le-icon>
      <span slot="icon-start" view="saving">⏳</span>
      <le-icon slot="icon-start" name="check" view="saved"></le-icon>
      <span view="idle">Save</span>
      <span view="saving">Saving…</span>
      <span view="saved">Saved</span>
    </le-button>
---

## Properties or slots

A couple of properties can be set either as properties or as slots — the icons. In frameworks it is
often easier to pass them as properties; in plain HTML a slot is easier, and any element (or just an
emoji) works as an icon. Pick what works best for you. Everything that is not in one of the three icon
slots becomes the label of the button.
