// Runs after npm install: the files the engine needs from engine/local, and the git hooks.
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import '../engine/make-local.mjs';

// Turns on .githooks, so every commit refreshes the README.
if (existsSync(path.join(import.meta.dirname, '..', '.git'))) spawnSync('git', ['config', 'core.hooksPath', '.githooks'], {cwd: path.join(import.meta.dirname, '..')});
