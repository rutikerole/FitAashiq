// @vitest-environment node
// The food build's own logic, on small synthetic sources (the real datasets are never committed).
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, test } from 'vitest'
import {
  cookFirstPortions,
  findModifier,
  ingredientFrom,
  modifierMl,
  resolvePortion,
  solidsYield,
  tagsFor,
  yieldsFrom,
} from './build.ts'
import type { IngredientSpec } from './ingredients.ts'
import { NIN_REFERENCE, type SourceRow } from './sources.ts'
import { parseCsv, readSheet, readZip, zipEntry } from './zip.ts'

function row(key: string, over: Partial<SourceRow> = {}): SourceRow {
  return {
    key,
    desc: 'Lentils, pink or red, raw',
    water: 8,
    kcal: 358,
    protein: 23.9,
    fat: 2.2,
    carbs: 52.3,
    carbsByDifference: 63.1,
    fibre: 10.8,
    energyFrom: '1008',
    portions: new Map([['cup', 192]]),
    ...over,
  }
}

function spec(over: Partial<IngredientSpec> = {}): IngredientSpec {
  return {
    id: 'masoor-dal',
    name: 'Masoor dal',
    aliases: ['masoor', 'masur', 'lal dal'],
    src: 'sr:174284',
    desc: 'Lentils, pink or red, raw',
    cls: 'plant',
    portions: [{ u: 'katori', usda: 'cup' }],
    ...over,
  }
}

describe('diet tags from an ingredient class', () => {
  test('patterns each class fits', () => {
    expect(tagsFor('plant')).toEqual(['veg', 'egg', 'nonveg', 'vegan', 'jain'])
    expect(tagsFor('root', true)).toEqual(['veg', 'egg', 'nonveg', 'vegan', 'vrat'])
    expect(tagsFor('fungus')).not.toContain('jain')
    expect(tagsFor('dairy', true)).toEqual(['veg', 'egg', 'nonveg', 'jain', 'vrat'])
    expect(tagsFor('honey')).toEqual(['veg', 'egg', 'nonveg'])
    expect(tagsFor('egg', true)).toEqual(['egg', 'nonveg']) // never vrat
    expect(tagsFor('meat', true)).toEqual(['nonveg'])
  })
})

describe('household measures from USDA portions', () => {
  test('volume words become ml', () => {
    expect(modifierMl('cup')).toBeCloseTo(236.6, 1)
    expect(modifierMl('cup (8 fl oz)')).toBeCloseTo(236.6, 1)
    expect(modifierMl('tbsp')).toBeCloseTo(14.8, 1)
    expect(modifierMl('tablespoon')).toBeCloseTo(14.8, 1)
    expect(modifierMl('tsp, ground')).toBeCloseTo(4.9, 1)
    expect(modifierMl('fl oz')).toBeCloseTo(29.6, 1)
    expect(modifierMl('large')).toBeUndefined()
  })

  test('a measure is found by name or by a unique prefix, never by a guess', () => {
    const m = new Map([
      ['cup, chopped', 160],
      ['cup, sliced', 115],
      ['medium (2-1/2" dia)', 110],
    ])
    expect(findModifier(m, 'Medium (2-1/2" dia)')).toEqual(['medium (2-1/2" dia)', 110])
    expect(findModifier(m, 'medium')).toEqual(['medium (2-1/2" dia)', 110])
    expect(() => findModifier(m, 'cup')).toThrow(/no unique/)
    expect(() => findModifier(new Map(), 'cup')).toThrow(/none/)
  })

  test('a katori takes the food’s own density: lentils 192 g a cup → 162 g a katori', () => {
    expect(resolvePortion({ u: 'katori', usda: 'cup' }, row('sr:1'))).toEqual({
      unit: 'katori',
      grams: 162,
      label: '1 katori (200 ml)',
    })
    // A spoon can be sized from any volume measure the source gives.
    expect(resolvePortion({ u: 'tbsp', usda: 'tbsp' }, row('sr:1')).grams).toBe(12)
    expect(
      resolvePortion(
        { u: 'piece', usda: 'large', label: '1 anda' },
        row('sr:1', { portions: new Map([['large', 50]]) }),
      ),
    ).toEqual({ unit: 'piece', grams: 50, label: '1 anda' })
    expect(resolvePortion({ u: 'katori', d: 1 }, row('sr:1')).grams).toBe(200)
    expect(resolvePortion({ u: 'g', g: 100, label: '100 g' }, row('sr:1')).grams).toBe(100)
    expect(() =>
      resolvePortion(
        { u: 'katori', usda: 'large' },
        row('sr:1', { portions: new Map([['large', 50]]) }),
      ),
    ).toThrow(/not a volume/)
    expect(() => resolvePortion({ u: 'piece', usda: 'large', label: 'x' }, row('sr:1'))).toThrow()
  })
})

