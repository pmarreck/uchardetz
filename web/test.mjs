import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { detector } from './detector.mjs'

const [binary, cli] = process.argv.slice(2)
const detect = await detector(readFileSync(binary))
const files = JSON.parse(readFileSync(new URL('fixtures.json', import.meta.url)))
for (const file of files) {
  const input = Buffer.from([file.bom, ...file.groups].join(' ').replaceAll(' ', ''), 'hex')
  const encoding = { latin: 'latin1', bom: 'utf-16le' }[file.name] || 'utf-8'
  assert.equal(new TextDecoder(encoding, { fatal: true }).decode(input), file.text)
  for (let n = 1; n <= input.length; n++) {
    const bytes = input.subarray(0, n)
    const expected = execFileSync(cli, { input: bytes, encoding: 'utf8', env: { LC_ALL: 'C' } }).trim()
    assert.equal(detect(bytes), expected, file.name + ' at byte ' + n)
  }
  console.log(file.name, input.toString('hex'), detect(input))
}
