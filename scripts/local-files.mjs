// engine/local is not in git. In a fresh copy this makes empty versions of the files the engine imports from it.
// It never touches a file that is already there.
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';

const dir = path.join(import.meta.dirname, '..', 'engine', 'local');
mkdirSync(dir, {recursive: true});
const type = "import type {Theme} from '../src/theme';\n\n";
const files = {
  'themes.ts': `${type}export const localThemes: Record<string, Theme> = {};\nexport const localAbout: Record<string, string> = {};\n`,
  'themes-auto-editor.ts': `${type}export const autoEditorThemes: Record<string, Theme> = {};\nexport const autoEditorPresets: Record<string, {file: string; width?: number; height?: number; footage?: string; description: string}> = {};\n`,
};
for (const [name, text] of Object.entries(files)) if (!existsSync(path.join(dir, name))) writeFileSync(path.join(dir, name), text);

// Turns on .githooks, so every commit refreshes the README.
if (existsSync(path.join(import.meta.dirname, '..', '.git'))) spawnSync('git', ['config', 'core.hooksPath', '.githooks'], {cwd: path.join(import.meta.dirname, '..')});
