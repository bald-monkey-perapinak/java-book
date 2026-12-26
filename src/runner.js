const root = new URL('/', self.location).href

async function java(source) {
  const { TraceJVMCompiler, TraceJVMEngine } = await import('@tracecode/tracejvm')
  const base = root + 'jvm/'
  const compiler = new TraceJVMCompiler({
    assets: { baseUrl: base + 'compiler' },
    platformArchiveUrl: base + 'profiles/core/jdk23.jar'
  })
  const runner = new TraceJVMEngine({
    assets: {
      runtimeProfileBaseUrls: { core: base + 'profiles/core' },
      wasmUrl: base + 'bjvm_main.wasm'
    }
  })
  await Promise.all([compiler.initialize(), runner.initialize()])
  const compiled = await compiler.compile({ sources: [{ path: 'Main.java', content: source }] })
  if (!compiled.program) throw new Error(compiled.stderr || 'Ошибка компиляции')
  const result = await runner.run({ program: compiled.program, mainClass: 'Main', args: [] })
  return [result.stdout, result.stderr].filter(Boolean).join('\n')
}

async function python(source) {
  const url = root + 'python/'
  const { loadPyodide } = await import(/* @vite-ignore */ url + 'pyodide.mjs')
  const output = []
  const write = text => {
    if (output.length < 500) output.push(text)
  }
  const py = await loadPyodide({ indexURL: url, stdout: write, stderr: write })
  const value = await py.runPythonAsync(source)
  if (value !== undefined) output.push(String(value))
  return output.join('\n')
}

async function sql(source) {
  const { PGlite } = await import('@electric-sql/pglite')
  const db = new PGlite()
  await db.exec(`
    CREATE TABLE appointments (id bigint PRIMARY KEY, patient_id bigint,
      doctor_id bigint, starts_at timestamptz, status text);
    INSERT INTO appointments
    SELECT n, n % 20000, n % 1000, timestamptz '2026-01-01 00:00+00' + n * interval '1 minute',
      CASE WHEN n % 7 = 0 THEN 'cancelled' ELSE 'booked' END
    FROM generate_series(1, 10000) AS g(n);
    ANALYZE appointments;
  `)
  const results = await db.exec(source)
  return results.map(({ rows, affectedRows }) => {
    if (!rows.length) return 'Затронуто строк — ' + affectedRows
    const keys = Object.keys(rows[0])
    const cells = rows.slice(0, 100).map(row => keys.map(k => String(row[k] ?? 'NULL')).join('  │  '))
    if (rows.length > 100) cells.push('Показаны первые 100 из ' + rows.length)
    return [keys.join('  │  '), ...cells].join('\n')
  }).join('\n\n')
}

async function javascript(source) {
  const output = []
  const log = (...args) => {
    if (output.length < 500) output.push(args.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' '))
  }
  const value = await Function('console', '"use strict"; return (async () => {\n' + source + '\n})()')({log})
  if (value !== undefined) log(value)
  return output.join('\n')
}

self.onmessage = async ({ data: { language, source } }) => {
  try {
    const result = await ({ java, python, sql, javascript })[language](source)
    self.postMessage({ text: String(result || 'Выполнено без вывода').slice(0, 30000) })
  } catch (error) {
    self.postMessage({ text: String(error).slice(0, 30000), error: true })
  }
}


