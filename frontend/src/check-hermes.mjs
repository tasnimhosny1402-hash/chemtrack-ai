// Check every emitted chunk, including lazy routes. Do not publish the build graph.
import { readFileSync, writeFileSync } from 'node:fs';
const { inputs, outputs } = JSON.parse(readFileSync('dist/browser-stats.json', 'utf8'));
const sources = Object.keys(inputs);
if (!sources.some(path => path.endsWith('src/main.hermes.ts'))) throw Error('Unexpected frontend entry');
const forbidden = sources.filter(path => /(^|\/)(\.generated|src\/demo|src\/app\/features\/demo|node_modules\/chart\.js)\//.test(path));
if (forbidden.length) throw Error('Prototype dependency in Hermes build\n' + forbidden.join('\n'));

// The first HTML response can start the selected entry and its static dependencies
// together. Keep lazy route modules out of the public and sign-in request graphs.
const shell = readFileSync('dist/browser/index.html', 'utf8');
const names = Object.keys(outputs);
function entry(source) {
  const name = names.find(key => outputs[key].entryPoint === source);
  if (!name) throw Error('Missing entry ' + source);
  return name;
}
function modules(entries) {
  const files = new Set();
  function add(file) {
    if (files.has(file)) return;
    files.add(file);
    for (const dep of outputs[file].imports) {
      if (dep.kind === 'import-statement' && !dep.external) add(dep.path);
    }
  }
  add(entry('src/main.hermes.ts'));
  for (const name of entries) add(entry('src/app/features/' + name + '.ts'));
  return [...files].sort((a,b) => outputs[b].bytes - outputs[a].bytes);
}

const latin = names.find(name => name.startsWith('media/ibm-plex-sans-latin-wght-') && name.endsWith('.woff2'));
function emit(name, entries, budget) {
  const files = modules(entries);
  const bytes = files.reduce((total,file) => total + outputs[file].bytes, 0);
  if (bytes > budget) throw Error(name + ' entry exceeds JS budget: ' + bytes);
  const hints = [
    '<link rel="preload" href="/api/me" as="fetch" crossorigin>',
    ...files.map(file => '<link rel="modulepreload" href="/' + file + '">'),
  ];
  if (latin) hints.push('<link rel="preload" href="/' + latin + '" as="font" type="font/woff2" crossorigin>');
  if (name === 'home' || name === 'workspace') {
    hints.push('<link rel="preload" href="/images/workspace-port.webp" as="image">');
  }
  writeFileSync('dist/browser/' + name + '.html', shell.replace('</head>', hints.join('\n') + '\n</head>'));
}
emit('home', ['home/landing-page'], 285000);
const workspace = ['workspace/workspace.component', 'workspace/workspace.routes'];
emit('workspace', workspace, 400000);
emit('reports', [...workspace, 'workspace-reports/workspace-report'], 430000);
emit('trips', [...workspace, 'transport/trip-list'], 430000);
