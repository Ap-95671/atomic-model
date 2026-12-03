import { expect, test, type Page } from '@playwright/test';

const navigateToLiveAtom = async (page: Page, z=1) => {
  const route = new URLSearchParams({lab:'atomic',experience:'live',session:'atomic',params:JSON.stringify({z:String(z),scope:'ground'})});
  await page.goto('/#'+route);
};

const open = async (page: Page, z=1) => {
  await navigateToLiveAtom(page, z);
  await expect(page.locator('#live-status')).toContainText('probability samples ready');
};

const openWorkspace = async (page: Page) => {
  await navigateToLiveAtom(page);
  await expect(page.locator('#atomic-workspace')).toHaveClass(/\blive-experience\b/);
  await expect(page.locator('#loading')).toBeHidden();
};

test('Live Atom shares the homepage canvas and keeps the element when switching experiences',async({page})=>{
  await page.goto('/#lab=home');
  await expect(page.getByRole('heading',{name:'Explore the quantum world.'})).toBeVisible();
  await expect(page.locator('#live-status')).toContainText('35,000 probability samples ready');
  await expect(page.locator('#home-live-element')).toHaveValue('6');
  await expect(page.getByRole('link',{name:'Scientific Documentation',exact:true})).toHaveAttribute('href',/SCIENTIFIC_METHODS\.md$/);
  await expect(page.getByRole('navigation',{name:'Project resources'}).getByRole('link',{name:'Roadmap'})).toHaveAttribute('href',/\/Ap-95671\/projects\/4$/);
  const canvas=await page.locator('#viewport canvas').elementHandle();
  await page.locator('#home-live-element').selectOption('10');
  await expect(page.locator('#viewport-element')).toHaveText('Neon');
  await page.locator('#home-live-element').selectOption('6');
  await expect(page.locator('#viewport-element')).toHaveText('Carbon');
  await page.getByRole('link',{name:'Launch Live Atom',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-page','atomic');
  await expect(page.locator('#live-status')).toContainText('100,000 probability samples ready');
  await expect(page.locator('#live-config [data-live-count]')).toHaveText('6 displayed / 6 configured e⁻');
  expect(await page.locator('#viewport canvas').evaluate((current,prior)=>current===prior,canvas)).toBe(true);
  await page.getByRole('button',{name:'Individual orbitals',exact:true}).click();
  await expect(page.locator('#orbital-title')).toHaveText('1s');
  await expect(page.locator('#element-name')).toHaveText('Carbon');
  await page.getByRole('button',{name:'Live Atom',exact:true}).first().click();
  await expect(page.locator('#live-status')).toContainText('probability samples ready');
  await expect(page.locator('#viewport-element')).toHaveText('Carbon');
  await page.goto('/#lab=home');
  await page.getByRole('link', { name: 'Open Static Orbitals', exact: true }).click();
  await expect(page.locator('#orbital-title')).toHaveText('1s');
  await expect(page.locator('#atomic-experience')).toHaveAttribute('aria-pressed', 'false');
});

test('configuration isolation, ion counts, integration and export preserve science',async({page})=>{
  await open(page,11);
  await expect(page.locator('#isotope')).toHaveValue('23');
  await expect(page.locator('#neutron-count')).toHaveText('12');
  await page.getByRole('button',{name:'Valence only',exact:true}).click();
  await expect(page.locator('[data-live-count]')).toContainText('1 displayed / 11 configured');
  await page.locator('#live-analysis > summary').click();
  await expect(page.locator('[data-live-analysis-content]')).toContainText('displayed integral 1.000000');
  await page.getByRole('button',{name:'Core only',exact:true}).click();
  await expect(page.locator('[data-live-count]')).toContainText('10 displayed / 11 configured');
  await expect(page.locator('[data-live-analysis-content]')).toContainText('displayed integral 10.000000');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export scientific JSON'}).click();
  expect((await download).suggestedFilename()).toBe('live-atom.json');
  await page.getByLabel('Ion charge',{exact:true}).fill('1');
  await page.getByLabel('Ion charge',{exact:true}).blur();
  await expect(page.locator('[data-live-count]')).toContainText('10 displayed / 10 configured');
  await page.getByRole('button',{name:'Compare ion',exact:true}).click();
  await expect(page.locator('[data-live-ion-comparison]')).toContainText('Neutral · 11');
});

test('seeded live samples restart and reuse their buffers; fullscreen modes retain the interface',async({page})=>{
  await open(page);
  await page.locator('#live-mode').selectOption('sampling');
  await page.locator('[data-sample-step]').click();
  await expect(page.locator('#live-status')).toContainText('3,000 shown · 3,000 sampled');
  const picture=()=>page.locator('#viewport canvas').evaluate((canvas:HTMLCanvasElement)=>canvas.toDataURL());
  await page.waitForTimeout(150);
  const initial=await picture();
  await page.locator('[data-sample-restart]').click();
  await page.locator('[data-sample-step]').click();
  await expect(page.locator('#live-status')).toContainText('3,000 shown · 3,000 sampled');
  await expect.poll(picture).toBe(initial);
  await page.locator('[data-sample-step]').click();
  await expect(page.locator('#live-status')).toContainText('6,000 shown · 6,000 sampled');
  await page.locator('#fullscreen').click();
  await expect(page.locator('#live-mode')).toBeVisible();
  await page.locator('#presentation').click();
  await expect(page.locator('#live-mode')).toBeHidden();
  await page.keyboard.press('i');
  await expect(page.locator('#live-mode')).toHaveValue('sampling');
  await expect(page.locator('#live-status')).toContainText('6,000 shown');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/presenting/);
});

test('immersive keyboard shortcut restores focus to the originating control', async ({ page }) => {
  await openWorkspace(page);
  const camera = page.getByRole('button', { name: 'Reset camera' });
  const restore = page.getByRole('button', { name: 'Restore controls' });

  await camera.focus();
  await page.keyboard.press('i');
  await expect(restore).toBeFocused();
  await page.keyboard.press('i');
  await expect(camera).toBeFocused();
});

test('restoring immersive controls keeps the fullscreen keyboard context', async ({ page }) => {
  await openWorkspace(page);
  const camera = page.getByRole('button', { name: 'Reset camera' });
  const restore = page.getByRole('button', { name: 'Restore controls' });
  const fullscreen = page.locator('#fullscreen');

  await fullscreen.press('Enter');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await camera.press('i');
  await expect(restore).toBeFocused();
  await page.keyboard.press('i');
  await expect(camera).toBeFocused();
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(fullscreen).toBeFocused();
});

test('a delayed native fullscreen exit does not close a reopened immersive view', async ({ page }) => {
  await page.addInitScript(() => {
    let nativeFullscreen: HTMLElement | null = null;
    let nativeExitPending = false;
    Object.defineProperty(document, 'fullscreenElement', { get: () => nativeFullscreen });
    HTMLElement.prototype.requestFullscreen = function () {
      if (nativeExitPending) return Promise.reject(new Error('Native fullscreen exit in progress'));
      nativeFullscreen = this;
      this.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
      return Promise.resolve();
    };
    document.exitFullscreen = () => new Promise<void>(resolve => {
      nativeExitPending = true;
      const previousFullscreen = nativeFullscreen;
      document.addEventListener('test-native-fullscreen-exit', () => {
        nativeFullscreen = null;
        nativeExitPending = false;
        resolve();
        previousFullscreen?.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
      }, { once: true });
    });
  });

  await openWorkspace(page);
  const camera = page.getByRole('button', { name: 'Reset camera' });
  const restore = page.getByRole('button', { name: 'Restore controls' });
  await camera.press('i');
  await expect(restore).toBeFocused();
  await page.keyboard.press('i');
  await expect(camera).toBeFocused();
  await page.keyboard.press('i');
  await expect(restore).toBeFocused();

  await page.evaluate(() => document.dispatchEvent(new Event('test-native-fullscreen-exit')));
  await expect(restore).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(camera).toBeFocused();
});

test('coherent playback changes expectations and stationary states conserve density',async({page})=>{
  await open(page);
  await page.locator('#live-mode').selectOption('coherent');
  await expect(page.locator('[data-coherent-value]')).toContainText('⟨z⟩ 0.745');
  const slider=page.locator('#live-timeline [data-time]');
  const seek=(fraction:number)=>slider.evaluate((element:HTMLInputElement,fraction)=>{
    element.value=String(Number(element.max)*fraction);
    element.dispatchEvent(new Event('input',{bubbles:true}));
  },fraction);
  await seek(.5);
  await expect(page.locator('[data-coherent-value]')).toContainText('⟨z⟩ -0.745');
  await expect(page.locator('[data-coherent-value]')).toContainText('0.500 / 0.500');
  await page.locator('[data-coherent-basis]').selectOption('ground');
  await expect(page.locator('[data-coherent-value]')).toContainText('P 1.000');
  await page.locator('[data-coherent-color]').selectOption('density');
  const image=()=>page.locator('#viewport canvas').evaluate((canvas:HTMLCanvasElement)=>canvas.toDataURL());
  await page.waitForTimeout(100);
  const initial=await image();
  await seek(.7);
  await expect.poll(image).toBe(initial);
  await expect(page.locator('[data-coherent-value]')).toContainText('0.0000 a₀');
});

test('photon selection rules gate transfer and local fields show the supported response',async({page})=>{
  await open(page);
  await page.locator('#live-mode').selectOption('photon');
  await expect(page.locator('[data-photon-value]')).toContainText('E1 allowed');
  await page.locator('[data-photon-form] [name=q]').selectOption('1');
  await page.getByRole('button',{name:'Calculate pulse'}).click();
  await expect(page.locator('[data-photon-value]')).toContainText('E1 forbidden');
  await page.locator('#live-timeline [data-time]').fill('1');
  await expect(page.locator('[data-photon-value]')).toContainText('P(2p) 0.00%');
  await page.locator('#live-mode').selectOption('fields');
  if(process.env.QAL_STATIC_TEST==='1')await expect(page.locator('#live-status')).toContainText('full local Python application');
  else {
    await expect(page.locator('[data-field-value]')).toContainText('Stark eigenvalues');
    await expect(page.locator('[data-field-value]')).toContainText('stationary mixed density');
    await page.locator('#live-status [name=kind]').selectOption('zeeman');
    await page.getByRole('button',{name:'Calculate field response'}).click();
    await expect(page.locator('[data-field-value]')).toContainText('Zeeman splitting');
  }
});
