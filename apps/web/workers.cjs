const fs = require('node:fs'),
  path = require('node:path');
const target = 'public/reader/';
fs.mkdirSync(target, { recursive: true });
for (const file of [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'pdfjs-dist/build/pdf.worker.min.mjs',
])
  fs.copyFileSync(require.resolve(file), target + path.basename(file));