describe('an ingredient from its source row', () => {
  test('a USDA row: values, tags, refs and provenance', () => {
    const { food, prov } = ingredientFrom(spec(), new Map([['sr:174284', row('sr:174284')]]))
    expect(food).toMatchObject({
      id: 'masoor-dal',
      kind: 'ingredient',
      state: 'raw',
      source: 'usda',
      refs: ['fdc:174284'],
      per100: { kcal: 358, protein: 23.9, carbs: 52.3, fat: 2.2, fibre: 10.8 },
      tags: ['veg', 'egg', 'nonveg', 'vegan', 'jain'],
    })
    expect(prov).toMatchObject({ id: 'masoor-dal', src: 'sr:174284', energyFrom: '1008', water: 8 })
  })

  test('the description must match exactly, so an id cannot drift to another food', () => {
    expect(() =>
      ingredientFrom(spec(), new Map([['sr:174284', row('sr:174284', { desc: 'Lentils, raw' })]])),
    ).toThrow(/expected/)
    expect(() => ingredientFrom(spec(), new Map())).toThrow(/no source row/)
  })

  test('a CoFID row that cites NIN is refused', () => {
    const nin = row('cofid:13-999', {
      reference: 'Gopalan C et al. Nutritive Value of Indian Foods, NIN, 1989',
    })
    expect(NIN_REFERENCE.test(nin.reference ?? '')).toBe(true)
    expect(() =>
      ingredientFrom(spec({ src: 'cofid:13-999' }), new Map([['cofid:13-999', nin]])),
    ).toThrow(/cites NIN/)
    const ok = row('cofid:12-495', { reference: 'LGC, Nutrient analysis of cheese, 1999' })
    const { food } = ingredientFrom(
      spec({ src: 'cofid:12-495', cls: 'dairy' }),
      new Map([['cofid:12-495', ok]]),
    )
    expect(food.source).toBe('cofid')
    expect(food.refs).toEqual(['cofid:12-495'])
  })

  test('an imputed fibre is documented in refs and taken out of USDA carbohydrate', () => {
    const noFibre = row('sr:172425', { fibre: undefined, carbs: 61.5, carbsByDifference: 61.5 })
    const donor = row('sr:173758', { fibre: 10.6 })
    const { food, prov } = ingredientFrom(
      spec({ src: 'sr:172425', fibreFrom: 'sr:173758' }),
      new Map([
        ['sr:172425', noFibre],
        ['sr:173758', donor],
      ]),
    )
    expect(food.per100.fibre).toBe(10.6)
    expect(food.per100.carbs).toBe(50.9)
    expect(food.refs).toEqual(['fdc:172425', 'fdc:173758'])
    expect(prov.fibreFrom).toBe('sr:173758')
    expect(() =>
      ingredientFrom(
        spec({ fibreFrom: 'sr:173758' }),
        new Map([
          ['sr:174284', row('sr:174284')],
          ['sr:173758', donor],
        ]),
      ),
    ).toThrow(/drop fibreFrom/)
    expect(() =>
      ingredientFrom(
        spec({ src: 'sr:172425', fibreFrom: 'sr:1' }),
        new Map([
          ['sr:172425', noFibre],
          ['sr:1', row('sr:1', { fibre: undefined })],
        ]),
      ),
    ).toThrow(/no fibre either/)
  })

  test('missing fibre: zero for animal foods, an error for plants', () => {
    const egg = row('ff:1', { desc: 'Egg', fibre: undefined })
    expect(
      ingredientFrom(spec({ src: 'ff:1', desc: 'Egg', cls: 'egg' }), new Map([['ff:1', egg]])).food
        .per100.fibre,
    ).toBe(0)
    expect(() =>
      ingredientFrom(spec({ src: 'ff:1', desc: 'Egg' }), new Map([['ff:1', egg]])),
    ).toThrow(/set fibreFrom/)
    const noEnergy = row('sr:174284', { kcal: undefined })
    expect(() => ingredientFrom(spec(), new Map([['sr:174284', noEnergy]]))).toThrow(/lacks energy/)
  })

  test('a proxy is labelled proxy, keeps its note and state', () => {
    const { food, prov } = ingredientFrom(
      spec({ proxy: 'stands in for ragi', note: 'n', state: 'cooked' }),
      new Map([['sr:174284', row('sr:174284')]]),
    )
    expect(food.source).toBe('proxy')
    expect(food.state).toBe('cooked')
    expect(prov.proxy).toBe('stands in for ragi')
    expect(prov.note).toBe('n')
  })
})

