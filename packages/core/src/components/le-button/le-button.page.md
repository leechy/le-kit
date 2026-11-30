---
tag: le-button
tagline: A component you'd expect to see in any UI library. No surprises here.
heroDirection: column
heroWidth: narrow
playground:
  label: Button
  controls: [variant, color, size, disabled, selected, full-width, icon-start, icon-end, icon-only, label, href, tooltip]
anatomy: |
  <le-button variant="solid">
    <le-icon slot="icon-start" name="save"></le-icon>
    Save as
    <le-icon slot="icon-end" name="chevron-down"></le-icon>
  </le-button>
  <le-button variant="outlined" label="Copy">
    <le-icon slot="icon-only" name="copy"></le-icon>
  </le-button>
hero: |
  <le-button variant="solid">Save</le-button>
  <le-button variant="outlined" icon-start="✎">Edit</le-button>
  <le-button variant="clear" color="danger">Delete</le-button>
  <le-button variant="outlined" icon-only="⚙️">Settings</le-button>
  <le-button variant="solid" color="success" size="large">Publish</le-button>
# DRAFT — written by Claude, to be reviewed
whenToUse:
  - To trigger an action — save, send, open a dialog, run a command.
  - As a link that should look like a button (set `href`).
  - Inside toolbars and button groups — it collapses and adapts to them.
whenNotToUse:
  - To move between sections of the app — use navigation or tabs.
  - To pick one of a few options — use a segmented control.
  - For a long list of actions — put them in a context or overflow menu.
