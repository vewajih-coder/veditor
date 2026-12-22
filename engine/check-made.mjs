// Checks the code of an animation the AI wrote, before it is saved or drawn. A real parser reads it, not a text search:
// esbuild turns the TypeScript and JSX into plain JavaScript (JSX becomes React.createElement calls), acorn reads that, and
// every node is checked. It may import only react and remotion, and may not name anything that reaches the network, the page,
// the PC or a way around these rules.
// node check-made.mjs <file.tsx>   prints nothing when it is safe, else why not, and exits 1.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Both come with the Remotion bundler, which the engine needs anyway.
const need = createRequire(createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), 'package.json')).resolve('@remotion/bundler'));
const esbuild = need('esbuild');
const acorn = need('acorn');

// './studio3d' is the app's own 3D kit (src/story/made3d.tsx): shapes, materials, lights, no loaders.
const ALLOWED = new Set(['react', 'remotion', './studio3d']);
const BANNED = new Set([
  'window', 'globalThis', 'self', 'top', 'parent', 'frames', 'document', 'navigator', 'location', 'history', 'opener',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker', 'ServiceWorker', 'importScripts', 'BroadcastChannel', 'MessageChannel', 'postMessage',
  'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore', 'crypto',
  'eval', 'Function', 'AsyncFunction', 'GeneratorFunction', 'Reflect', 'Proxy', 'WebAssembly', 'Symbol',
  'require', 'module', 'exports', 'process', 'global', '__webpack_require__', '__non_webpack_require__',
  'setTimeout', 'setInterval', 'requestAnimationFrame', 'queueMicrotask', 'Image', 'Audio', 'open', 'alert',
  'constructor', '__proto__', 'prototype', '__defineGetter__', '__lookupGetter__', 'defineProperty',
  'dangerouslySetInnerHTML', 'innerHTML', 'outerHTML', 'srcdoc', 'staticFile', 'delayRender', 'continueRender',
  // ways to build a name at run time, so a computed lookup can not be made to reach one of the names above
  'RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'WebTransport', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'navigator', 'Image', 'FontFace', 'Worker', 'SharedWorker', 'BroadcastChannel', 'import',
  'String', 'atob', 'btoa', 'unescape', 'escape', 'decodeURI', 'decodeURIComponent', 'encodeURIComponent', 'JSON', 'Object', 'createElement', 'cloneElement', 'createFactory', 'jsx', 'jsxs',
]);
// Elements that load or run something from elsewhere.
const TAGS = new Set(['script', 'iframe', 'object', 'embed', 'img', 'image', 'video', 'audio', 'source', 'track', 'link', 'style', 'use', 'foreignObject', 'a', 'form', 'meta', 'base', 'Img', 'Video', 'OffthreadVideo', 'Audio', 'IFrame']);
const PROP = /^(on[A-Z]|href|xlinkHref|src|srcSet|action|formAction|ref)$/;
// Names that are fine as a key or after a dot (style.top), except these.
// React's ways to make an element: only the React.createElement calls that JSX becomes are allowed.
const CREATORS = new Set(['createElement', 'cloneElement', 'createFactory', 'jsx', 'jsxs', 'jsxDEV']);
const KEYS = new Set(['join', 'concat', 'fromCharCode', 'fromCodePoint', 'raw', 'toString', 'valueOf', 'call', 'apply', 'bind', 'constructor', '__proto__', 'prototype', '__defineGetter__', '__lookupGetter__', 'defineProperty', 'dangerouslySetInnerHTML', 'innerHTML', 'outerHTML', 'srcdoc', 'cookie', 'contentWindow', 'contentDocument', 'ownerDocument', 'defaultView', 'getRootNode']);

