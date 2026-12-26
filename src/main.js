import '@fontsource-variable/manrope/wght.css'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'
import { createIcons, BookOpen, Search, Moon, Sun, Menu, X, CodeXml, ArrowRight, ArrowLeft, ChevronRight, Check, Layers, PanelLeft, FlaskConical, CircleHelp, Bookmark, BookmarkCheck, Clipboard, GraduationCap, List, Activity, LayoutGrid } from 'lucide'
import { chapters, all, renderMarkdown } from './book.js'
import { editor, descriptions, examples } from './labs.js'

const icons = { BookOpen, Search, Moon, Sun, Menu, X, CodeXml, ArrowRight, ArrowLeft, ChevronRight, Check, Layers, PanelLeft, FlaskConical, CircleHelp, Bookmark, BookmarkCheck, Clipboard, GraduationCap, List, Activity, LayoutGrid }
const icon = name => '<i data-lucide="' + name + '"></i>'
const paint = () => createIcons({ icons })
const $ = selector => document.querySelector(selector)
const app = $('#app')
const dialog = $('#search')
const input = dialog.querySelector('input')
const state = JSON.parse(localStorage.getItem('clinic-course-v1') || '{}')
const read = new Set(state.read || [])
const bookmarks = new Set(state.bookmarks || [])
let current, chapter, page, manualSkip = false
let observer
function save() {
  state.read = [...read]
  state.bookmarks = [...bookmarks]
  localStorage.setItem('clinic-course-v1', JSON.stringify(state))
}
const count = items => items.filter(item => read.has(item.key)).length
const progress = items => count(items) + ' / ' + items.length
const link = (href, label, name, active) =>
  `<a href="#${href}" class="${active ? 'active' : ''}">${icon(name)}${label}</a>`
const number = n => String(n).padStart(2, '0')
const groups = [
  ['Основы разработки', 1, 5], ['Специализация', 6, 9], ['Практика и план', 10, 14], ['Итоговая глава', 15, 15]
]

function sidebar() {
  return `<aside><div class="brand"><a href="#home"><span class="logo">${icon('activity')}</span>Клиника<span>.dev</span></a>
    <button id="closeNav" aria-label="Закрыть меню">${icon('x')}</button></div>
    <nav>
      ${link('home','Обзор курса','layout-grid',page==='home')}
      ${link('lab','Лаборатория кода','code-xml',page==='lab')}
      ${link('saved','Закладки','bookmark',page==='saved')}
      ${groups.map(([label, first, last]) => `<h3>${label}</h3>
        ${chapters.slice(first-1,last).map(c => `<a class="chapter-link ${chapter===c?'active':''}" href="#${c.id}" data-chapter="${c.id}">
          <small>${number(c.id)}</small><span>${c.name}</span><b data-count="${c.id}">${count(c.items) || ''}</b></a>`).join('')}`).join('')}
    </nav>
    <div class="progress"><div>Мой прогресс <strong id="percent"></strong></div><div class="track"><span></span></div>
      <small id="readTotal"></small></div></aside>`
}

function refresh() {
  const done = count(all)
  const percent = Math.floor(done / all.length * 100)
  $('#percent').textContent = percent + '%'
  $('.track span').style.width = percent + '%'
  $('#readTotal').textContent = done + ' из ' + all.length + ' пунктов прочитано'
  for (const c of chapters) {
    const field = $('[data-count="'+c.id+'"]')
    if (field) field.textContent = count(c.items) || ''
  }
  if (current) {
    $('#mark').innerHTML = read.has(current.key) ? icon('check') + ' Прочитано' : 'Отметить прочитанным'
    $('#mark').classList.toggle('done', read.has(current.key))
    $('#reading').textContent = progress(chapter.items)
    $('#bookmark').innerHTML = icon(bookmarks.has(current.key) ? 'bookmark-check' : 'bookmark')
    $('#bookmark').setAttribute('aria-label',bookmarks.has(current.key) ? 'Убрать закладку':'Добавить закладку')
    $('#bookmark').classList.toggle('chosen', bookmarks.has(current.key))
    paint()
  }
}

