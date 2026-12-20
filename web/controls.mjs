// A bounded line editor for a fixed set of in-memory files. No shell parsing.
async function mountPrompt({ files, select, prompt, reset, presets, tty }) {
  await GhosttyWeb.init()
  const term = new GhosttyWeb.Terminal({
    cols: 28, rows: 5, fontFamily: '"Berkeley Mono",monospace', fontSize: 15,
    cursorStyle: 'block',
    theme: { background: '#193549', foreground: '#ffffff', yellow: '#ffc600', cursor: '#a5ffde' },
  })
  tty.hidden = false
  // ghostty-web 0.4 focuses on open and again on the next timer tick.
  tty.inert = true
  term.open(tty)
  await new Promise(resolve => setTimeout(resolve, 0))
  tty.inert = false
  const fit = () => term.resize(Math.max(22, Math.floor(tty.clientWidth / 10)), 5)
  fit()
  new ResizeObserver(fit).observe(tty)
  const input = tty.querySelector('textarea')
  input?.setAttribute('aria-label', 'Sample name and optional byte count')
  input?.setAttribute('aria-describedby', 'help')
  // Ghostty accepts input on both the editable host and its textarea.
  const syncCursor = () => {
    term.options.cursorBlink = document.hasFocus() && tty.contains(document.activeElement)
  }
  tty.addEventListener('focusin', syncCursor)
  tty.addEventListener('focusout', syncCursor)
  window.addEventListener('focus', syncCursor)
  window.addEventListener('blur', syncCursor)
  syncCursor()
  let line = ''
  function redraw(message, result = '') {
    line = ''
    term.write('\x1b[2J\x1b[H')
    term.writeln(message)
    if (result) term.writeln('\x1b[38;2;165;255;222m' + result + '\x1b[0m')
    term.write('\x1b[33m' + prompt + ' > \x1b[0m')
  }
  function choose(name, n = files.get(name)?.length) {
    const bytes = files.get(name)
    if (!bytes) return redraw('Choose a listed file.')
    if (!Number.isInteger(n) || n < 1 || n > bytes.length)
      return redraw('Byte count 1 to ' + bytes.length)
    const result = select(name, bytes.slice(0, n))
    redraw(name + ' · ' + n + '/' + bytes.length + ' bytes', result)
  }
  term.onData(data => {
    if (data.startsWith('\x1b')) return
    for (const c of data.slice(0, 24)) {
      if (c === '\r' || c === '\n') {
        const [name, size, extra] = line.trim().split(/ +/)
        if (extra) redraw('Use name and count.')
        else choose(name, size === undefined ? undefined : Number(size))
        break
      }
      if ((c === '\x7f' || c === '\b') && line) {
        line = line.slice(0, -1)
        term.write('\b \b')
      } else if (/^[a-z0-9 ]$/i.test(c) && line.length < 14) {
        line += c.toLowerCase()
        term.write(c.toLowerCase())
      }
    }
  })
  const initial = files.keys().next().value
  choose(initial)
  for (const button of presets) {
    button.disabled = false
    button.onclick = () => choose(button.dataset.name)
  }
  reset.disabled = false
  reset.onclick = () => choose(initial)
  if (matchMedia('(min-width: 901px)').matches && !matchMedia('(pointer: coarse)').matches &&
      document.activeElement === document.body && !location.hash)
    input?.focus({ preventScroll: true })
  return choose
}