recipes:
  - id: save
    title: Save with feedback
    note: >-
      The button says what is happening: Saving… while the request runs, Saved when it is done,
      then back to Save. It is disabled while saving, so a second click can't send the request twice.
      All three views share one place, so the button doesn't jump.
    html: |
      <le-button variant="solid" view="idle" onclick="
        if (this.view !== 'idle') return;
        this.view = 'saving';
        this.disabled = true;
        setTimeout(() => {
          this.view = 'saved';
          this.disabled = false;
          setTimeout(() => (this.view = 'idle'), 1500);
        }, 1200);
      ">
        <le-icon slot="icon-start" name="save" view="idle"></le-icon>
        <span slot="icon-start" view="saving">⏳</span>
        <le-icon slot="icon-start" name="check" view="saved"></le-icon>
        <span view="idle">Save</span>
        <span view="saving">Saving…</span>
        <span view="saved">Saved</span>
      </le-button>
  - id: copy
    title: Copy to clipboard
    note: >-
      Copying gives no visible result of its own, so the button confirms it for a moment and
      comes back. The handler is just the onclick attribute — no JavaScript setup needed.
    html: |
      <le-button view="idle" onclick="
        navigator.clipboard.writeText('npm install le-kit');
        this.view = 'done';
        setTimeout(() => (this.view = 'idle'), 1500);
      ">
        <le-icon slot="icon-start" name="copy" view="idle"></le-icon>
        <le-icon slot="icon-start" name="check" view="done"></le-icon>
        <span view="idle">Copy install command</span>
        <span view="done">Copied</span>
      </le-button>
  - id: confirm-cancel
    title: Confirm and cancel
    note: >-
      One main action per place: it is solid, the way out is clear. The main action goes last,
      at the end of the row, where the eye ends up.
    html: |
      <div style="display: flex; gap: 0.5rem; justify-content: flex-end">
        <le-button variant="clear">Cancel</le-button>
        <le-button variant="solid">Save changes</le-button>
      </div>
  - id: delete
    title: A dangerous action
    note: >-
      Delete asks once more, right in place: the first click turns the button into a confirmation,
      the second one deletes. If nothing happens for three seconds, it calms down again.
    html: |
      <le-button variant="outlined" color="danger" view="idle" onclick="
        if (this.view === 'idle') {
          this.view = 'confirm';
          this.variant = 'solid';
          this.timer = setTimeout(() => {
            this.view = 'idle';
            this.variant = 'outlined';
          }, 3000);
        } else if (this.view === 'confirm') {
          clearTimeout(this.timer);
          this.view = 'done';
          this.variant = 'outlined';
        }
      ">
        <span view="idle">Delete</span>
        <span view="confirm">Click again to delete</span>
        <span view="done">Deleted</span>
      </le-button>
  - id: toggle
    title: On and off
    note: >-
      A button that stays pressed: selected shows the state, the click flips it, and screen readers
      hear it as pressed or not (aria-pressed="false" marks it as a toggle). Use it for one on/off
      setting; for picking one of a few options, use a segmented control.
    html: |
      <le-button variant="outlined" icon-start="⭐" aria-pressed="false"
        onclick="this.selected = !this.selected">
        Favorite
      </le-button>
  - id: icon-row
    title: A row of icon buttons
    note: >-
      Icon-only buttons need a label: screen readers read it, and it shows as a tooltip on hover,
      so the icons don't have to be guessed.
    html: |
      <div style="display: flex; gap: 0.25rem">
        <le-button variant="clear" icon-only="undo" label="Undo"></le-button>
        <le-button variant="clear" icon-only="redo" label="Redo"></le-button>
        <le-button variant="clear" icon-only="copy" label="Copy"></le-button>
      </div>
  - id: link
    title: A link that looks like a button
    note: >-
      When the click goes somewhere, it is a link: with href the button renders as an anchor, so
      opening in a new tab, copying the address and the browser's back button all work.
    html: |
      <le-button href="https://le-kit.dev" target="_blank" icon-end="↗">Open le-kit.dev</le-button>
  - id: form
    title: Send and reset a form
    note: >-
      type works as on the HTML button: submit sends the form it is in, reset clears it. Leave the
      default (button) everywhere else, so a button in a form doesn't send it by accident.
    html: |
      <form
        style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap"
        onsubmit="event.preventDefault(); this.querySelector('output').value = 'Sent: ' + this.name.value"
      >
        <input name="name" value="Ada" aria-label="Name" />
        <le-button type="reset" variant="clear">Reset</le-button>
        <le-button type="submit" variant="solid">Send</le-button>
        <output></output>
      </form>
  - id: toolbar
    title: In a toolbar
    note: >-
      collapsible buttons shrink to their icon when the toolbar runs out of room, and keep the
      label as a tooltip. Drag the edge of the frame to see it.
    html: |
      <le-toolbar>
        <le-button variant="solid" collapsible>
          <le-icon slot="icon-start" name="save"></le-icon>
          Save
        </le-button>
        <le-button variant="outlined" collapsible>
          <le-icon slot="icon-start" name="undo"></le-icon>
          Undo
        </le-button>
        <le-button variant="outlined" collapsible>
          <le-icon slot="icon-start" name="redo"></le-icon>
          Redo
        </le-button>
        <le-button variant="clear" collapsible>
          <le-icon slot="icon-start" name="copy"></le-icon>
          Copy
        </le-button>
      </le-toolbar>
  - id: variants
    title: Variants
    note: The visual style of the button.
    html: |
      <le-button variant="outlined">Outlined</le-button>
      <le-button variant="solid">Solid</le-button>
      <le-button variant="filled">Filled</le-button>
      <le-button variant="clear">Clear</le-button>
      <le-button variant="system">System</le-button>
  - id: colors
    title: Colors
    note: A semantic color token that tells the purpose of the button.
    html: |
      <le-button color="primary">Primary</le-button>
      <le-button color="secondary">Secondary</le-button>
      <le-button color="success">Success</le-button>
      <le-button color="danger">Danger</le-button>
      <le-button color="warning">Warning</le-button>
      <le-button color="info">Info</le-button>
  - id: sizes
    title: Sizes
    note: Small, medium (default) and large.
    html: |
      <le-button size="small">Small</le-button>
      <le-button size="medium">Medium</le-button>
      <le-button size="large">Large</le-button>
  - id: full-width
    title: Full width
    note: Takes the full width of its container — useful in forms and mobile layouts.
    html: <le-button full-width>Full Width Button</le-button>
  - id: disabled
    title: Disabled
    note: Unclickable, and visually shows that it is not available.
    html: |
      <le-button disabled variant="solid">Solid</le-button>
      <le-button disabled>Default</le-button>
      <le-button disabled variant="clear">Clear</le-button>
  - id: icon-start
    title: Icon at the start
    note: Set the icon as a property (handy in frameworks; an emoji works too) or as a slot (handy in plain HTML). The second one is a le-side-panel-toggle — built on le-button — and really toggles the navigation panel on the left.
    html: |
      <le-button icon-start="🏠">Home</le-button>
      <le-side-panel-toggle panel-id="components-navigation" action="toggle" variant="outlined">
        <le-icon slot="icon-start" name="side-panel-start"></le-icon>
        Toggle the Side Panel
      </le-side-panel-toggle>
  - id: icon-end
    title: Icon at the end
    note: Same as icon-start, at the end of the label. The second one toggles the recipes panel on the right.
    html: |
      <le-button variant="clear" icon-end="🫆">Log In</le-button>
      <le-side-panel-toggle panel-id="recipes" action="toggle" variant="outlined">
        Toggle the Side Panel
        <le-icon slot="icon-end" name="side-panel-end"></le-icon>
      </le-side-panel-toggle>
  - id: icon-only
    title: Icon only
    note: With icon-only the label is not shown.
    html: |
      <le-button variant="outlined" icon-only="⚙️">Label Text</le-button>
      <le-button variant="outlined">
        <le-icon slot="icon-only" name="hamburger"></le-icon>
        Label Text
      </le-button>
---
