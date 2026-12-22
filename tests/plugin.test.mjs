// Charge desktop/plugin.js hors de Hermes (imports remplacés par des bouchons) et teste ses fonctions.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const source = readFileSync(new URL('desktop/plugin.js', root), 'utf8')
const importRe = /^import \{([^}]*)\} from '([^']+)'$/gm
const imports = [...source.matchAll(importRe)].map(([, names, from]) => ({
  from,
  names: names.split(',').map(name => name.trim()).filter(Boolean)
}))

const stubs = imports
  .flatMap(({ names }) => names)
  .map(name => `const ${name} = ${name === 'atom' ? '() => ({ get() {}, set() {} })' : '() => null'}`)
  .join('\n')
const helpers = 'STRINGS, clip, draftFromMarkdown, readField, slug, split, writeField, errorText'
const code = `${stubs}\n${source.replace(importRe, '')}\nexport { ${helpers} }`
const plugin = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const { STRINGS, clip, draftFromMarkdown, readField, slug, split, writeField, errorText } = plugin
const field = (text, key) => readField(split(text).head, key)

test("l'id du plugin est le nom du dépôt", () => {
  assert.equal(plugin.default.id, 'hermes-skill-editor')
})

test('seuls les modules autorisés par Hermes sont importés', () => {
  assert.deepEqual([...new Set(imports.map(i => i.from))].sort(), ['@hermes/plugin-sdk', 'react', 'react/jsx-runtime'])
})

const contract = new URL('.hermes-contract/', root)
test('le SDK de Hermes exporte tout ce que le plugin importe', { skip: !existsSync(contract) }, () => {
  const sdk = ['index.ts', 'areas.ts'].map(f => readFileSync(new URL(f, contract), 'utf8')).join('\n')
  const exported = new Set()
  for (const [, names] of sdk.matchAll(/export \{([^}]*)\}/g)) {
    for (const name of names.split(',')) exported.add(name.trim().split(/\s+as\s+/).pop())
  }
  for (const [, name] of sdk.matchAll(/export (?:const|function|\* as) (\w+)/g)) exported.add(name)
  const missing = imports.find(i => i.from === '@hermes/plugin-sdk').names.filter(name => !exported.has(name))
  assert.deepEqual(missing, [])
})

test('le français et l’anglais ont les mêmes textes', () => {
  assert.deepEqual(Object.keys(STRINGS.fr).sort(), Object.keys(STRINGS.en).sort())
})

test('un Markdown sans en-tête en reçoit un', () => {
  const draft = draftFromMarkdown('\uFEFF# Titre\r\n\r\nFait : ceci.\r\n', 'Veille Été.md')
  assert.equal(field(draft, 'name'), 'veille-ete')
  assert.equal(field(draft, 'description'), 'Fait : ceci.')
  assert.ok(!draft.includes('\r'))
})

test('SKILL.md sans en-tête prend le nom de son titre', () => {
  assert.equal(field(draftFromMarkdown('# Mon Rapport\n\nTexte.', 'SKILL.md'), 'name'), 'mon-rapport')
})

test('un en-tête complet est gardé tel quel', () => {
  const text = '---\nname: a-b\ndescription: >\n  Sur deux\n  lignes.\nmetadata:\n  name: autre\n---\n\nCorps\n'
  assert.equal(draftFromMarkdown(text, 'x.md'), text)
  assert.equal(field(text, 'description'), 'Sur deux lignes.')
})

test('modifier un champ laisse le reste intact', () => {
  const text = '---\nname: a\ndescription: |\n  Un\n  Deux\nmetadata:\n  name: autre\n---\nCorps\n'
  const next = writeField(text, 'description', 'Il dit : "$& oui"')
  assert.equal(next, '---\nname: a\ndescription: "Il dit : \\"$& oui\\""\nmetadata:\n  name: autre\n---\nCorps\n')
  assert.equal(field(next, 'description'), 'Il dit : "$& oui"')
})

test('un nom que YAML lirait autrement est mis entre guillemets', () => {
  for (const name of ['on', '123', '2026-12-22']) {
    assert.match(writeField('---\nname: a\n---\nx', 'name', name), new RegExp(`name: "${name}"`))
  }
})

test('noms et descriptions respectent les limites', () => {
  assert.equal(slug('  Déjà--Vu !'), 'deja--vu')
  assert.ok(slug('x'.repeat(90)).length <= 64)
  const long = 'Cherche les tendances du jour sur Internet, puis résume-les en cinq points.'
  assert.ok(clip(long, 60).length <= 60)
  assert.equal(clip('court', 60), 'court')
})

test("l'erreur du serveur est lisible", () => {
  assert.equal(errorText(new Error('400: {"detail":"Nom invalide"}')), 'Nom invalide')
  assert.equal(errorText(new Error('réseau')), 'réseau')
})
