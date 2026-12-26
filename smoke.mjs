import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
const page = await browser.newPage({ viewport: {width: 1440, height: 960} })
page.on('pageerror', e => console.log('ERROR',e.message))
page.on('console', e => { if(e.type() === 'error') console.log(e.text().slice(0,200)) })
page.on('response', r => {if(r.status()>=400) console.log(r.status(),r.url())})
const base = process.argv[2] || 'http://127.0.0.1:4173/'
try {
  await page.goto(base)
  await page.locator('.hero').waitFor()
  await page.evaluate(() => document.fonts.ready)
  console.log('Chapters',await page.locator('.row').count(),await page.locator('#readTotal').textContent())
  await page.screenshot({path:'desktop.png'})
  await page.locator('.primary').first().click()
  await page.locator('#mark').scrollIntoViewIfNeeded()
  await page.locator('#mark.done').waitFor({timeout:4000})
  await page.locator('#bookmark').click()
  await page.reload()
  await page.locator('#bookmark.chosen').waitFor()
  assert.match(await page.locator('#readTotal').textContent(),/^1 из/)
  await page.locator('#find').click()
  await page.locator('#search input').fill('EXPLAIN ANALYZE')
  await page.locator('#results a').first().click()
  await page.locator('article').waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'#home')
  await page.locator('.hero').waitFor()
  await page.screenshot({path:'mobile.png'})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  await page.locator('#openNav').click()
  await page.locator('nav a[href="#lab"]').click()
  for (const language of ['javascript','sql','python','java']) {
    await page.locator('.tabs a[href="#lab/'+language+'"]').click()
    await page.locator('.run').click()
    await page.locator('.run').filter({hasText:'Запустить'}).waitFor({timeout:65000})
    const output = await page.locator('.editor pre').textContent()
    console.log(language,output.slice(0,420))
  }
} finally {
  await browser.close()
}

