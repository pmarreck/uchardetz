import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

const [markdown, binary, out, cli] = process.argv.slice(2)
const read = path => fs.readFileSync(path, 'utf8')
const local = name => read(new URL(name, import.meta.url))
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c')
const html = input => execFileSync('pandoc', ['-f', 'gfm', '-t', 'html5', '--wrap=none'], { input, encoding: 'utf8' })
const fill = (source, parts) => source.replace(/@@([A-Z]+)@@/g, (_, name) => {
  if (!(name in parts)) throw Error('Missing ' + name)
  return parts[name]
})
const repo = 'https://github.com/pmarreck/uchardetz'
const url = 'https://pmarreck.github.io/uchardetz/README.html'
const md = read(markdown)
const [, lead, example, note] = md.split('\n\n')
const build = md.slice(md.indexOf('## Build and run'), md.indexOf('## Link from Zig'))
if (!example.startsWith('```console') || !note || !build) throw Error('Missing README sections')
const samples = JSON.parse(local('fixtures.json')).map(file => {
  const chars = Array.from(file.text)
  const groups = [...file.groups]
  if (file.bom) {
    chars.unshift('BOM')
    groups.unshift(file.bom)
  }
  const hex = groups.join(' ')
  const input = Buffer.from(hex.replaceAll(' ', ''), 'hex')
  const guess = execFileSync(cli, { input, encoding: 'utf8', env: { LC_ALL: 'C' } }).trim()
  const glyphs = groups.map((group, i) => {
    const heading = chars[i] === 'BOM' ? '<small>BOM</small>' : escape(chars[i])
    const bytes = group.split(' ').map(b => '<span>' + escape(b) + '</span>').join('')
    return '<div class="glyph' + (group.length > 2 ? ' multi' : '') + '">' + heading +
      '<div class="hex">' + bytes + '</div></div>'
  }).join('')
  return { ...file, hex, glyphs, guess, size: input.length }
})
const first = samples[0]
if (!example.endsWith('\n' + first.guess + '\n```')) throw Error('Stale console result')
const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#193549"/><path fill="#a5ffde" d="M6 8h5v20H6zM15 8h5v20h-5z"/><path fill="#ff9865" d="M24 8h6v8h-6zM24 20h6v8h-6z"/></svg>'
const card = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
  '<rect width="1200" height="630" fill="#193549"/><g font-family="DejaVu Sans Mono" text-anchor="middle" fill="#fff">' +
  '<text x="600" y="150" font-size="60">uchardetz</text><text x="600" y="337" font-size="126" fill="#ffcf83">' +
  first.hex + '</text><text x="600" y="496" font-size="80" fill="#a5ffde">' +
  first.text + ' → ' + first.guess + '</text></g></svg>'
for (const [name, input] of Object.entries({ icon, card }))
  execFileSync('rsvg-convert', ['-o', out + '/' + name + '.png'], { input })

const page = fill(local('page.html'), {
  TITLE: 'uchardetz · Detect a text encoding',
  DESCRIPTION: lead.split('. ')[0] + '. Compare sample bytes and run the detector locally.',
  REPO: repo, URL: url, CARD: new URL('card.png', url).href,
  ICON: fs.readFileSync(out + '/icon.png').toString('base64'),
  ALT: 'uchardetz · ' + first.hex + ' · ' + first.text + ' in ' + first.guess,
  META: json({ schema: 1, kind: 'guide', language: 'en', title: 'uchardetz', sources: [repo + '/blob/yolo/README.md', repo + '/blob/yolo/web/fixtures.json'] }),
  CSS: local('style.css'), LEAD: html(lead), CONSOLE: html(example), NOTE: html(note), BUILD: html(build),
  FIRST: first.text + ' · ' + first.hex, POSITION: first.size + ' / ' + first.size, SIZE: first.size,
  GLYPHS: first.glyphs, GUESS: first.guess, HINT: escape(first.hint),
  PRESETS: samples.map(s => '<button disabled data-name="' + s.name + '" aria-pressed="' + (s === first) + '">' + escape(s.label) + '</button>').join('\n'),
  ROWS: samples.map(s => '<tr>' + [s.name, s.text, s.hex, s.guess].map(v => '<td>' + escape(v) + '</td>').join('') + '</tr>').join('\n'),
  LICENSE: escape(read('notices')), GHOSTTY: read('package/dist/ghostty-web.umd.cjs'),
  DETECTOR: local('detector.mjs'), CONTROLS: local('controls.mjs'),
  APP: fill(local('app.mjs'), { FILES: json(samples), WASM: fs.readFileSync(binary).toString('base64') }),
})
fs.writeFileSync(out + '/README.html', page)
fs.writeFileSync(out + '/index.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>uchardetz</title><meta http-equiv="refresh" content="0;url=README.html"><a href="README.html">Open uchardetz</a></html>')
fs.writeFileSync(out + '/.nojekyll', '')
