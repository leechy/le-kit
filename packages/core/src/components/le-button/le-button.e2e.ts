import { describe, it } from '@jest/globals';
import { newE2EPage } from '@stencil/core/testing';

describe('le-button e2e', () => {
  it('activates with keyboard Enter key', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button>Submit</le-button>');

    const clickEvent = await page.spyOnEvent('click');

    // The native <button> is inside the shadow DOM — focus and press there.
    const innerButton = await page.find('le-button >>> button.le-button-container');
    await innerButton.focus();
    await innerButton.press('Enter');

    expect(clickEvent).toHaveReceivedEventTimes(1);
  });

  it('activates with keyboard Space key', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button>Submit</le-button>');

    const clickEvent = await page.spyOnEvent('click');

    const innerButton = await page.find('le-button >>> button.le-button-container');
    await innerButton.focus();
    await innerButton.press('Space');

    expect(clickEvent).toHaveReceivedEventTimes(1);
  });

  it('does not activate with keyboard when disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button disabled>Disabled</le-button>');

    const clickEvent = await page.spyOnEvent('click');

    const innerButton = await page.find('le-button >>> button.le-button-container');
    await innerButton.press('Enter');
    await innerButton.press('Space');

    expect(clickEvent).toHaveReceivedEventTimes(0);
  });

  it('does not emit click when disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button disabled>Disabled</le-button>');

    const clickEvent = await page.spyOnEvent('click');

    const host = await page.find('le-button');
    await host.click();

    expect(clickEvent).toHaveReceivedEventTimes(0);
  });

  it('renders as a native anchor when href is provided', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button href="/docs" target="_blank">Docs</le-button>');

    const anchor = await page.find('le-button >>> a.le-button-container');

    expect(anchor).not.toBeNull();
    expect(await anchor.getAttribute('href')).toBe('/docs');
    expect(await anchor.getAttribute('target')).toBe('_blank');
  });

  it('anchor mode activates with Enter key', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button href="#docs">Docs</le-button>');

    const clickEvent = await page.spyOnEvent('click');

    const anchor = await page.find('le-button >>> a.le-button-container');
    await anchor.focus();
    await anchor.press('Enter');

    expect(clickEvent).toHaveReceivedEventTimes(1);
  });

  it('is focusable and reachable via Tab', async () => {
    const page = await newE2EPage();
    await page.setContent('<button id="before">Before</button><le-button>Target</le-button>');

    await page.focus('#before');
    await page.keyboard.press('Tab');

    const activeTag = await page.evaluate(() => document.activeElement?.tagName.toLowerCase());
    expect(activeTag).toBe('le-button');
  });

  it('disabled button is not focusable via Tab', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<button id="before">Before</button><le-button disabled>Target</le-button><button id="after">After</button>',
    );

    await page.focus('#before');
    await page.keyboard.press('Tab');

    const activeId = await page.evaluate(() => document.activeElement?.id);
    expect(activeId).toBe('after');
  });

  it('forwards icon-count to start icon in le-button', async () => {
    const page = await newE2EPage();
    await page.evaluateOnNewDocument(() => {
      (window as any).LE_KIT_CONFIG = {
        icons: {
          file: { viewBox: '0 0 16 16', children: [] },
        },
      };
    });
    await page.setContent('<le-button icon-start="file" icon-count="4">Notifications</le-button>');

    const icon = await page.find('le-button >>> le-icon');
    expect(icon).not.toBeNull();
    expect(await icon.getAttribute('count')).toBe('4');
  });

  it('forwards icon-only-count to icon-only in le-button', async () => {
    const page = await newE2EPage();
    await page.evaluateOnNewDocument(() => {
      (window as any).LE_KIT_CONFIG = {
        icons: {
          folder: { viewBox: '0 0 16 16', children: [] },
        },
      };
    });
    await page.setContent('<le-button icon-only="folder" icon-only-count="12" label="Inbox"></le-button>');

    const icon = await page.find('le-button >>> le-icon');
    expect(icon).not.toBeNull();
    expect(await icon.getAttribute('count')).toBe('12');
  });

  it('supports slot-specific icon-start-count and icon-end-count in le-button', async () => {
    const page = await newE2EPage();
    await page.evaluateOnNewDocument(() => {
      (window as any).LE_KIT_CONFIG = {
        icons: {
          file: { viewBox: '0 0 16 16', children: [] },
          'arrow-right': { viewBox: '0 0 16 16', children: [] },
        },
      };
    });
    await page.setContent(
      '<le-button icon-start="file" icon-start-count="3" icon-end="arrow-right">Next</le-button>',
    );

    const startIcon = await page.find('le-button >>> .icon-start le-icon');
    expect(startIcon).not.toBeNull();
    expect(await startIcon.getAttribute('count')).toBe('3');

    const endIcon = await page.find('le-button >>> .icon-end le-icon');
    expect(endIcon).not.toBeNull();
    expect(await endIcon.getAttribute('count')).toBeNull();
  });
});

