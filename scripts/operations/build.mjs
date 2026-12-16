import { rolldown } from 'rolldown';
const bundle = await rolldown({input:'scripts/operations/index.mjs', platform:'node',
  external:['pg-native','cloudflare:sockets']});
await bundle.write({file:'tmp/staging-inspect/index.mjs',format:'esm',minify:true,
  banner:"import {createRequire as makeRequire} from 'node:module'; const require=makeRequire(import.meta.url);"});
await bundle.close();
