export const examples = {
  java: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        var slots = List.of(10, 11, 12, 14);
        var busy = List.of(11, 14);
        var free = slots.stream()
            .filter(hour -> !busy.contains(hour))
            .toList();
        System.out.println("Свободные часы " + free);
    }
}`,
  sql: `EXPLAIN (ANALYZE, BUFFERS)
SELECT starts_at, patient_id
FROM appointments
WHERE doctor_id = 42 AND status = 'booked'
ORDER BY starts_at LIMIT 5;

CREATE INDEX active_slots ON appointments (doctor_id, starts_at)
WHERE status = 'booked';

EXPLAIN (ANALYZE, BUFFERS)
SELECT starts_at, patient_id
FROM appointments
WHERE doctor_id = 42 AND status = 'booked'
ORDER BY starts_at LIMIT 5;`,
  python: `# Оценка полноты поиска по синтетическим данным
expected = {"A1", "A2", "A3", "A4"}
found = ["A1", "B1", "A3", "B3", "A4"]
correct = len(expected.intersection(found))
print("Recall@5", correct / len(expected))
print("Precision@5", correct / len(found))`,
  javascript: `const events = ["booking-7", "booking-7", "booking-8"]
const seen = new Set()
for (const id of events) {
  if (seen.has(id)) continue
  seen.add(id)
  console.log("Отправлено уведомление", id)
}`
}
export const descriptions = {
  java: 'Измени список занятых часов. Сравни результат до и после. Для запуска нужен класс Main с методом main. Используется TraceJVM с Java 23.',
  sql: 'Сравни два плана. Найди узлы сортировки и чтения. При каждом запуске PGlite создаёт новую базу с 10 000 приёмов в appointments.',
  python: 'Замени один найденный документ на пропущенный. Как изменятся полнота и точность? В Pyodide доступна стандартная библиотека Python.',
  javascript: 'Добавь повторные события и сравни число уведомлений. В каждом запуске множество обработанных ключей создаётся заново.'
}

export function editor(language, example, full = false) {
  const box = document.createElement('section')
  box.className = 'editor'
  box.innerHTML = `<header><strong>${language === 'sql' ? 'PostgreSQL' : language[0].toUpperCase()+language.slice(1)}</strong>
    <button class="reset">Сбросить</button><button class="run">▶ Запустить</button></header>
    <textarea aria-label="Исходный код" autocapitalize="off" spellcheck="false"></textarea>
    <pre aria-live="polite" hidden></pre>`
  const field = box.querySelector('textarea')
  const output = box.querySelector('pre')
  const run = box.querySelector('.run')
  let worker, timer
  function stop() {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    run.textContent = '▶ Запустить'
  }
  function finish(text, error) {
    stop()
    output.hidden = false
    output.textContent = text
    output.classList.toggle('error', Boolean(error))
  }
  function reset() {
    stop()
    field.value = example
    field.rows = Math.max(full ? 12 : 4, Math.min(24, example.split('\n').length + 1))
    output.hidden = true
  }
  box.querySelector('.reset').onclick = reset
  run.onclick = () => {
    if (worker) return finish('Выполнение остановлено')
    output.hidden = false
    output.classList.remove('error')
    output.textContent = 'Загружаю среду исполнения…'
    run.textContent = 'Остановить'
    worker = new Worker(new URL('./runner.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => finish(data.text, data.error)
    worker.onerror = event => finish(event.message || 'Ошибка загрузки. Проверь подключение и поддержку WebAssembly.', true)
    timer = setTimeout(() => finish('Превышено время выполнения. Попробуй ещё раз.', true), 60000)
    worker.postMessage({ source: field.value, language })
  }
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) run.click()
  })
  box.stop = stop
  reset()
  return box
}