describe('le-button icon-only layout', () => {
  /** Horizontal offset of the le-icon's center from the button's center, in px. */
  async function iconOffset(html: string) {
    const page = await newE2EPage();
    await page.setContent(html);
    await page.waitForChanges();
    return page.evaluate(() => {
      const host = document.querySelector('le-button')!;
      const button = host.shadowRoot!.querySelector('button')!.getBoundingClientRect();
      const icon = (host.querySelector('le-icon[slot="icon-only"]') ??
        host.shadowRoot!.querySelector('span.icon-only le-icon'))!.getBoundingClientRect();
      return icon.left + icon.width / 2 - (button.left + button.width / 2);
    });
  }

  it('centers a slotted icon', async () => {
    const offset = await iconOffset(
      `<le-button variant="outlined"><le-icon slot="icon-only" name="hamburger"></le-icon>Label</le-button>`,
    );
    expect(Math.abs(offset)).toBeLessThanOrEqual(1);
  });

  it('centers an icon given as a property', async () => {
    const offset = await iconOffset(`<le-button variant="outlined" icon-only="hamburger">Label</le-button>`);
    expect(Math.abs(offset)).toBeLessThanOrEqual(1);
  });
});

describe('le-button selected colors', () => {
  for (const variant of ['outlined', 'clear']) {
    it(`gives icons the label color when a ${variant} button is selected`, async () => {
      const page = await newE2EPage();
      await page.setContent(
        `<le-button variant="${variant}" selected><le-icon slot="icon-start" name="hamburger"></le-icon>Label</le-button>`,
      );
      await page.waitForChanges();

      const colors = await page.evaluate(() => {
        const host = document.querySelector('le-button')!;
        const container = host.shadowRoot!.querySelector('button')!;
        const icon = host.querySelector('le-icon')!;
        return { label: getComputedStyle(container).color, icon: getComputedStyle(icon).color };
      });

      expect(colors.icon).toBe(colors.label);
    });
  }
});

