// The animation styles and the parts they are made of, as JSON, for the Python side.
import {PARTS, styles} from './src/styles.ts';

const parts = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, {label: p.label, options: p.options}]));
process.stdout.write(JSON.stringify({parts, styles: Object.fromEntries(Object.values(styles).map((s) => [s.id, {name: s.name, about: s.about, tags: s.tags, parts: s.parts}]))}));
