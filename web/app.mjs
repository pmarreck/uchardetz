const q = selector => document.querySelector(selector)
const files = new Map()
const samples = new Map()
for (const sample of @@FILES@@) {
  samples.set(sample.name, sample)
  files.set(sample.name, Uint8Array.from(sample.hex.split(' '), x => parseInt(x, 16)))
}

async function start() {
  q('#help').hidden = false
  const detect = await detector(Uint8Array.from(atob('@@WASM@@'), c => c.charCodeAt(0)))
  const presets = document.querySelectorAll('[data-name]')
  const range = q('#count')
  let current
  function select(name, bytes) {
    const sample = samples.get(name)
    const total = files.get(name).length
    const result = detect(bytes)
    current = name
    for (const button of presets) button.setAttribute('aria-pressed', button.dataset.name === name)
    range.max = total
    range.value = bytes.length
    q('#position').textContent = bytes.length + ' / ' + total
    q('#glyphs').innerHTML = sample.glyphs
    q('#glyphs').querySelectorAll('.hex span').forEach((el, i) => el.classList.toggle('cut', i >= bytes.length))
    q('#description').textContent = sample.text + ' · ' + sample.hex.split(' ').slice(0, bytes.length).join(' ')
    q('#guess').textContent = result
    q('#hint').textContent = bytes.length === total ? sample.hint :
      'Only the first ' + bytes.length + (bytes.length === 1 ? ' byte is' : ' bytes are') +
      ' included. Crossed-out bytes are skipped. The letters show the original sample.'
    return result
  }
  const choose = await mountPrompt({
    files, select, presets, prompt: 'file', reset: q('#reset'), tty: q('#tty'),
  })
  range.disabled = false
  range.oninput = () => choose(current, range.valueAsNumber)
  q('#fallback').hidden = true
  q('#state').textContent = 'Local WASM'
}
start().catch(error => {
  console.error(error)
  q('#tty').hidden = true
  q('#help').textContent = 'Interactive mode is unavailable. See the full samples and native results below.'
})