describe('the raw rule in the build', () => {
  const cook = { g: 30, label: '30 g kacchi masoor dal (sukhi)' }

  test('raw grams first, then katoris relabelled kaccha / sukha', () => {
    const portions = cookFirstPortions(
      spec({ name: 'Masoor dal (kacchi, sukhi)', cook }),
      row('sr:174284'),
    )
    expect(portions).toEqual([
      { unit: 'g', grams: 30, label: '30 g kacchi masoor dal (sukhi)' },
      { unit: 'katori', grams: 162, label: '1 katori kaccha / sukha (200 ml)' },
    ])
  })

  test('a cook-first item must say kaccha and may not keep a piece portion', () => {
    expect(() => cookFirstPortions(spec({ cook }), row('sr:1'))).toThrow(/name must say kaccha/)
    expect(() =>
      cookFirstPortions(
        spec({ name: 'Dal (kacchi)', cook: { g: 30, label: '30 g' } }),
        row('sr:1'),
      ),
    ).toThrow(/gram portion must say kaccha/)
    expect(() =>
      cookFirstPortions(
        spec({ name: 'Dal (kacchi)', cook, portions: [{ u: 'piece', g: 5, label: 'x' }] }),
        row('sr:1'),
      ),
    ).toThrow(/by weight or volume/)
  })
})

describe('yields by solids balance', () => {
  test('rice: 11.62% water raw → 68.44% cooked is ×2.80', () => {
    expect(solidsYield(11.62, 68.44)).toBeCloseTo(2.8, 2)
  })

  test('every pair must exist with a water value', () => {
    expect(() => yieldsFrom(new Map())).toThrow(/no water/)
  })
})

describe('reading the downloaded files', () => {
  test('CSV: quoted fields, doubled quotes, commas and both line endings', () => {
    expect(parseCsv('"a","b ""x"", y"\r\n"1",2\n3')).toEqual([['a', 'b "x", y'], ['1', '2'], ['3']])
  })

  test('ZIP: stored and deflated entries; XLSX: a sheet by its tab name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'k1-'))
    const zipPath = join(dir, 'a.zip')
    writeFileSync(zipPath, makeZip({ 'x/food.csv': '"1","dal"\n', 'y.txt': 'hello' }))
    const zip = readZip(zipPath)
    expect(zipEntry(zip, '/food.csv')).toBe('"1","dal"\n')
    expect(zipEntry(zip, 'y.txt')).toBe('hello')
    expect(() => zipEntry(zip, 'nope')).toThrow(/no nope/)
    const notZip = join(dir, 'b.zip')
    writeFileSync(notZip, 'not a zip at all, just some text that is long enough')
    expect(() => readZip(notZip)).toThrow(/not a zip/)

    const xlsx = join(dir, 'c.xlsx')
    writeFileSync(
      xlsx,
      makeZip({
        'xl/workbook.xml':
          '<workbook><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="1.3 Proximates" sheetId="2" r:id="rId2"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels':
          '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
        'xl/sharedStrings.xml':
          '<sst><si><t>Food Code</t></si><si><r><t>Cheese, </t></r><r><t>Paneer</t></r></si></sst>',
        'xl/worksheets/sheet1.xml':
          '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData>',
        'xl/worksheets/sheet2.xml':
          '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>A &amp; B</t></is></c></row><row r="2"><c r="A2"><v>26.0</v></c><c r="B2" t="s"><v>1</v></c><c r="AA2"/></row></sheetData>',
      }),
    )
    expect(readSheet(xlsx, '1.3 Proximates')).toEqual([
      ['Food Code', '', 'A & B'],
      ['26.0', 'Cheese, Paneer', ...Array<string>(25).fill('')],
    ])
    expect(() => readSheet(xlsx, 'Missing')).toThrow(/no sheet/)
  })
})

/** A minimal ZIP writer for the tests: the first entry stored, the rest deflated. */
function makeZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  Object.entries(files).forEach(([name, text], i) => {
    const raw = Buffer.from(text)
    const method = i === 0 ? 0 : 8
    const data = method === 0 ? raw : deflateRawSync(raw)
    const nameBuf = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(method, 8)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    locals.push(local, nameBuf, data)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(method, 10)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(central, nameBuf)
    offset += 30 + nameBuf.length + data.length
  })
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}
