import { marked } from 'marked'
import { guides } from './guides.js'

const files = import.meta.glob(['../Учебник/**/*.md', './production.md'], { eager: true, query: '?raw', import: 'default' })
const lessons = import.meta.glob('./lessons/*.md', { eager: true, query: '?raw', import: 'default' })
const names = ['Java Core','Spring Framework','LLM и AI-агенты','Базы данных','API и микросервисы','Healthcare IT','DevOps и инфраструктура','Тестирование и безопасность','Python','Проекты для портфолио','Приоритетный стек','План обучения','Целевая архитектура','Журнал прогресса','Медицинский ИИ в продакшене']
export const chapters = names.map((name, i) => ({ id: i+1, name, items: [] }))
const routes = new Map()
const trimHeading = value => value.replace(/^\d+(?:\.\d+)?\.\s+/, '')
const database = ['Обзор и практикум','Основы и транзакции','Хранение и оптимизация','Распределённые системы','Поиск и миграции']
for (const [file, input] of Object.entries(files).sort(([a],[b]) => a.localeCompare(b))) {
  const name = file.split('/').pop()
  if (name === 'README.md' || name === '02-Spring-Урок-02.md') continue
  const db = file.includes('/БД/')
  const chapter = chapters[(db ? 4 : parseInt(name) || 15) - 1]
  const part = db ? parseInt(name) : 0
  const group = chapter.id === 4 ? database[part] : ''
  const source = input.replace(/\r\n/g, '\n')
  const sections = source.split(/^## /m)
  const intro = sections.shift().replace(/^# .+\n/, '').trim()
  routes.set(name, '#' + chapter.id + '/' + chapter.items.length)
  for (const [index, section] of sections.entries()) {
    const [heading, ...lines] = section.split('\n')
    const title = trimHeading(heading)
    const id = chapter.items.length
    const deep = chapter.id === 2 && id === 1
      ? files['../Учебник/02-Spring-Урок-02.md']
      : lessons[`./lessons/${chapter.id}-${id}.md`]
    const original = [index === 0 ? intro : '', lines.join('\n')].join('\n\n').trim()
    const body = deep ? [original, deep.replace(/^# .+\r?\n/, '')].join('\n\n') : original
    const extras = deep ? undefined : guides[chapter.id]?.[id]
    chapter.items.push({
      id, title, group, body, chapter,
      key: name + '/' + heading,
      url: '#' + chapter.id + '/' + id,
      extras,
      keywords: [chapter.name, title, group, body, extras?.join(' ')].join(' ').toLowerCase()
    })
  }
}
export const all = chapters.flatMap(c => c.items)
export function renderMarkdown(body) {
  const template = document.createElement('template')
  template.innerHTML = marked.parse(body)
  for (const link of template.content.querySelectorAll('a')) {
    const href = link.getAttribute('href')
    const route = routes.get(href.split('/').pop())
    if (route && !href.startsWith('http')) link.href = route
    else if (/^https?:\/\//.test(href)) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    }
  }
  return template.content
}


