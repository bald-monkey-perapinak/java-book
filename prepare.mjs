import { mkdir, copyFile, readFile, access } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { extractTraceJVMRuntimeArchive } from '@tracecode/tracejvm/runtime-package'

const runtime = 'node_modules/@tracecode/tracejvm/runtime-release'
const manifest = JSON.parse(await readFile(join(runtime, 'manifest.json'), 'utf8'))
const extracted = 'node_modules/.java-assets/' + manifest.contentHash
async function copy(from, to) {
  await mkdir(dirname(to), { recursive: true })
  await copyFile(from, to)
}
try {
  await access(join(extracted, 'compiler/compiler.wasm'))
} catch {
  await mkdir(dirname(extracted), { recursive: true })
  await extractTraceJVMRuntimeArchive({
    archivePath: join(runtime, manifest.archive.path),
    destination: extracted,
    files: manifest.files
  })
}
for (const { path } of manifest.files) {
  if (!/^profiles\/(server|spring-server)\//.test(path)) {
    await copy(join(extracted, path), join('public/jvm', path))
  }
}
for (const name of ['LICENSE','THIRD_PARTY_NOTICES.md']) {
  await copy('node_modules/@tracecode/tracejvm/' + name, 'public/jvm/' + name)
}
for (const name of ['pyodide.mjs','pyodide.asm.mjs','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']) {
  await copy('node_modules/pyodide/' + name, 'public/python/' + name)
}


