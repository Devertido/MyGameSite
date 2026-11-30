import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { chooseRandomElfParts, createElfName, displayElfNameEntry, elfNameOriginal,
  elfNameVariants, getElfNameParts, transliterateElfName } from '../src/domain/elfNames.ts'
import { mergeNameEntries, parseNameLibrary } from '../src/domain/nameLibrary.ts'

const catalog = JSON.parse(readFileSync(new URL('../src/data/nameCatalog.json', import.meta.url), 'utf8')).entries
const { prefixes, suffixes } = getElfNameParts(catalog)

test('The complete elf source produces clean selectable variants while retaining every source and meaning', () => {
  const source = catalog.filter(entry => entry.people === 'Эльфы' && ['prefix', 'suffix'].includes(entry.kind))
  assert.equal(source.filter(entry => entry.kind === 'prefix').length, 100)
  assert.equal(source.filter(entry => entry.kind === 'suffix').length, 100)
  assert.equal(prefixes.length, 102)
  assert.equal(suffixes.length, 242)
  assert.equal(new Set([...prefixes, ...suffixes].map(part => part.id)).size, prefixes.length + suffixes.length)
  for (const entry of source) {
    const variants = elfNameVariants(entry)
    assert.ok(variants.length > 0, entry.name)
    for (const part of variants) {
      assert.match(part.original, /^[a-z]+$/iu)
      assert.match(part.name, /^[а-яё]+$/iu)
      assert.equal(part.source, entry.name)
      assert.equal(part.meaning, entry.note)
      assert.equal(part.kind, entry.kind)
    }
  }
})

test('Slashes, parentheses and semicolons describe separate alternatives rather than literal name characters', () => {
  const entry = catalog.find(value => value.name === '-al / -ala (-la; -lae; -llae)')
  assert.deepEqual(elfNameVariants(entry).map(part => part.original), ['al', 'ala', 'la', 'lae', 'llae'])
  assert.deepEqual(elfNameVariants(catalog.find(value => value.name === 'Rhy (Ry)')).map(part => part.original), ['Rhy', 'Ry'])
  assert.deepEqual(elfNameVariants(catalog.find(value => value.name === '-on/onna')).map(part => part.original), ['on', 'onna'])
  assert.equal(displayElfNameEntry(entry), 'аль / ала / ла / лаэ / ллаэ')
  assert.deepEqual(elfNameVariants({ name: 'Ael', people: 'Люди', kind: 'prefix' }), [])
  assert.throws(() => elfNameVariants({ name: '(-)', people: 'Эльфы', kind: 'suffix' }))
  assert.throws(() => elfNameVariants({ name: 'Ael+Aer', people: 'Эльфы', kind: 'prefix' }))
})

test('Project Cyrillic spelling handles agreed sounds and preserves names outside the elf parts', () => {
  for (const [original, expected] of [
    ['Ael', 'Аэль'], ['Thar', 'Тар'], ['Phar', 'Фар'], ['Sha', 'Ша'], ['Quis', 'Квис'],
  ]) assert.equal(transliterateElfName(original), expected)
  assert.equal(transliterateElfName('Альрик'), 'Альрик')
  assert.equal(displayElfNameEntry({ name: 'Альрик', people: 'Люди', kind: 'given' }), 'Альрик')
  assert.equal(displayElfNameEntry({ name: 'Robert', people: 'Люди', kind: 'given' }), 'Robert')
  assert.equal(displayElfNameEntry({ name: 'Лун', people: 'Эльфы', kind: 'prefix' }), 'Лун')
  assert.equal(displayElfNameEntry({ name: 'Аль+riel', people: 'Эльфы', kind: 'suffix' }), 'Аль+riel')
  assert.throws(() => getElfNameParts([{ name: 'Лун', people: 'Эльфы', kind: 'prefix' }]))
  const mixed = prefixes.find(part => part.source === 'Arм')
  assert.equal(mixed.original, 'Arm')
  assert.equal(mixed.name, 'Арм')
  assert.equal(mixed.source, 'Arм')
  assert.equal(prefixes.find(part => part.source === 'Gael').meaning, 'pegasus')
})

test('Every selectable pair produces one nonempty Cyrillic name and an original without source punctuation', () => {
  for (const prefix of prefixes) for (const suffix of suffixes) {
    const entry = createElfName(prefix, suffix)
    assert.match(entry.name, /^[А-ЯЁ][а-яё]+$/u)
    assert.match(elfNameOriginal(prefix, suffix), /^[A-Z][a-z]+$/u)
    assert.equal(entry.people, 'Эльфы')
    assert.equal(entry.kind, 'given')
    assert.equal(entry.gender, undefined)
  }
  assert.throws(() => createElfName(suffixes[0], prefixes[0]))
})

test('Random selection uses only the supplied source variants and rejects missing or invalid selections', () => {
  const first = chooseRandomElfParts(prefixes, suffixes, () => 0)
  assert.equal(first.prefix, prefixes[0])
  assert.equal(first.suffix, suffixes[0])
  const last = chooseRandomElfParts(prefixes, suffixes, () => 1)
  assert.equal(last.prefix, prefixes.at(-1))
  assert.equal(last.suffix, suffixes.at(-1))
  for (let index = 0; index < 100; index++) {
    const pair = chooseRandomElfParts(prefixes, suffixes, () => index / 100)
    assert.ok(prefixes.includes(pair.prefix))
    assert.ok(suffixes.includes(pair.suffix))
  }
  assert.throws(() => chooseRandomElfParts([], suffixes))
  assert.throws(() => chooseRandomElfParts(prefixes, [], () => 0))
  assert.throws(() => chooseRandomElfParts(prefixes, suffixes, () => Number.NaN))
})

test('Saving a generated name preserves the original spelling, raw source variants and both source meanings', () => {
  const before = JSON.stringify(catalog)
  const prefix = prefixes.find(part => part.source === 'Arм')
  const suffix = suffixes.find(part => part.original === 'lae' && part.source === '-al / -ala (-la; -lae; -llae)')
  const entry = createElfName(prefix, suffix)
  assert.equal(entry.name, 'Армлаэ')
  assert.equal(elfNameOriginal(prefix, suffix), 'Armlae')
  assert.equal(entry.note, 'Латиница: Armlae\nArм — серебро, серебрянный\n-al / -ala (-la; -lae; -llae) — гармония')
  const entries = mergeNameEntries([{ name: 'Альрик' }], [entry]).entries
  assert.deepEqual(parseNameLibrary(JSON.stringify({ version: 2, entries })).entries, entries)
  assert.equal(JSON.stringify(catalog), before)
})
