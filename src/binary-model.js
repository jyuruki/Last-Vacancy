const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

// Check the complete download before GLTFLoader constructs views into it. In
// particular, ArrayBuffer.slice silently clamps a truncated binary chunk even
// when the JSON chunk and the first mesh accessors are still readable.
export function validateBinaryModel(data) {
  if (!(data instanceof ArrayBuffer) || data.byteLength < 20) {
    throw new Error('The model download ended before its header was complete.');
  }
  const view = new DataView(data);
  if (view.getUint32(0, true) !== GLB_MAGIC || view.getUint32(4, true) !== 2) {
    throw new Error('The downloaded file is not a supported binary model.');
  }
  const declared = view.getUint32(8, true);
  if (declared !== data.byteLength) {
    throw new Error(`The model download has ${data.byteLength} bytes; its header requires ${declared}.`);
  }
  let offset = 12, chunks = 0;
  while (offset < data.byteLength) {
    if (data.byteLength - offset < 8) throw new Error('The model download has an incomplete chunk header.');
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
    if (length % 4 || length > data.byteLength - offset - 8) {
      throw new Error('The model download contains an invalid chunk length.');
    }
    if (chunks === 0 && type !== JSON_CHUNK) throw new Error('The model download is missing its JSON chunk.');
    offset += 8 + length;
    chunks++;
  }
  return data;
}

/** Preserve ordinary HTTP caching on success. A partial/stale response or
 * transient network failure gets one fresh download, never an endless loop. */
export async function loadBinaryModel(loader, url) {
  const path = String(url).split(/[?#]/)[0];
  const name = path.split('/').pop() || 'model';
  const resourcePath = path.slice(0, path.lastIndexOf('/') + 1);
  for (let attempt = 0; attempt < 2; attempt++) {
    let retryable = true;
    try {
      const response = await fetch(url, attempt ? { cache: 'reload' } : undefined);
      if (!response.ok) {
        retryable = response.status === 408 || response.status === 425 || response.status === 429 || response.status >= 500;
        throw new Error(`The server returned HTTP ${response.status}.`);
      }
      const data = validateBinaryModel(await response.arrayBuffer());
      return await loader.parseAsync(data, resourcePath);
    } catch (cause) {
      if (cause?.name === 'AbortError') throw cause;
      if (attempt === 0 && retryable) continue;
      throw new Error(`Could not load ${name}: ${cause?.message || String(cause)}`, { cause });
    }
  }
}
