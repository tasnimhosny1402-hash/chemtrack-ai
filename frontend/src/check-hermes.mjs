// Check every emitted chunk, including lazy routes. Do not publish the build graph.
import { readFileSync } from 'node:fs';
const { inputs } = JSON.parse(readFileSync('dist/browser-stats.json', 'utf8'));
const sources = Object.keys(inputs);
if (!sources.some(path => path.endsWith('src/main.hermes.ts'))) throw Error('Unexpected frontend entry');
const forbidden = sources.filter(path => /(^|\/)(\.generated|src\/demo|src\/app\/features\/demo|node_modules\/chart\.js)\//.test(path));
if (forbidden.length) throw Error('Prototype dependency in Hermes build\n' + forbidden.join('\n'));