function home() {
  const previous = all.find(x => x.key === state.last)
  const next = previous && !read.has(previous.key) ? previous : all.find(x => !read.has(x.key))
  return `<div class="home"><section class="hero">
    <div><span class="eyebrow">Практический учебник · 2026</span>
      <h1>Java и медицинский<br>искусственный интеллект</h1>
      <p>От основ Java до запуска ИИ-агента в клинике. Учись на примерах, запускай код и проверяй себя.</p>
      <a class="primary" href="${next?.url || '#1'}">${previous?'Продолжить чтение':'Начать обучение'} ${icon('arrow-right')}</a>
    </div><img src="/clinic.webp" alt="Медицинская карта, нейросеть и клиническое приложение"></section>
    <section class="catalog"><div class="section-title"><h2>Программа курса</h2><span>${chapters.length} глав · ${all.length} пунктов</span></div>
    ${chapters.map(c => `<a class="row" href="#${c.id}">
      <span class="number">${number(c.id)}</span><div><h3>${c.name}</h3>
      <p>${summaries[c.id-1]}</p></div><span class="counter">${progress(c.items)}</span>${icon('chevron-right')}</a>`).join('')}</section></div>`
}
const summaries = [
  'Типы, коллекции, потоки и многопоточность',
  'Spring Boot, REST, JPA и безопасность',
  'Модели, RAG, инструменты и оркестрация',
  'PostgreSQL, транзакции, индексы и репликация',
  'Контракты, очереди и устойчивость сервисов',
  'FHIR, медицинские стандарты и клиническая валидация',
  'Контейнеры, CI/CD и наблюдаемость',
  'Интеграционные тесты, доступ и защита данных',
  'Анализ данных, FastAPI и PyTorch',
  'Три проекта от прототипа до демонстрации',
  '25 технологий в одной системе',
  'Практические результаты на 15 месяцев',
  'От запроса врача до проверенного ответа',
  'Практика, ошибки и повторение',
  'Разработка в РФ, CLI-агенты и мониторинг'
]

function list(items) {
  let group = ''
  return items.map(item => {
    const header = item.group && item.group !== group ? '<h3 class="group">'+item.group+'</h3>' : ''
    group = item.group
    return header + `<a class="row item" href="${item.url}">
      <span class="circle ${read.has(item.key)?'done':''}">${read.has(item.key)?icon('check'):''}</span>
      <div>${page==='saved'?'<small>'+item.chapter.name+'</small>':''}<h3>${item.title}</h3></div>${icon('chevron-right')}</a>`
  }).join('')
}

function indexPage() {
  const items = chapter ? chapter.items : all.filter(x => bookmarks.has(x.key))
  const next = items.find(x => !read.has(x.key)) || items[0]
  return `<div class="index"><span class="eyebrow">${chapter?'Глава '+number(chapter.id):'Личная подборка'}</span>
    <h1>${chapter?.name || 'Закладки'}</h1>
    ${chapter ? '<p>'+summaries[chapter.id-1]+'</p><a class="primary" href="'+next.url+'">Читать '+icon('arrow-right')+'</a>' : ''}
    <div class="section-title"><h2>${chapter?'Содержание':'Сохранённые пункты'}</h2><span>${chapter?progress(items)+' прочитано':items.length}</span></div>
    ${items.length?list(items):'<p>Нажми на значок закладки в открытом пункте, чтобы сохранить его здесь.</p>'}</div>`
}

function lab() {
  const language = Object.hasOwn(examples, page.split('/')[1]) ? page.split('/')[1] : 'java'
  return `<div class="index lab"><h1>Лаборатория кода</h1>
    <div class="tabs">${Object.keys(examples).map(key => `<a class="${key===language?'active':''}" href="#lab/${key}">${key==='sql'?'SQL':key[0].toUpperCase()+key.slice(1)}</a>`).join('')}</div>
    <p>${descriptions[language]}</p><div id="play"></div>
    <p class="hint">Ctrl + Enter запускает код. Среда сбрасывается при каждом запуске. Используй вымышленные данные.</p>
    <a class="plain" href="#4/1">Разобрать планы запросов ${icon('arrow-right')}</a></div>`
}

function readingPage() {
  const index = all.indexOf(current)
  const previous = all[index-1], next = all[index+1]
  return `<div class="reader"><div class="reading-head"><a href="#${chapter.id}">${icon('list')} Содержание</a>
    <small>Пункт ${current.id+1} из ${chapter.items.length}</small>
    <button id="bookmark" aria-label="Добавить закладку"></button></div>
    <article><h1>${current.title}</h1><div id="lesson"></div></article>
    <div class="finish"><button id="mark"></button><span>В главе прочитано <b id="reading"></b></span></div>
    <div class="pager">${previous?'<a href="'+previous.url+'">'+icon('arrow-left')+' Назад</a>':''}
    <a class="primary" href="${next?.url || '#home'}">${next?'Следующий пункт':'К обзору'} ${icon('arrow-right')}</a></div></div>`
}

