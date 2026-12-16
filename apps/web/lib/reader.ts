export async function extract(files: File[]) {
  if (
    !files.length ||
    files.length > 10 ||
    files.some(
      (f) =>
        f.size > 10485760 || !['application/pdf', 'image/jpeg', 'image/webp', 'image/png'].includes(f.type),
    )
  )
    throw Error('Choose up to ten PNG, JPEG, WebP or PDF files, each under 10 MB.');
  const result = [];
  for (const file of files) {
    if (file.type !== 'application/pdf') {
      const bitmap = await createImageBitmap(file);
      const oversized =
        bitmap.width * bitmap.height > 24000000 || Math.max(bitmap.width, bitmap.height) > 12000;
      bitmap.close();
      if (oversized) throw Error('Image too large.');
    }
    const bytes = await file.arrayBuffer(),
      contentHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
    let text = '';
    if (file.type === 'application/pdf') {
      const pdf = await import('pdfjs-dist');
      pdf.GlobalWorkerOptions.workerSrc = '/reader/pdf.worker.min.mjs';
      const task = pdf.getDocument({
        data: bytes,
        disableFontFace: true,
        useSystemFonts: false,
        disableAutoFetch: true,
      });
      try {
        const doc = await task.promise;
        if (doc.numPages > 10) throw Error('Maximum 10 pages.');
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i),
            items = await page.getTextContent();
          text += items.items.map((x) => ('str' in x ? x.str : '')).join(' ') + '\n';
        }
      } finally {
        await task.destroy();
      }
    } else {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, {
        workerPath: '/reader/worker.min.js',
        langPath: location.origin + '/reader',
        corePath: '/reader/tesseract-core-lstm.wasm.js',
        cacheMethod: 'none',
        workerBlobURL: false,
        errorHandler: () => {},
      });
      try {
        text = (await worker.recognize(file)).data.text;
      } finally {
        await worker.terminate();
      }
    }
    result.push({
      file,
      contentHash,
      clientFileId: crypto.randomUUID(),
      mimeType: file.type,
      extractedText: text.trim(),
    });
  }
  return result;
}
