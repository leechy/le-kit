import { describe, it } from '@jest/globals';
import { newE2EPage } from '@stencil/core/testing';

const toolbar = `
  <le-toolbar>
    <le-button variant="solid" collapsible><le-icon slot="icon-start" name="save"></le-icon>Save</le-button>
    <le-button variant="outlined" collapsible><le-icon slot="icon-start" name="undo"></le-icon>Undo</le-button>
    <le-button variant="outlined" collapsible><le-icon slot="icon-start" name="redo"></le-icon>Redo</le-button>
    <le-button variant="clear" collapsible><le-icon slot="icon-start" name="copy"></le-icon>Copy</le-button>
  </le-toolbar>`;

const states = (page: import('@stencil/core/testing').E2EPage) =>
  page.$$eval('le-toolbar > le-button', els => els.map(b => b.getAttribute('collapse') ?? 'full'));

const settle = () => new Promise(resolve => setTimeout(resolve, 1000));

describe('le-toolbar e2e', () => {
  it('collapses buttons to icons when narrow', async () => {
    const page = await newE2EPage();
    await page.setContent(`<div id="stage" style="width: 600px">${toolbar}</div>`);
    await settle();
    expect(await states(page)).toEqual(['full', 'full', 'full', 'full']);

    await page.$eval('#stage', (el) => ((el as HTMLElement).style.width = '200px'));
    await settle();
    expect(await states(page)).toEqual(['icon', 'icon', 'icon', 'icon']);
  });

  it('measures itself when first shown, if it loaded hidden', async () => {
    const page = await newE2EPage();
    // E.g. on a tab that is not selected yet.
    await page.setContent(`<div id="stage" style="display: none; width: 200px">${toolbar}</div>`);
    await settle();

    await page.$eval('#stage', (el) => ((el as HTMLElement).style.display = 'block'));
    await settle();
    expect(await states(page)).toEqual(['icon', 'icon', 'icon', 'icon']);

    await page.$eval('#stage', (el) => ((el as HTMLElement).style.width = '600px'));
    await settle();
    expect(await states(page)).toEqual(['full', 'full', 'full', 'full']);
  });
});
