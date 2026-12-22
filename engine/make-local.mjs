// engine/local is not in git and not in the setup file. This makes empty versions of the files the engine imports from it.
// It never touches a file that is already there.
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const dir = path.join(import.meta.dirname, 'local');
mkdirSync(dir, {recursive: true});
const type = "import type {Theme} from '../src/theme';\n\n";
export const empty = {
  'themes.ts': `${type}export const localThemes: Record<string, Theme> = {};\nexport const localAbout: Record<string, string> = {};\n`,
  'themes-auto-editor.ts': `${type}export const autoEditorThemes: Record<string, Theme> = {};\nexport const autoEditorPresets: Record<string, {file: string; width?: number; height?: number; footage?: string; description: string}> = {};\n`,
  // New animations he made in the app, written by studio/made.py. Each one is a file of its own beside this one.
  'made/index.ts': "import type React from 'react';\n\nexport type MadeProps = {dur: number; tall: boolean; colors: Record<string, string>; font: string; titleFont: string; Person?: React.FC<any>};\nexport const made: Record<string, React.FC<MadeProps>> = {};\n",
};
for (const [name, text] of Object.entries(empty)) if (!existsSync(path.join(dir, name))) mkdirSync(path.dirname(path.join(dir, name)), {recursive: true}), writeFileSync(path.join(dir, name), text);
