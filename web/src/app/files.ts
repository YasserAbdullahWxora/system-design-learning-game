/* Browser file adapters: save a text file, read a picked one. The only place that touches Blob / FileReader. */

/** Download `text` as a file named `name`. */
export function downloadText(name: string, text: string, type = 'application/json') {
  downloadBlob(name, new Blob([text], { type }))
}

/** Download a Blob (a PNG, a PDF…) as a file named `name`. */
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** The text of a file the user picked in an <input type="file">. */
export const readText = (file: File): Promise<string> => file.text()

/** `system-design-2026-12-09.json` */
export const datedName = (base: string, ext: string, d = new Date()) =>
  `${base}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.${ext}`
