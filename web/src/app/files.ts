/* Browser file adapters: save a file (the board's SVG, PNG, PDF). The only place that touches Blob. */

/** Download `text` as a file named `name`. */
export function downloadText(name: string, text: string, type: string) {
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
