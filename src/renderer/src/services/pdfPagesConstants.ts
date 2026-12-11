import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { pdfjsPagesLoader } from 'thefactory-ui/web'

/** pdf.js's worker, bundled with the app from the copy `thefactory-ui` uses. */
export const PDF_WORKER_URL: string = pdfWorkerUrl

/** How the PDF page viewer loads a PDF: pdf.js on {@link PDF_WORKER_URL}. */
export const PDF_PAGES_LOADER = pdfjsPagesLoader(PDF_WORKER_URL)
