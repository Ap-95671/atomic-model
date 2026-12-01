import { test, expect } from '@playwright/test';

test('grid refinement and selected excited state are available in the wave solver',async({page})=>{
  await page.goto('/#lab=dynamics&tool=spatial');
  await page.locator('select[name=boundary]').selectOption('hard-wall');
  await page.locator('select[name=initial]').selectOption('box');
  await page.locator('select[name=spatial_grid]').selectOption('128');
  await page.locator('select[name=refine]').selectOption('grid');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.locator('[data-grid-error]')).toBeVisible();
  await page.getByText('Stationary Dirichlet spectrum and normalized ground state',{exact:true}).click();
  const levels=page.locator('[data-stationary-level]');
  await expect(levels.locator('option')).toHaveCount(6);
  await levels.selectOption('4');
  await expect(page.locator('[data-stationary-info]')).toContainText('residual');
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export stationary states JSON'}).click()]);
  expect(file.suggestedFilename()).toMatch(/\.json$/);
});

test('molecule builder updates positions, undoes an edit and carries XYZ to geometry',async({page})=>{
  await page.goto('/#lab=molecular&tool=builder');
  await expect(page.locator('[data-structure-results]')).toContainText('104.50°');
  await page.locator('[data-atom]').selectOption('1');
  await page.locator('input[name=x]').fill('1.07');
  await page.getByRole('button',{name:'Apply atom coordinates'}).click();
  await expect(page.locator('[data-structure-results]')).toContainText('1.07000');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(page.locator('[data-structure-results]')).toContainText('0.96000');
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  await page.reload();
  await expect(page.locator('[data-structure-results]')).toContainText('1.07000');
  await page.getByText('Save, compare and exchange',{exact:true}).click();
  const [xyz]=await Promise.all([page.waitForEvent('download'),(async()=>{
    await page.locator('[data-format]').selectOption('xyz');
    await page.getByRole('button',{name:'Export structure'}).click();
  })()]);
  expect(xyz.suggestedFilename()).toMatch(/\.xyz$/);
  await page.getByRole('button',{name:'Open in local optimizer'}).click();
  await expect(page.locator('select[name=system]')).toHaveValue('custom');
  await expect(page.locator('[data-xyz-summary]')).toContainText('H (1.070, 0.000, 0.000)');
});

test('evaluated isotope chains and reference ionization charge states are interactive', async({page})=>{
  await page.goto('/#lab=nuclear&tool=decay');
  await page.locator('select[name=parent]').selectOption('Sr-90');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByText('Sr-90 β− → Y-90 β− → Zr-90')).toBeVisible();
  await page.getByRole('button',{name:'Hydrogen hyperfine',exact:true}).click();
  await expect(page.getByText('1420.405751768 MHz')).toBeVisible();
  await page.getByRole('button',{name:'Successive ionization',exact:true}).click();
  await page.locator('select[name=element]').selectOption('24');
  await page.getByRole('button',{name:'Calculate',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Chromium charge states'})).toBeVisible();
  await page.getByRole('button',{name:'Remove one electron'}).click();
  await expect(page.locator('[data-ion-charge]')).toHaveText('+1');
  await page.getByRole('button',{name:'Add one electron'}).click();
  await expect(page.locator('[data-ion-charge]')).toHaveText('0');
});

test('P1 CIF coordinates and reciprocal view survive a refresh',async({page})=>{
  await page.goto('/#lab=materials&tool=crystals');
  await page.locator('[data-cif-input]').setInputFiles({name:'cell.cif',mimeType:'chemical/x-cif',buffer:Buffer.from(
    'data_cell\n_space_group_it_number 1\n_cell_length_a 4\n_cell_length_b 5\n_cell_length_c 6\n'+
    '_cell_angle_alpha 80\n_cell_angle_beta 85\n_cell_angle_gamma 100\n'+
    'loop_\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\nC 0 0 0\nO .1 .2 .3\n')});
  await expect(page.getByRole('heading',{name:'Imported P1 cell supercell'})).toBeVisible();
  await page.getByLabel('Lattice view').selectOption('reciprocal');
  await expect(page.getByRole('img',{name:'Rotatable reciprocal lattice and selected Miller vector'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Imported P1 cell supercell'})).toBeVisible();
  await expect(page.getByText('A CIF cell is available in this tab.')).toBeVisible();
});

test('research notebook captures a simulation and restores a reproducible sweep',async({page})=>{
  await page.goto('/#lab=nuclear&tool=decay');
  await expect(page.getByRole('heading',{name:'Isotope comparison'})).toBeVisible();
  await page.getByRole('button',{name:'Research Workspace',exact:true}).click();
  await page.getByRole('button',{name:'Capture last laboratory'}).click();
  await expect(page.locator('[data-config-id="0"]')).toHaveText(/^[a-f0-9]{64}$/);
  await page.getByLabel('Experiment name').fill('Convergence notebook');
  await page.getByLabel('Objective').fill('Check **curvature** and normalization.');
  await page.getByLabel('Equation / LaTeX').fill('V(x)=\\frac{1}{2}kx^2');
  await page.getByRole('button',{name:'Save notebook cells'}).click();
  await expect(page.locator('[data-notebook-preview] math')).toHaveCount(1);
  await page.getByRole('button',{name:'Run parameter sweep'}).click();
  await expect(page.getByRole('heading',{name:'Saved numerical sweep'})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Experiment name')).toHaveValue('Convergence notebook');
  await expect(page.getByRole('heading',{name:'Saved numerical sweep'})).toBeVisible();
  const [report]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export report HTML'}).click()]);
  expect(report.suggestedFilename()).toBe('qal-report.html');
  await page.getByRole('link',{name:'Open configuration'}).click();
  await expect(page.getByRole('heading',{name:'Isotope comparison'})).toBeVisible();
});
