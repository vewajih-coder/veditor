// Renders one composition and reports progress to the app as "@@{json}" lines.
// node render.mjs '{"composition","props","public","out","scale","concurrency","videoBitrate","span":[a,b],"thumb"}'
import {mkdtempSync, readFileSync, renameSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';

const job = JSON.parse(process.argv[2]);
const here = path.dirname(fileURLToPath(import.meta.url));
const [a, b] = job.span ?? [0, 1];
const say = (p, stage) => console.log('@@' + JSON.stringify({progress: Number((a + (b - a) * p).toFixed(4)), stage}));

const outDir = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-'));
// Write beside the final file and rename at the end, so a cancelled render never leaves a broken video behind.
const partial = job.out.replace(/(\.[^.]+)$/, '.partial$1');
try {
  say(0, 'Preparing the graphics');
  const serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts'), publicDir: job.public, outDir});
  const inputProps = JSON.parse(readFileSync(job.props, 'utf8'));
  const composition = await selectComposition({serveUrl, id: job.composition, inputProps});
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: 'h264',
    imageFormat: 'jpeg',
    outputLocation: partial,
    overwrite: true,
    scale: job.scale ?? 1,
    concurrency: job.concurrency ?? null,
    ...(job.videoBitrate ? {videoBitrate: job.videoBitrate} : {}),
    onProgress: ({progress, renderedFrames}) => {
      const pct = Math.floor(progress * 100);
      if (pct === last) return;
      last = pct;
      say(0.12 + progress * 0.85, `Rendering frame ${renderedFrames} of ${composition.durationInFrames}`);
    },
  });
  renameSync(partial, job.out);
  if (job.thumb) {
    await renderStill({serveUrl, composition, inputProps, output: job.thumb, frame: Math.floor(Math.min(composition.fps * 2.5, composition.durationInFrames * 0.4)), imageFormat: 'jpeg', scale: 0.5, overwrite: true});
  }
  say(1, 'Done');
} finally {
  rmSync(outDir, {recursive: true, force: true});
  rmSync(partial, {force: true});
}
