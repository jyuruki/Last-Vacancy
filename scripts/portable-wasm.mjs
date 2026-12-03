import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import createWabt from 'wabt';

const wabt = await createWabt();

// Check the linked binary, including instructions from precompiled WASI libraries.
export function validatePortableWasm(bytes) {
  const module = wabt.readWasm(bytes, {
    simd: false, relaxed_simd: false, reference_types: false, extended_const: false
  });
  try {
    module.validate();
  } finally {
    module.destroy();
  }
}

export async function writePortableWasm(bytes, destination) {
  // Older WebXR engines require a one-byte zero table index on call_indirect.
  // LLVM can leave padded indices even when compiling scalar C++.
  const linked = wabt.readWasm(bytes, { readDebugNames: false });
  let encoded;
  try {
    encoded = linked.toBinary({ canonicalize_lebs: true }).buffer;
  } finally {
    linked.destroy();
  }

  const directory = path.dirname(destination);
  await fs.mkdir(directory, { recursive: true });
  const temp = await fs.mkdtemp(path.join(directory, '.native-'));
  try {
    const output = path.join(temp, 'world.wasm');
    await fs.writeFile(output, encoded);
    // Debug offsets no longer match after re-encoding. Omit them from the download.
    const strip = fileURLToPath(import.meta.resolve('wabt/bin/wasm-strip'));
    execFileSync(process.execPath, [strip, output]);
    const portable = await fs.readFile(output);
    validatePortableWasm(portable);
    await fs.rename(output, destination);
    return portable.length;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}