describe('le-button selected hover', () => {
  for (const variant of ['outlined', 'clear']) {
    it(`keeps a contrasting background when a selected ${variant} button is hovered`, async () => {
      const page = await newE2EPage();
      await page.setContent(`<le-button variant="${variant}" selected>Label</le-button>`);
      await page.waitForChanges();

      const read = () =>
        page.evaluate(() => getComputedStyle(document.querySelector('le-button')!.shadowRoot!.querySelector('button')!).backgroundColor);
      const before = await read();
      const container = await page.find('le-button >>> button');
      await container.hover();
      await page.evaluate(() => new Promise(r => setTimeout(r, 400))); // background transition
      const hovered = await read();

      // Hover may darken the selected background, but must not drop to the
      // light hover color of an unselected button (white label on light gray).
      const lightness = (rgb: string) => {
        const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
        return (Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255;
      };
      expect(lightness(hovered)).toBeLessThanOrEqual(lightness(before) + 0.05);
    });
  }
});

describe('le-button icon sizing', () => {
  for (const size of ['small', 'medium', 'large']) {
    it(`keeps the ${size} button height with icons and emoji`, async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <le-button size="${size}" id="text">Label</le-button>
        <le-button size="${size}" id="icon" icon-start="hamburger">Label</le-button>
        <le-button size="${size}" id="emoji" icon-start="&#x1F3E0;">Label</le-button>
      `);
      await page.waitForChanges();

      const heights = await page.evaluate(() =>
        ['text', 'icon', 'emoji'].map(id =>
          Math.round(document.getElementById(id)!.shadowRoot!.querySelector('button')!.getBoundingClientRect().height),
        ),
      );

      expect(heights[1]).toBe(heights[0]);
      expect(heights[2]).toBe(heights[0]);
    });
  }

  it('centers the emoji box in an icon-only button (glyph ink is checked visually)', async () => {
    const page = await newE2EPage();
    await page.setContent(`<le-button variant="outlined" icon-only="&#x1F3E0;">Home</le-button>`);
    await page.waitForChanges();

    const offset = await page.evaluate(() => {
      const host = document.querySelector('le-button')!;
      const button = host.shadowRoot!.querySelector('button')!.getBoundingClientRect();
      const span = host.shadowRoot!.querySelector('span.icon-only')!;
      const range = document.createRange();
      range.selectNodeContents(span);
      const glyph = range.getBoundingClientRect();
      return {
        x: glyph.left + glyph.width / 2 - (button.left + button.width / 2),
        y: glyph.top + glyph.height / 2 - (button.top + button.height / 2),
        glyphH: glyph.height,
      };
    });

    expect(Math.abs(offset.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(offset.y)).toBeLessThanOrEqual(1);
  });

  it('draws a named icon 1.5× its base size', async () => {
    const page = await newE2EPage();
    await page.setContent(`<le-button icon-start="hamburger">Label</le-button>`);
    await page.waitForChanges();

    const w = await page.evaluate(
      () => document.querySelector('le-button')!.shadowRoot!.querySelector('.icon-start le-icon')!.getBoundingClientRect().width,
    );
    expect(Math.round(w)).toBe(24);
  });
});

describe('le-button spacing', () => {
  /** Computed paddings of the inner button and the gap between label parts. */
  async function spacing(html: string) {
    const page = await newE2EPage();
    await page.setContent(html);
    await page.waitForChanges();
    return page.evaluate(() => {
      const root = document.querySelector('le-button')!.shadowRoot!;
      const container = getComputedStyle(root.querySelector('button')!);
      const label = root.querySelector('.le-button-label');
      return {
        left: container.paddingLeft,
        right: container.paddingRight,
        gap: label ? getComputedStyle(label).columnGap : null,
      };
    });
  }

  it('uses the text padding on both sides of a text-only button', async () => {
    const s = await spacing(`<le-button>Label</le-button>`);
    expect([s.left, s.right]).toEqual(['12px', '12px']);
  });

  it('uses the smaller icon padding on the icon side', async () => {
    const end = await spacing(`<le-button icon-end="hamburger">Label</le-button>`);
    expect([end.left, end.right, end.gap]).toEqual(['12px', '8px', '4px']);

    const start = await spacing(`<le-button icon-start="hamburger">Label</le-button>`);
    expect([start.left, start.right, start.gap]).toEqual(['8px', '12px', '4px']);
  });

  it('takes all three spacings from CSS variables', async () => {
    const s = await spacing(
      `<le-button icon-end="hamburger" style="--le-button-padding-text: 20px; --le-button-padding-icon: 6px; --le-button-icon-gap: 10px">Label</le-button>`,
    );
    expect([s.left, s.right, s.gap]).toEqual(['20px', '6px', '10px']);
  });

  it('derives the icon padding from the text padding by default', async () => {
    const s = await spacing(`<le-button icon-end="hamburger" style="--le-button-padding-text: 20px">Label</le-button>`);
    expect([s.left, s.right]).toEqual(['20px', '16px']);
  });

  it('lets --le-button-padding override the whole box', async () => {
    const s = await spacing(`<le-button icon-end="hamburger" style="--le-button-padding: 1px 2px 3px 4px">Label</le-button>`);
    expect([s.left, s.right]).toEqual(['4px', '2px']);
  });
});

describe('le-button padding on insert', () => {
  it('does not animate the icon-side padding of a nested button (le-side-panel-toggle)', async () => {
    const page = await newE2EPage();
    await page.setContent(`<div id="box"></div>`);
    await page.waitForChanges();

    const samples = await page.evaluate(async () => {
      document.getElementById('box')!.innerHTML =
        '<le-side-panel-toggle variant="outlined"><le-icon slot="icon-start" name="hamburger"></le-icon>Toggle</le-side-panel-toggle>';
      const out: string[] = [];
      for (let i = 0; i < 25; i++) {
        await new Promise(r => setTimeout(r, 16));
        const button = document
          .querySelector('le-side-panel-toggle')!
          .shadowRoot?.querySelector('le-button')
          ?.shadowRoot?.querySelector('button');
        if (button) out.push(getComputedStyle(button).paddingLeft);
      }
      return out;
    });

    // Once the icon is detected the padding jumps straight to its final value;
    // there must be no in-between values of a running transition.
    const final = samples[samples.length - 1];
    const inBetween = samples.filter(v => v !== final && v !== '12px');
    expect(final).toBe('8px');
    expect(inBetween).toEqual([]);
  });
});

describe('le-button padding transition', () => {
  it('animates padding only for collapsible buttons', async () => {
    const page = await newE2EPage();
    await page.setContent(`<le-button id="a">A</le-button><le-button id="b" collapsible icon-start="hamburger">B</le-button>`);
    await page.waitForChanges();
    const props = await page.evaluate(() =>
      ['a', 'b'].map(id =>
        getComputedStyle(document.getElementById(id)!.shadowRoot!.querySelector('button')!).transitionProperty,
      ),
    );
    expect(props[0]).not.toContain('padding');
    expect(props[1]).toContain('padding');
  });
});

describe('le-button views', () => {
  const html = `
    <div style="width: 600px">
      <le-button view="idle" style="--le-motion-view-duration: 0ms">
        <le-icon slot="icon-start" name="copy" view="idle">A</le-icon>
        <le-icon slot="icon-start" name="check" view="done">B</le-icon>
        <span view="idle">Copy</span>
        <span view="done">Copied to clipboard</span>
      </le-button>
    </div>`;

  const state = (page: import('@stencil/core/testing').E2EPage) =>
    page.evaluate(() => {
      const button = document.querySelector('le-button')!;
      const shown = (el: Element) => getComputedStyle(el).visibility !== 'hidden';
      return {
        width: Math.round(button.getBoundingClientRect().width),
        shown: Array.from(button.querySelectorAll('[view]'))
          .filter(shown)
          .map(el => el.textContent),
      };
    });

  it('shows only the children of the current view', async () => {
    const page = await newE2EPage();
    await page.setContent(html);
    expect((await state(page)).shown).toEqual(['A', 'Copy']);

    await page.$eval('le-button', (el: any) => (el.view = 'done'));
    await page.waitForChanges();
    expect((await state(page)).shown).toEqual(['B', 'Copied to clipboard']);
  });

  it('keeps the size of the largest view when switching', async () => {
    const page = await newE2EPage();
    await page.setContent(html);
    const before = (await state(page)).width;

    await page.$eval('le-button', (el: any) => (el.view = 'done'));
    await page.waitForChanges();
    const after = (await state(page)).width;

    // As wide as "Copied to clipboard" from the start, so nothing moves.
    expect(after).toBe(before);
    // The views share one place: their centers match.
    const centers = await page.$$eval('le-button span:not([slot])', els =>
      els.map(el => {
        const r = el.getBoundingClientRect();
        return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
      }),
    );
    expect(centers[0]).toEqual(centers[1]);
    const single = await page.evaluate(() => {
      const b = document.createElement('le-button');
      b.textContent = 'Copied to clipboard';
      document.querySelector('div')!.append(b);
      return new Promise<number>(r => requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(b.getBoundingClientRect().width)))));
    });
    expect(before).toBeGreaterThanOrEqual(single);
  });

  it('wraps every view the same way when space is short', async () => {
    const page = await newE2EPage();
    await page.setContent(html.replace('width: 600px', 'width: 90px'));
    const before = await page.$eval('le-button', el => Math.round(el.getBoundingClientRect().height));

    await page.$eval('le-button', (el: any) => (el.view = 'done'));
    await page.waitForChanges();
    const after = await page.$eval('le-button', el => Math.round(el.getBoundingClientRect().height));

    expect(after).toBe(before);
    // The longest label wraps, so the button grows instead of overflowing.
    const label = await page.$eval('le-button span:not([slot])[view="done"]', el => Math.round(el.getBoundingClientRect().height));
    expect(before).toBeGreaterThanOrEqual(label);
  });

  it('stacks views that are only in the label', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <le-button view="closed"><span view="closed">Show all 12 lines</span><span view="open">Show less</span></le-button>
      <le-button>Show all 12 lines</le-button>`);
    const [views, single] = await page.$$eval('le-button', els => els.map(el => Math.round(el.getBoundingClientRect().width)));
    // As wide as the longest view, not both labels side by side.
    expect(views).toBe(single);
  });

  it('is as tall as a button without views', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <le-button>Label</le-button>
      <le-button view="a"><span view="a">Label</span></le-button>
      <le-button view="a"><le-icon slot="icon-start" name="copy" view="a"></le-icon>Label</le-button>
      <le-button size="large">Label</le-button>
      <le-button size="large" view="a"><span view="a">Label</span></le-button>`);
    const heights = await page.$$eval('le-button', els => els.map(el => el.getBoundingClientRect().height));
    expect(heights[1]).toBe(heights[0]);
    expect(heights[2]).toBe(heights[0]);
    expect(heights[4]).toBe(heights[3]);
  });

  it('leaves buttons without views alone', async () => {
    const page = await newE2EPage();
    await page.setContent('<le-button><span>Plain</span></le-button>');
    const off = await page.$eval('le-button span', el => el.hasAttribute('data-view-off'));
    expect(off).toBe(false);
  });
});

describe('le-button view-size="current"', () => {
  const html = (duration: string) => `
    <le-button view="closed" view-size="current" style="--le-motion-view-duration: ${duration}">
      <span view="closed">Show all 12 lines</span>
      <span view="open">Show less</span>
    </le-button>
    <le-button>Show all 12 lines</le-button>
    <le-button>Show less</le-button>`;

  const widths = (page: import('@stencil/core/testing').E2EPage) =>
    page.$$eval('le-button', els => els.map(el => Math.round(el.getBoundingClientRect().width)));

  it('is as wide as the current view', async () => {
    const page = await newE2EPage();
    await page.setContent(html('0ms'));
    const [before, long, short] = await widths(page);
    expect(before).toBe(long);

    await page.$eval('le-button', (el: any) => (el.view = 'open'));
    await page.waitForChanges();
    const [after] = await widths(page);
    expect(after).toBe(short);
  });

  it('animates the width without re-wrapping the text', async () => {
    const page = await newE2EPage();
    await page.setContent(html('400ms'));
    const [, long, short] = await widths(page);
    const lineHeight = await page.$eval('le-button span[view="closed"]', el => el.getBoundingClientRect().height);

    await page.$eval('le-button', (el: any) => (el.view = 'open'));
    await new Promise(resolve => setTimeout(resolve, 200));
    const [midway] = await widths(page);
    const leavingHeight = await page.$eval('le-button span[view="closed"]', el => el.getBoundingClientRect().height);

    expect(midway).toBeLessThan(long);
    expect(midway).toBeGreaterThan(short);
    // The leaving label keeps its line instead of wrapping in the narrowing button.
    expect(leavingHeight).toBe(lineHeight);

    await new Promise(resolve => setTimeout(resolve, 400));
    const [end] = await widths(page);
    expect(end).toBe(short);
  });
});

describe('le-button --le-button-bg', () => {
  const bg = (page: import('@stencil/core/testing').E2EPage, selector: string) =>
    page.$eval(selector, el => getComputedStyle(el.shadowRoot!.querySelector('.le-button-container')!).backgroundColor);

  it('sets the fill of solid buttons and of selected outlined ones, not unselected outlined ones', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <le-button id="solid" variant="solid" style="--le-button-bg: rgb(10, 20, 30)">A</le-button>
      <le-button id="outlined" variant="outlined" style="--le-button-bg: rgb(10, 20, 30)">B</le-button>
      <le-button id="selected" variant="outlined" selected style="--le-button-bg: rgb(10, 20, 30)">C</le-button>
      <le-button id="plain" variant="solid">D</le-button>`);

    expect(await bg(page, '#solid')).toBe('rgb(10, 20, 30)');
    expect(await bg(page, '#outlined')).toBe('rgba(0, 0, 0, 0)');
    expect(await bg(page, '#selected')).toBe('rgb(10, 20, 30)');
    expect(await bg(page, '#plain')).not.toBe('rgb(10, 20, 30)');
  });
});

