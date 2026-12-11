import { describe, expect, it } from 'vitest'
import { PDF_PAGES_LOADER, PDF_WORKER_URL } from './pdfPagesConstants'

describe('the PDF page viewer’s pdf.js', () => {
  it('runs on the worker bundled with the app', () => {
    expect(PDF_WORKER_URL).toMatch(/pdfjs-dist\/build\/pdf\.worker\.min\.mjs$/)
  })

  it('loads pages through it', () => {
    expect(PDF_PAGES_LOADER).toBeTypeOf('function')
  })
})
