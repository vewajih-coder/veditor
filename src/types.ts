// The name of every graphic a storyboard can hold: the general ones and those only some styles have.
import kitsFile from '../shared/kits.json';
import scenesFile from '../shared/scenes.json';

const own: {id: string; label: string}[] = Object.values(kitsFile.kits).flatMap((k) => k.own as {id: string; label: string}[]);
export const TYPES = new Map([...scenesFile.types, ...own].map((t) => [t.id, t.label]));