export function check(text) {
  let js;
  try {
    js = esbuild.transformSync(text, {loader: 'tsx', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', format: 'esm', target: 'es2020', charset: 'utf8'}).code;
  } catch (e) {
    return `It is not valid TypeScript: ${String(e.message).split('\n')[0]}`;
  }
  let tree;
  try {
    tree = acorn.parse(js, {ecmaVersion: 'latest', sourceType: 'module'});
  } catch (e) {
    return `It could not be read: ${e.message}`;
  }
  let why = '';
  let exported = false;
  const refuse = (w) => { why ||= w; };
  const walk = (n, up, asName = false) => {
    if (why || !n || typeof n.type !== 'string') return;
    if (asName && n.type === 'Identifier') {
      if (CREATORS.has(n.name) && !(n.name === 'createElement' && up?.type === 'MemberExpression' && up.object.type === 'Identifier' && up.object.name === 'React' && up.creating)) refuse(`It uses ${n.name} outside JSX.`);
      if (KEYS.has(n.name)) refuse(`It uses ${n.name}, which an animation may not use.`);
      return;
    }
    switch (n.type) {
      case 'ImportDeclaration': if (!ALLOWED.has(n.source.value)) refuse(`It imports ${n.source.value}, and only react, remotion and ./studio3d are allowed.`); break;
      case 'ImportExpression': refuse('It imports at run time.'); break;
      case 'ExportAllDeclaration': refuse('It exports from another file.'); break;
      case 'ExportNamedDeclaration':
        if (n.source) refuse('It exports from another file.');
        if (n.declaration?.declarations?.some((d) => d.id.name === 'Animation') || n.declaration?.id?.name === 'Animation' || n.specifiers?.some((s) => s.exported.name === 'Animation')) exported = true;
        break;
      case 'MetaProperty': refuse('It uses import.meta or new.target.'); break;
      case 'WithStatement': refuse('It uses with.'); break;
      case 'TaggedTemplateExpression': refuse('It uses a tagged template.'); break;
      case 'Identifier': if (BANNED.has(n.name)) refuse(`It uses ${n.name}, which an animation may not use.`); break;
      case 'Literal':
        if (typeof n.value === 'string' && (BANNED.has(n.value) || KEYS.has(n.value) || /(https?:|\/\/|data:|blob:|javascript:|file:|@import|image-set\(|url\((?!\s*#))/i.test(n.value))) refuse(`It holds "${n.value.slice(0, 40)}", which an animation may not use.`);
        break;
      case 'TemplateElement': if (/(https?:|\/\/|data:|blob:|javascript:|file:|@import|image-set\(|url\((?!\s*#))/i.test(n.value.cooked ?? '')) refuse('It builds an address, which an animation may not use.'); break;
      case 'MemberExpression':
        // Arrays may be read by an index; any other computed name could reach anything.
        if (n.computed && !['Literal', 'Identifier', 'BinaryExpression', 'UpdateExpression', 'ConditionalExpression'].includes(n.property.type)) refuse('It looks up a property by a computed name.');
        if (n.computed && n.property.type === 'Literal' && typeof n.property.value === 'string' && BANNED.has(n.property.value)) refuse(`It uses ${n.property.value}.`);
        break;
      case 'ImportSpecifier': if (CREATORS.has(n.imported.name ?? n.imported.value)) refuse('It imports a way to make elements outside JSX.'); break;
      case 'CallExpression': {
        const c = n.callee;
        if (c.type === 'MemberExpression') c.creating = true;
        const isCreate = c.type === 'MemberExpression' && c.object.name === 'React' && (c.property.name === 'createElement');
        if (isCreate) {
          const [tag, props] = n.arguments;
          if (tag?.type === 'Literal' && TAGS.has(tag.value)) refuse(`It uses <${tag.value}>, which can load or run something from elsewhere.`);
          if (tag?.type === 'Identifier' && TAGS.has(tag.name)) refuse(`It uses <${tag.name}>, which can load something from elsewhere.`);
          if (props && props.type !== 'ObjectExpression' && !(props.type === 'Literal' && props.value === null)) refuse('It passes unknown props to an element.');
        }
        break;
      }
      case 'Property':
        if (up?.type === 'ObjectExpression') {
          const k = n.key.type === 'Identifier' ? n.key.name : n.key.value;
          if (n.computed && n.key.type !== 'Literal') refuse('It uses a computed key.');
          if (typeof k === 'string' && (PROP.test(k) || KEYS.has(k))) refuse(`It sets ${k}, which an animation does not need.`);
        }
        break;
      case 'SpreadElement':
        if (up?.type === 'ObjectExpression') refuse('It spreads unknown values into an object.');
        break;
    }
    for (const key of Object.keys(n)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      const v = n[key];
      // A plain key ({top: 0}) or a name after a dot (style.top) is not a global.
      const name = (n.type === 'Property' && key === 'key' && !n.computed) || (n.type === 'MemberExpression' && key === 'property' && !n.computed);
      if (Array.isArray(v)) v.forEach((x) => walk(x, n));
      else if (v && typeof v.type === 'string') walk(v, n, name);
    }
  };
  walk(tree, null);
  if (!why && !exported) why = 'It does not export Animation.';
  return why;
}

if (process.argv[2]) {
  const why = check(readFileSync(process.argv[2], 'utf8'));
  process.stdout.write(why);
  process.exit(why ? 1 : 0);
}
