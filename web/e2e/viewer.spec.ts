import { test, expect } from '@playwright/test'
import os from 'node:os'
import path from 'node:path'
import { makeFixturePdf } from './fixtures'

test.beforeEach(async ({ page }) => {
  // Force the plain <input type="file"> fallback path so file uploads work
  // reliably under Playwright/headless Chromium (the File System Access
  // API's native picker cannot be automated the same way).
  await page.addInitScript(() => {
    // @ts-expect-error -- intentionally removing a browser API for testing
    delete window.showOpenFilePicker
  })
})

async function openFixture(page: import('@playwright/test').Page, numPages = 3) {
  const dir = path.join(os.tmpdir(), `pdf-studio-e2e-${Date.now()}`)
  const filePath = await makeFixturePdf(dir, numPages)
  await page.goto('/')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByText(/PDF hier ablegen|klicken zum Öffnen/).first().click(),
  ])
  await chooser.setFiles(filePath)
  await page.waitForTimeout(1000)
  return filePath
}

test('opens a PDF and renders its pages with correct page count', async ({ page }) => {
  await openFixture(page, 3)
  await expect(page.getByText('Testseite 1')).toBeVisible()
  await expect(page.locator('input[type="number"]').first()).toHaveValue('1')
  await expect(page.getByText('/ 3')).toBeVisible()
})

test('search finds all occurrences across pages', async ({ page }) => {
  await openFixture(page, 3)
  await page.keyboard.press('Control+f')
  await page.getByPlaceholder('Im Dokument suchen…').fill('Beispieltext')
  await expect(page.getByText('1/3')).toBeVisible({ timeout: 5000 })
})

test('drawing a rectangle annotation marks the document dirty and undo restores it', async ({ page }) => {
  await openFixture(page, 1)
  const tab = page.locator('text=fixture.pdf').first()
  await expect(tab).toBeVisible()

  await page.getByTitle('Rechteck').click()
  const pageEl = page.locator('.page').first()
  const box = (await pageEl.boundingBox())!
  await page.mouse.move(box.x + 60, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 220, box.y + 160, { steps: 5 })
  await page.mouse.up()

  // dirty indicator (a small dot) should appear next to the tab title
  await expect(page.locator('.rounded-full').first()).toBeVisible()

  await page.getByTitle('Rückgängig (Ctrl+Z)').click();
  // undo button should now be disabled again since the only edit was undone
  await expect(page.getByTitle('Rückgängig (Ctrl+Z)')).toBeDisabled()
})

test('saving a modified document triggers a larger download than the original', async ({ page }) => {
  const originalPath = await (async () => {
    const dir = path.join(os.tmpdir(), `pdf-studio-e2e-save-${Date.now()}`)
    return makeFixturePdf(dir, 1)
  })()
  const fs = await import('node:fs')
  const originalSize = fs.statSync(originalPath).size

  await page.goto('/')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByText(/PDF hier ablegen|klicken zum Öffnen/).first().click(),
  ])
  await chooser.setFiles(originalPath)
  await page.waitForTimeout(1000)

  await page.getByTitle('Rechteck').click()
  const pageEl = page.locator('.page').first()
  const box = (await pageEl.boundingBox())!
  await page.mouse.move(box.x + 60, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 220, box.y + 160, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(200)

  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Control+s')
  const download = await downloadPromise
  const savedPath = path.join(os.tmpdir(), `pdf-studio-e2e-saved-${Date.now()}.pdf`)
  await download.saveAs(savedPath)
  const savedSize = fs.statSync(savedPath).size

  expect(savedSize).toBeGreaterThan(originalSize)
})
