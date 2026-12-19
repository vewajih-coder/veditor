// Reading the values the planner wrote.
import {decimalsOf} from '../lib/anim';

export const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
export const places = (v: unknown) => Math.min(3, decimalsOf(String(v ?? '').replace(/[,\s]/g, '')));
/** A number next to its unit: "40%", "$40", "40 kg". */
export const withUnit = (text: string, unit = '') => (!unit ? text : /^[$£€₹]/.test(unit) ? unit + text : /^(%|°|x$)/i.test(unit) ? text + unit : `${text} ${unit}`);
/** Titles have no full stop. */
export const noStop = (s: string) => s.trim().replace(/(?<!\.)[.۔]$/, '');