function renderLesson() {
  const lesson = $('#lesson')
  lesson.append(renderMarkdown(current.body))
  if (current.extras) {
    const [meaning, example, plus, minus, alternative] = current.extras
    const box = document.createElement('section')
    box.className = 'guide'
    box.innerHTML = '<h2>Как применять на практике</h2>'
    for (const [label, value] of [['Принцип',meaning],['Пример',example],['Преимущество',plus],['Ограничение',minus],['Альтернатива',alternative]]) {
      const row = document.createElement('p')
      const strong = document.createElement('strong')
      strong.textContent = label
      row.append(strong, document.createTextNode(value))
      box.append(row)
    }
    lesson.append(box)
  }
  for (const pre of lesson.querySelectorAll('pre')) {
    const code = pre.querySelector('code')
    const language = code?.className.replace('language-', '')
    const source = code?.textContent.trimEnd() || ''
    const runnable = language === 'javascript' || language === 'python' && !/\b(import|from)\s+(pandas|numpy|torch|fastapi|pydantic|httpx)/.test(source)
      || language === 'java' && /class Main\b/.test(source)
      || language === 'sql' && (/^EXPLAIN/i.test(source) && source.includes('appointments')
        || source.startsWith('-- Лаборатория'))
    if (runnable) {
      pre.replaceWith(editor(language, source))
    } else {
      const button = document.createElement('button')
      button.className = 'copy'
      button.textContent = 'Копировать'
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(source)
          button.textContent = 'Скопировано'
        } catch { button.textContent = 'Выдели текст вручную' }
      }
      pre.before(button)
    }
  }
  const labLanguage = ({1:'java',4:'sql',9:'python'})[chapter.id]
  if (labLanguage && current.id === 0) {
    const label = document.createElement('h2')
    label.textContent = 'Попробуй сам'
    const note = document.createElement('p')
    note.textContent = descriptions[labLanguage]
    lesson.append(label,note,editor(labLanguage,examples[labLanguage]))
  }
  const item = current
  function mark(value) {
    if (value) read.add(item.key)
    else read.delete(item.key)
    save()
    refresh()
  }
  $('#mark').onclick = () => {
    manualSkip = read.has(item.key)
    mark(!manualSkip)
  }
  $('#bookmark').onclick = () => {
    if (bookmarks.has(item.key)) bookmarks.delete(item.key)
    else bookmarks.add(item.key)
    save()
    refresh()
  }
  observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !manualSkip && current === item && !read.has(item.key)) mark(true)
  }, { threshold: 1 })
  observer.observe($('.finish'))
  state.last = current.key
  save()
}

function render() {
  observer?.disconnect()
  document.querySelectorAll('.editor').forEach(box => box.stop())
  manualSkip = false
  page = location.hash.slice(1) || 'home'
  const [chapterId, itemId] = page.split('/')
  chapter = chapters[Number(chapterId)-1]
  current = chapter?.items[Number(itemId)]
  const isLab = chapterId === 'lab'
  const title = chapter?.name || (isLab ? 'Лаборатория кода' : page === 'saved' ? 'Закладки' : 'Обзор курса')
  document.title = (current?.title || title) + ' — Клиника.dev'
  app.innerHTML = sidebar() + `<div class="shade"></div><main>
    <div class="topbar"><button id="openNav" aria-label="Меню">${icon('menu')}</button>
      <a href="#home" class="crumb">${icon('book-open')} Учебник</a>${icon('chevron-right')}<span>${title}</span>
      <button id="find" aria-label="Поиск">${icon('search')} <span>Поиск по учебнику</span><kbd>Ctrl K</kbd></button>
      <button id="theme" aria-label="Сменить тему">${icon(state.dark?'sun':'moon')}</button>
    </div>
    ${current ? readingPage() : isLab ? lab() : chapter || page==='saved' ? indexPage() : home()}
    </main>`
  document.body.classList.remove('nav-open')
  $('#openNav').onclick = () => document.body.classList.add('nav-open')
  $('.shade').onclick = $('#closeNav').onclick = () => document.body.classList.remove('nav-open')
  $('#find').onclick = search
  $('#theme').onclick = () => {
    state.dark = !state.dark
    document.documentElement.classList.toggle('dark',state.dark)
    $('#theme').innerHTML = icon(state.dark?'sun':'moon')
    paint()
    save()
  }
  if (isLab) {
    const language = Object.hasOwn(examples,itemId) ? itemId : 'java'
    $('#play').append(editor(language,examples[language],true))
  }
  if (current) renderLesson()
  refresh()
  paint()
  window.scrollTo(0,0)
  if (innerWidth > 1050) $('nav .active')?.scrollIntoView({block:'nearest'})
}
function search() {
  dialog.showModal()
  input.focus()
  results()
}
function results() {
  const query = input.value.toLowerCase().trim()
  const matches = all.filter(x => x.keywords.includes(query))
    .sort((a,b) => Number(b.title.toLowerCase().includes(query))-Number(a.title.toLowerCase().includes(query)))
  const container = $('#results')
  container.replaceChildren()
  for (const item of matches.slice(0,40)) {
    const row = document.createElement('a')
    row.href = item.url
    row.textContent = item.title
    const caption = document.createElement('small')
    caption.textContent = item.chapter.name
    row.append(caption)
    row.onclick = () => dialog.close()
    container.append(row)
  }
  if (!matches.length) container.textContent = 'Ничего не найдено. Попробуй другое слово.'
}
input.oninput = results
input.onkeydown = event => {
  if (event.key === 'Enter') {
    event.preventDefault()
    $('#results a')?.click()
  }
}
document.onkeydown = event => {
  if (event.key === 'Escape') document.body.classList.remove('nav-open')
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (dialog.open) dialog.close()
    else search()
  }
}
document.documentElement.classList.toggle('dark',Boolean(state.dark))
window.addEventListener('hashchange',render)
render()


