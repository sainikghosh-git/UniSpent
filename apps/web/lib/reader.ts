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
    let text = '',
      uncertain = false;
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
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(
          2,
          Math.max(1, 960 / bitmap.width),
          Math.sqrt(6500000 / (bitmap.width * bitmap.height)),
        );
        canvas.width = bitmap.width * scale;
        canvas.height = bitmap.height * scale;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let brightness = 0;
        for (let i = 0; i < pixels.data.length; i += 64) brightness += pixels.data[i + 1]!;
        const dark = (brightness * 64) / pixels.data.length < 105;
        for (let i = 0; i < pixels.data.length; i += 4) {
          const y = (pixels.data[i]! + 2 * pixels.data[i + 1]! + pixels.data[i + 2]!) / 4;
          pixels.data[i] =
            pixels.data[i + 1] =
            pixels.data[i + 2] =
              ((dark ? 255 - y : y) - 128) * 1.15 + 128;
        }
        ctx.putImageData(pixels, 0, 0);
        const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
        const lines = data.blocks?.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)) ?? [];
        lines.sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
        text = lines.length ? lines.map((l) => l.text.trim()).join('\n') : data.text;
        uncertain =
          data.confidence < 75 ||
          lines.some((l) => l.words.some((x) => /\d/.test(x.text) && x.confidence < 80));
      } finally {
        await worker.terminate();
      }
    }
    result.push({
      file,
      contentHash,
      uncertain,
      clientFileId: crypto.randomUUID(),
      mimeType: file.type,
      extractedText: text.trim(),
    });
  }
  return result;
}