describe('le-button forms and accessibility', () => {
  const press = (page: import('@stencil/core/testing').E2EPage, selector: string) =>
    page.$eval(selector, el => (el.shadowRoot!.querySelector('button') as HTMLButtonElement).click());

  it('submits and resets the form it is in', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form onsubmit="event.preventDefault(); window.submitted = (window.submitted || 0) + 1">
        <input name="name" value="Ada" />
        <le-button id="reset" type="reset">Reset</le-button>
        <le-button id="send" type="submit">Send</le-button>
        <le-button id="plain">Plain</le-button>
      </form>`);

    await press(page, '#plain');
    expect(await page.evaluate(() => (window as any).submitted ?? 0)).toBe(0);

    await press(page, '#send');
    expect(await page.evaluate(() => (window as any).submitted)).toBe(1);

    await page.$eval('input', (el: HTMLInputElement) => (el.value = 'Grace'));
    await press(page, '#reset');
    expect(await page.$eval('input', (el: HTMLInputElement) => el.value)).toBe('Ada');
  });

  it('does not submit when disabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form onsubmit="event.preventDefault(); window.submitted = 1">
        <le-button type="submit" disabled>Send</le-button>
      </form>`);
    await page.$eval('le-button', el => el.shadowRoot!.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(await page.evaluate(() => (window as any).submitted ?? 0)).toBe(0);
  });

  it('names an icon-only button with its label', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <le-button id="icon" icon-only="copy" label="Copy"></le-button>
      <le-button id="text">Save</le-button>`);
    const name = (sel: string) => page.$eval(sel, el => el.shadowRoot!.querySelector('button')!.getAttribute('aria-label'));
    expect(await name('#icon')).toBe('Copy');
    // A button with visible text is named by its text, not overridden.
    expect(await name('#text')).toBeNull();
  });

  it('reports selected as pressed', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <le-button id="on" selected>Bold</le-button>
      <le-button id="toggle" aria-pressed="false">Italic</le-button>
      <le-button id="plain">Save</le-button>`);
    const pressed = (sel: string) => page.$eval(sel, el => el.shadowRoot!.querySelector('button')!.getAttribute('aria-pressed'));
    expect(await pressed('#on')).toBe('true');
    // A toggle that is off says so; a plain button is not a toggle at all.
    expect(await pressed('#toggle')).toBe('false');
    expect(await pressed('#plain')).toBeNull();

    await page.$eval('#toggle', (el: any) => (el.selected = true));
    await page.waitForChanges();
    expect(await pressed('#toggle')).toBe('true');
  });
});
