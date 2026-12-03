import { numberField } from './session';

export interface Transition {
  wavelength_nm: number; frequency_hz: number; delta_ev: number; kind: string;
  allowed: boolean; dipole_squared_a0: number; model: string; selection_note: string; assumptions: string;
}

export const stateFields = (prefix: string, title: string, n: number, l: number) => `<fieldset><legend>${title}</legend><div class="lab-field-grid">${numberField(prefix+'n','Principal n',n,1,8)}${numberField(prefix+'l','Angular l',l,0,3)}${numberField(prefix+'m','Magnetic mₗ',0,-3,3)}<label>Spin mₛ<select name="${prefix}spin"><option value="0.5">+½</option><option value="-0.5">−½</option></select></label></div></fieldset>`;

export const polarizationField = (showAll: boolean) => `<label>Dipole operator component<select name="polarization">${showAll ? '<option value="all">All q components</option>' : ''}<option value="pi">π · q = 0</option><option value="sigma+">σ+ · q = +1</option><option value="sigma-">σ− · q = −1</option></select></label>`;
