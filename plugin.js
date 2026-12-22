/**
 * hermes-skill-editor — create, import and edit skills from the Hermes Webapp / Desktop.
 *
 * Plain ESM, no build step: Hermes loads this file as is. The plugin ships no Python: every write goes
 * through Hermes' own routes (POST /api/skills, PUT /api/skills/content), so validation, locking, the
 * security scan and the prompt-cache reset are the ones Hermes applies itself.
 */
import {
  Badge,
  Button,
  Codicon,
  ConfirmDialog,
  EmptyState,
  GlyphSpinner,
  Input,
  PALETTE_AREA,
  ROUTES_AREA,
  SearchField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SIDEBAR_NAV_AREA,
  Textarea,
  atom,
  cn,
  host,
  queryClient,
  usePluginI18n,
  useQuery,
  useValue
} from '@hermes/plugin-sdk'
import { useEffect, useMemo, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'hermes-skill-editor'
const PATH = '/skill-editor'
const MAX_CHARS = 100_000 // Hermes' own SKILL.md limit
const DEFAULT_DESC_LIMIT = 60 // skills.index_desc_limit when unset
/** Names YAML would read as something else than text: quoted when written. */
const PLAIN_NAME_RE = /^(?!(?:true|false|yes|no|on|off|null|y|n)$)[a-z][a-z0-9._-]*$/
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/

const STRINGS = {
  fr: {
    title: 'Éditeur de skills',
    newSkill: 'Nouveau skill',
    importMd: 'Importer un .md',
    search: 'Rechercher un skill',
    agent: 'Agent',
    filterAll: 'Tous',
    filterMine: 'Mes skills',
    loading: 'Chargement…',
    listError: 'Impossible de charger les skills',
    noMatch: 'Aucun skill trouvé',
    pickTitle: 'Choisissez un skill',
    pickText: 'Sélectionnez un skill à modifier, créez-en un, ou déposez un fichier .md ici.',
    name: 'Nom',
    nameHint: 'Minuscules, chiffres, tirets, points ou « _ » (64 caractères max).',
    category: 'Catégorie (facultatif)',
    description: 'Description',
    descHint: 'C’est ce que l’agent lit pour décider d’utiliser le skill.',
    descTooLong: limit => `Hermes refuse une nouvelle description de plus de ${limit} caractères.`,
    shorten: 'Raccourcir',
    shortenHint: 'Garde le texte complet dans le corps du skill.',
    fullDescription: 'Description complète',
    content: 'Contenu de SKILL.md',
    create: 'Créer le skill',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    revert: 'Annuler les modifications',
    cancel: 'Annuler',
    unsaved: 'Non enregistré',
    created: name => `Skill « ${name} » créé`,
    saved: name => `Skill « ${name} » enregistré`,
    nextSessions: 'Pris en compte dans les nouvelles sessions.',
    discardTitle: 'Abandonner les modifications ?',
    discardText: 'Les modifications non enregistrées seront perdues.',
    discard: 'Abandonner',
    keep: 'Continuer l’édition',
    conflictTitle: 'Ce skill a changé entre-temps',
    conflictText: 'L’agent ou une autre fenêtre l’a modifié depuis son ouverture. Enregistrer remplacera cette version.',
    overwrite: 'Remplacer quand même',
    existsTitle: name => `« ${name} » existe déjà`,
    existsText: '« Mettre à jour » charge le contenu importé dans l’éditeur de ce skill, « Autre nom » crée un second skill. Rien n’est écrit avant « Enregistrer ».',
    update: 'Mettre à jour',
    importAsNew: 'Autre nom',
    importedUpdate: 'Contenu importé : vérifiez, puis enregistrez.',
    notMarkdown: 'Choisissez un fichier .md ou .markdown.',
    tooBig: 'Ce fichier dépasse la limite Hermes de 100 000 caractères.',
    emptyFile: 'Ce fichier est vide.',
    bundledNote: 'Skill fourni avec Hermes : une fois modifié, les mises à jour de Hermes ne le remplaceront plus.',
    hubNote: 'Skill installé depuis le hub : une fois modifié, il est ignoré par les mises à jour du hub.',
    providerNote: 'Skill géré par un fournisseur de catalogue : lecture seule.',
    agent_: 'local',
    bundled: 'Hermes',
    hub: 'hub',
    external: 'externe',
    provider: 'catalogue',
    noFrontmatter: 'SKILL.md doit commencer par un en-tête YAML entre deux lignes « --- ».',
    noBody: 'Ajoutez des instructions sous l’en-tête.',
    template: '# Quand l’utiliser\n\n\n# Étapes\n\n1. \n',
    unsupported: 'Cette version de Hermes ne donne pas accès aux skills.'
  },
  en: {
    title: 'Skill editor',
    newSkill: 'New skill',
    importMd: 'Import a .md',
    search: 'Search skills',
    agent: 'Agent',
    filterAll: 'All',
    filterMine: 'My skills',
    loading: 'Loading…',
    listError: 'Could not load skills',
    noMatch: 'No skill found',
    pickTitle: 'Pick a skill',
    pickText: 'Select a skill to edit, create one, or drop a .md file here.',
    name: 'Name',
    nameHint: 'Lowercase letters, digits, hyphens, dots or "_" (64 characters max).',
    category: 'Category (optional)',
    description: 'Description',
    descHint: 'This is what the agent reads to decide whether to use the skill.',
    descTooLong: limit => `Hermes refuses a new description longer than ${limit} characters.`,
    shorten: 'Shorten',
    shortenHint: 'Keeps the full text in the skill body.',
    fullDescription: 'Full description',
    content: 'SKILL.md content',
    create: 'Create skill',
    save: 'Save',
    saving: 'Saving…',
    revert: 'Revert changes',
    cancel: 'Cancel',
    unsaved: 'Unsaved',
    created: name => `Skill "${name}" created`,
    saved: name => `Skill "${name}" saved`,
    nextSessions: 'Applies to new sessions.',
    discardTitle: 'Discard changes?',
    discardText: 'Your unsaved changes will be lost.',
    discard: 'Discard',
    keep: 'Keep editing',
    conflictTitle: 'This skill changed in the meantime',
    conflictText: 'The agent or another window edited it since you opened it. Saving will replace that version.',
    overwrite: 'Replace anyway',
    existsTitle: name => `"${name}" already exists`,
    existsText: '"Update" loads the imported content into this skill\'s editor, "Other name" creates a second skill. Nothing is written until you save.',
    update: 'Update',
    importAsNew: 'Other name',
    importedUpdate: 'Content imported: review it, then save.',
    notMarkdown: 'Choose a .md or .markdown file.',
    tooBig: 'This file exceeds Hermes’ 100,000-character limit.',
    emptyFile: 'This file is empty.',
    bundledNote: 'Ships with Hermes: once edited, Hermes updates will no longer replace it.',
    hubNote: 'Installed from the hub: once edited, hub updates skip it.',
    providerNote: 'Managed by a catalog provider: read-only.',
    agent_: 'local',
    bundled: 'Hermes',
    hub: 'hub',
    external: 'external',
    provider: 'catalog',
    noFrontmatter: 'SKILL.md must start with a YAML header between two "---" lines.',
    noBody: 'Add instructions below the header.',
    template: '# When to use\n\n\n# Steps\n\n1. \n',
    unsupported: 'This version of Hermes does not expose skills.'
  }
}

// ---------------------------------------------------------------- SKILL.md text helpers

const normalize = text => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')

/** `{ head, body }` of a SKILL.md, or null when it has no closed `---` header. */
function split(text) {
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text)

  return match ? { head: match[1], body: text.slice(match[0].length) } : null
}

/** A top-level key with its continuation lines (block or folded scalars). */
const fieldRe = key => new RegExp(`^${key}:[ \\t]*(.*(?:\\n(?:[ \\t]+.*|[ \\t]*(?=\\n[ \\t])))*)`, 'm')

function readField(head, key) {
  const match = fieldRe(key).exec(head)

  if (!match) {
    return ''
  }

  const lines = match[1].split('\n').map(line => line.trim())

  if (/^[|>][+-]?\d*$/.test(lines[0])) {
    lines.shift()
  }

  const value = lines.filter(Boolean).join(' ')

  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value)
    } catch {
      return value.slice(1, -1)
    }
  }

  if (/^'.*'$/.test(value)) {
    return value.slice(1, -1).replace(/''/g, "'")
  }

  return value.replace(/\s+#.*$/, '')
}

/** Rewrites one header key and leaves every other line untouched. A JSON string is valid YAML. */
function writeField(text, key, value) {
  const parts = split(text)

  if (!parts) {
    return text
  }

  const line = `${key}: ${key === 'name' && PLAIN_NAME_RE.test(value) ? value : JSON.stringify(value)}`

  const head = fieldRe(key).test(parts.head)
    ? parts.head.replace(fieldRe(key), () => line)
    : key === 'name'
      ? `${line}\n${parts.head}`
      : `${parts.head}\n${line}`

  return `---\n${head}\n---\n${parts.body}`
}

const slug = text =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+|-+$/g, '')
    .slice(0, 64)

/** Cut at a word boundary so the description stays readable. */
function clip(text, limit) {
  if (text.length <= limit) {
    return text
  }

  const cut = text.slice(0, limit - 1)
  const space = cut.lastIndexOf(' ')

  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, '')}…`
}

/** Turns any markdown file into a SKILL.md draft: keeps an existing header, else builds one. */
function draftFromMarkdown(raw, fileName) {
  const text = normalize(raw)
  const parts = split(text)
  const body = parts ? parts.body : text
  const heading = /^#{1,6}[ \t]+(.+)$/m.exec(body)?.[1].trim() ?? ''
  const stem = fileName.replace(/\.(md|markdown)$/i, '')
  const fallback = slug(/^skill$/i.test(stem) ? heading : stem) || slug(heading) || 'imported-skill'

  const paragraph =
    body
      .split(/\n\s*\n/)
      .map(block => block.replace(/\s+/g, ' ').trim())
      .find(block => /^[^#>`|\-*\d]/.test(block)) ?? ''

  let draft = parts ? text : `---\nname: ${fallback}\n---\n\n${text.trimStart()}`
  const current = readField(split(draft).head, 'name')

  if (!NAME_RE.test(current)) {
    draft = writeField(draft, 'name', slug(current) || fallback)
  }

  if (!readField(split(draft).head, 'description')) {
    draft = writeField(draft, 'description', paragraph || heading || fallback)
  }

  return draft
}

// ---------------------------------------------------------------- Hermes API

/** Same machine and agent for every call of one screen, reads and writes alike. */
const scopeOf = (connectionId, profile) => ({ ...(connectionId ? { connectionId } : {}), profile: profile || 'default' })

function api(scope, path, method, body) {
  const bridge = window.hermesDesktop?.api

  if (!bridge) {
    return Promise.reject(new Error(STRINGS.en.unsupported))
  }

  return bridge({ ...scope, path, ...(method ? { method, body } : {}) })
}

const readSkill = async (scope, name) =>
  normalize((await api(scope, `/api/skills/content?name=${encodeURIComponent(name)}`)).content)

/** The server's own sentence, out of `400: {"detail": "…"}`. */
function errorText(error) {
  const message = error instanceof Error ? error.message : String(error)
  const json = message.indexOf('{')

  if (json >= 0) {
    try {
      const detail = JSON.parse(message.slice(json)).detail

      if (typeof detail === 'string') {
        return detail
      }
    } catch {
      // not JSON: show the message as it is
    }
  }

  return message
}

function refreshSkills() {
  void queryClient.invalidateQueries({ queryKey: [ID, 'skills'] })
  // Hermes' own Capabilities page shows the same data.
  void queryClient.invalidateQueries({ queryKey: ['skills-list'] })
  void queryClient.invalidateQueries({ queryKey: ['skill-content'] })
}

// ---------------------------------------------------------------- State

/** Kept outside React so an unsaved draft survives a trip to the chat and back.
 *  editor: null | { mode: 'new' | 'edit', name, provenance, baseline, draft, category, notice } */
const $editor = atom(null)
const $profile = atom('') // '' follows the app's current agent
const $connection = atom(null)

const patchEditor = patch => {
  const current = $editor.get()

  if (current) {
    $editor.set({ ...current, ...patch })
  }
}

const isDirty = editor => Boolean(editor) && editor.draft !== editor.baseline

const newEditor = (draft, baseline) => ({
  mode: 'new',
  name: '',
  provenance: 'agent',
  baseline: baseline ?? draft,
  draft,
  category: '',
  notice: ''
})

const blankDraft = t => `---\nname: ""\ndescription: ""\n---\n\n${t('template')}`

// ---------------------------------------------------------------- UI

/** Layout of this page only. The app ships just the Tailwind classes it uses itself, so anything
 *  responsive is written here; colours stay on the theme variables. */
const CSS = `
.hse-page { container-type: inline-size; }
.hse-page[data-dragging] { outline: 2px dashed var(--ui-accent); outline-offset: -2px; }
.hse-body { flex-direction: column; }
.hse-list { max-height: 14rem; border-bottom: 1px solid var(--ui-stroke-tertiary); }
.hse-content { min-height: 18rem; }
.hse-text { min-height: 16rem; field-sizing: fixed; }
@container (min-width: 44rem) {
  .hse-body { flex-direction: row; }
  .hse-list { width: 18rem; max-height: none; border-bottom: 0; border-right: 1px solid var(--ui-stroke-tertiary); }
  .hse-pair { grid-template-columns: 1fr 1fr; }
}`

const muted = 'text-xs text-(--ui-text-tertiary)'

function Field({ label, hint, error, children, action, htmlFor }) {
  return jsxs('div', {
    className: 'grid min-w-0 content-start gap-1',
    children: [
      jsxs('div', {
        className: 'flex min-h-5 items-center gap-2',
        children: [
          jsx('label', { className: 'text-xs font-medium text-(--ui-text-secondary)', htmlFor, children: label }),
          action
        ]
      }),
      children,
      error
        ? jsx('p', { className: 'text-xs text-destructive', role: 'alert', children: error })
        : hint
          ? jsx('p', { className: muted, children: hint })
          : null
    ]
  })
}

function SkillList({ skills, query, selected, onPick, t }) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()

  const rows = useMemo(
    () =>
      skills
        .filter(skill => filter === 'all' || skill.provenance === 'agent' || skill.provenance === 'external')
        .filter(skill => !needle || `${skill.name} ${skill.category} ${skill.description}`.toLowerCase().includes(needle))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [skills, filter, needle]
  )

  return jsxs('div', {
    className: 'hse-list flex shrink-0 flex-col gap-2 p-3',
    children: [
      jsx(SearchField, { placeholder: t('search'), value: search, onChange: setSearch, variant: 'box' }),
      jsx('div', {
        className: 'flex gap-1',
        children: ['all', 'mine'].map(key =>
          jsx(
            Button,
            {
              'aria-pressed': filter === key,
              size: 'xs',
              variant: filter === key ? 'secondary' : 'ghost',
              onClick: () => setFilter(key),
              children: t(key === 'all' ? 'filterAll' : 'filterMine')
            },
            key
          )
        )
      }),
      query.isPending
        ? jsxs('div', { className: cn(muted, 'flex items-center gap-2 p-2'), children: [jsx(GlyphSpinner, {}), t('loading')] })
        : query.isError
          ? jsx('p', { className: 'p-2 text-xs text-destructive', role: 'alert', children: `${t('listError')} : ${errorText(query.error)}` })
          : rows.length === 0
            ? jsx('p', { className: cn(muted, 'p-2'), children: t('noMatch') })
            : jsx('ul', {
                className: 'min-h-0 flex-1 overflow-y-auto',
                children: rows.map(skill =>
                  jsx(
                    'li',
                    {
                      children: jsxs('button', {
                        type: 'button',
                        'aria-current': selected === skill.name ? 'true' : undefined,
                        className: cn(
                          'grid w-full cursor-pointer gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-(--chrome-action-hover)',
                          selected === skill.name && 'bg-(--ui-bg-quaternary)'
                        ),
                        onClick: () => onPick(skill),
                        children: [
                          jsxs('span', {
                            className: 'flex items-center gap-2',
                            children: [
                              jsx('span', { className: 'min-w-0 flex-1 truncate text-sm', children: skill.name }),
                              jsx('span', {
                                className: 'shrink-0 text-xs text-(--ui-text-tertiary)',
                                children: t(skill.provenance === 'agent' || !skill.provenance ? 'agent_' : skill.provenance)
                              })
                            ]
                          }),
                          jsx('span', { className: cn(muted, 'truncate'), children: skill.description })
                        ]
                      })
                    },
                    `${skill.category}/${skill.name}`
                  )
                )
              })
    ]
  })
}

function Editor({ editor, scope, descLimit, onClose, t }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const isNew = editor.mode === 'new'
  const readOnly = editor.provenance === 'provider'
  const parts = split(editor.draft)
  const name = parts ? readField(parts.head, 'name') : ''
  const description = parts ? readField(parts.head, 'description') : ''
  const baseParts = split(editor.baseline)
  const descChanged = isNew || description !== (baseParts ? readField(baseParts.head, 'description') : '')
  const descTooLong = descChanged && description.length > descLimit
  const dirty = isDirty(editor)

  // Everything Hermes would refuse, said before the click.
  const blocker = !parts
    ? t('noFrontmatter')
    : !parts.body.trim()
      ? t('noBody')
      : editor.draft.length > MAX_CHARS
        ? t('tooBig')
        : ''

  const canSave =
    !saving && !readOnly && !blocker && !descTooLong && Boolean(description) && (isNew ? NAME_RE.test(name) : dirty)

  const setDraft = draft => {
    setError('')
    patchEditor({ draft })
  }

  const shorten = () => {
    const current = split(editor.draft)
    const short = writeField(editor.draft, 'description', clip(description, descLimit))
    const next = split(short)

    setDraft(`---\n${next.head}\n---\n\n> **${t('fullDescription')}** — ${description}\n\n${current.body.trimStart()}`)
  }

  const save = async force => {
    setSaving(true)
    setError('')

    try {
      if (isNew) {
        await api(scope, '/api/skills', 'POST', {
          name,
          content: editor.draft,
          category: editor.category.trim() || null,
          profile: scope.profile
        })
      } else {
        // Agents rewrite their own skills: never overwrite a version the user has not seen.
        if (!force && (await readSkill(scope, editor.name)) !== editor.baseline) {
          setConflict(true)

          return
        }

        await api(scope, '/api/skills/content', 'PUT', {
          name: editor.name,
          content: editor.draft,
          profile: scope.profile
        })
      }

      patchEditor({ mode: 'edit', name: name || editor.name, baseline: editor.draft, notice: '' })
      refreshSkills()
      host.notify({ kind: 'success', title: t(isNew ? 'created' : 'saved', name), message: t('nextSessions') })
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const note = { bundled: 'bundledNote', hub: 'hubNote', provider: 'providerNote' }[editor.provenance]

  return jsxs('section', {
    'aria-label': isNew ? t('newSkill') : editor.name,
    className: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4',
    onKeyDown: event => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        event.stopPropagation()

        if (canSave) {
          void save(false)
        }
      }
    },
    children: [
      jsxs('div', {
        className: 'flex flex-wrap items-center gap-2',
        children: [
          jsx('h2', {
            className: 'min-w-0 flex-1 truncate text-sm font-semibold',
            children: isNew ? t('newSkill') : editor.name
          }),
          dirty && jsx(Badge, { children: t('unsaved') }),
          isNew
            ? jsx(Button, { size: 'sm', variant: 'ghost', disabled: saving, onClick: onClose, children: t('cancel') })
            : dirty &&
              jsx(Button, {
                size: 'sm',
                variant: 'ghost',
                disabled: saving,
                onClick: () => {
                  setError('')
                  patchEditor({ draft: editor.baseline, notice: '' })
                },
                children: t('revert')
              }),
          !readOnly &&
            jsx(Button, {
              size: 'sm',
              disabled: !canSave,
              onClick: () => void save(false),
              children: t(saving ? 'saving' : isNew ? 'create' : 'save')
            })
        ]
      }),
      (editor.notice || note) && jsx('p', { className: muted, children: editor.notice || t(note) }),
      error && jsx('p', { className: 'text-xs whitespace-pre-wrap text-destructive', role: 'alert', children: error }),
      parts &&
        isNew &&
        jsxs('div', {
          className: 'hse-pair grid gap-3',
          children: [
            jsx(Field, {
              label: t('name'),
              htmlFor: `${ID}-name`,
              error: name && !NAME_RE.test(name) ? t('nameHint') : '',
              hint: t('nameHint'),
              children: jsx(Input, {
                id: `${ID}-name`,
                value: name,
                disabled: saving,
                spellCheck: false,
                onChange: event => setDraft(writeField(editor.draft, 'name', event.target.value))
              })
            }),
            jsx(Field, {
              label: t('category'),
              htmlFor: `${ID}-category`,
              children: jsx(Input, {
                id: `${ID}-category`,
                value: editor.category,
                disabled: saving,
                spellCheck: false,
                onChange: event => patchEditor({ category: event.target.value })
              })
            })
          ]
        }),
      parts &&
        jsx(Field, {
          label: t('description'),
          htmlFor: `${ID}-description`,
          error: descTooLong ? t('descTooLong', descLimit) : '',
          hint: t('descHint'),
          action: jsxs('span', {
            className: 'ml-auto flex items-center gap-2',
            children: [
              descTooLong &&
                jsx(Button, { size: 'xs', variant: 'secondary', title: t('shortenHint'), onClick: shorten, children: t('shorten') }),
              jsx('span', {
                className: cn('text-xs tabular-nums', descTooLong ? 'text-destructive' : 'text-(--ui-text-tertiary)'),
                children: `${description.length} / ${descLimit}`
              })
            ]
          }),
          children: jsx(Input, {
            id: `${ID}-description`,
            value: description,
            disabled: saving || readOnly,
            onChange: event => setDraft(writeField(editor.draft, 'description', event.target.value))
          })
        }),
      jsxs('div', {
        className: 'hse-content flex flex-1 flex-col gap-1',
        children: [
          jsx('label', {
            className: 'text-xs font-medium text-(--ui-text-secondary)',
            htmlFor: `${ID}-content`,
            children: t('content')
          }),
          jsx(Textarea, {
            id: `${ID}-content`,
            className: 'hse-text flex-1 resize-none font-mono text-xs leading-5',
            value: editor.draft,
            readOnly: readOnly || saving,
            spellCheck: false,
            onChange: event => setDraft(event.target.value)
          }),
          blocker && dirty && jsx('p', { className: 'text-xs text-destructive', role: 'alert', children: blocker })
        ]
      }),
      jsx(ConfirmDialog, {
        open: conflict,
        title: t('conflictTitle'),
        description: t('conflictText'),
        confirmLabel: t('overwrite'),
        cancelLabel: t('keep'),
        destructive: true,
        dismissOnConfirm: true,
        onClose: () => setConflict(false),
        onConfirm: () => void save(true)
      })
    ]
  })
}

function SkillEditorPage() {
  const t = usePluginI18n(ID)
  const editor = useValue($editor)
  const connectionId = useValue(host.state.connectionId)
  const currentProfile = useValue(host.state.profile)
  const chosenProfile = useValue($profile)
  const draftConnection = useValue($connection)
  const profile = chosenProfile || currentProfile || 'default'
  const scope = useMemo(() => scopeOf(connectionId, profile), [connectionId, profile])
  const fileInput = useRef(null)
  const openRequest = useRef(0)
  const [dragging, setDragging] = useState(false)
  // A step held back by a question: { kind: 'discard', run } | { kind: 'exists', name, provenance, draft }
  const [ask, setAsk] = useState(null)

  const skillsQuery = useQuery({
    queryKey: [ID, 'skills', scope.connectionId ?? '', profile],
    queryFn: () => host.skills.list(scope)
  })

  const profilesQuery = useQuery({
    queryKey: [ID, 'profiles', scope.connectionId ?? ''],
    queryFn: () => host.profiles.list(scope),
    staleTime: 60_000
  })

  const limitQuery = useQuery({
    queryKey: [ID, 'desc-limit', scope.connectionId ?? '', profile],
    queryFn: async () => {
      const value = Number((await api(scope, '/api/config'))?.skills?.index_desc_limit)

      return Number.isInteger(value) ? Math.max(DEFAULT_DESC_LIMIT, Math.min(value, 1024)) : DEFAULT_DESC_LIMIT
    },
    staleTime: 60_000
  })

  const skills = skillsQuery.data ?? []
  const profiles = profilesQuery.data?.profiles ?? []

  // A draft belongs to one machine: switching machines closes it instead of saving it elsewhere.
  useEffect(() => {
    if (draftConnection !== null && draftConnection !== (connectionId ?? '')) {
      openRequest.current += 1
      $editor.set(null)
      $profile.set('')
    }

    $connection.set(connectionId ?? '')
  }, [connectionId, draftConnection])

  // Pin the agent once a draft is open, so a focus change elsewhere cannot move the save target.
  useEffect(() => {
    if (editor && !chosenProfile) {
      $profile.set(profile)
    }
  }, [editor, chosenProfile, profile])

  const guarded = run => (isDirty($editor.get()) ? setAsk({ kind: 'discard', run }) : run())

  const openSkill = async (skill, imported) => {
    const request = ++openRequest.current

    try {
      const content = await readSkill(scope, skill.name)

      if (request === openRequest.current) {
        $editor.set({
          mode: 'edit',
          name: skill.name,
          provenance: skill.provenance ?? 'agent',
          baseline: content,
          draft: imported ?? content,
          category: '',
          notice: imported ? t('importedUpdate') : ''
        })
      }
    } catch (err) {
      host.notify({ kind: 'error', title: skill.name, message: errorText(err) })
    }
  }

  const openNew = (draft, baseline) => {
    openRequest.current += 1
    $editor.set(newEditor(draft, baseline))
  }

  const importFile = async file => {
    const fail = key => host.notify({ kind: 'error', title: file.name, message: t(key) })

    if (!/\.(md|markdown)$/i.test(file.name)) {
      return fail('notMarkdown')
    }

    if (file.size > MAX_CHARS * 4) {
      return fail('tooBig')
    }

    const raw = await file.text()

    if (!raw.trim()) {
      return fail('emptyFile')
    }

    const draft = draftFromMarkdown(raw, file.name)

    if (draft.length > MAX_CHARS) {
      return fail('tooBig')
    }

    guarded(() => {
      const name = readField(split(draft).head, 'name')
      const existing = skills.find(skill => skill.name === name)

      if (existing && existing.provenance !== 'provider') {
        setAsk({ kind: 'exists', skill: existing, draft })
      } else {
        openNew(draft, '')
      }
    })
  }

  const hasFiles = event => Array.from(event.dataTransfer?.types ?? []).includes('Files')

  return jsxs('div', {
    className: 'hse-page flex h-full min-h-0 flex-col',
    'data-dragging': dragging || undefined,
    onDragOver: event => {
      if (hasFiles(event)) {
        event.preventDefault()
        event.stopPropagation()
        setDragging(true)
      }
    },
    onDragLeave: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setDragging(false)
      }
    },
    onDrop: event => {
      if (hasFiles(event)) {
        event.preventDefault()
        event.stopPropagation()
        setDragging(false)
        const file = event.dataTransfer.files[0]

        if (file) {
          void importFile(file)
        }
      }
    },
    children: [
      jsx('style', { children: CSS }),
      jsxs('header', {
        className: 'flex flex-wrap items-center gap-2 border-b border-(--ui-stroke-tertiary) px-4 py-3',
        children: [
          jsx('h1', { className: 'mr-auto text-base font-semibold', children: t('title') }),
          profiles.length > 1 &&
            jsxs(Select, {
              value: profile,
              onValueChange: next =>
                guarded(() => {
                  openRequest.current += 1
                  $editor.set(null)
                  $profile.set(next)
                }),
              children: [
                jsx(SelectTrigger, { 'aria-label': t('agent'), className: 'w-44', size: 'sm', children: jsx(SelectValue, {}) }),
                jsx(SelectContent, {
                  children: profiles.map(row =>
                    jsx(SelectItem, { value: row.name, children: row.display_name || row.name }, row.name)
                  )
                })
              ]
            }),
          jsx('input', {
            ref: fileInput,
            type: 'file',
            accept: '.md,.markdown,text/markdown',
            'aria-label': t('importMd'),
            className: 'hidden',
            onChange: event => {
              const file = event.target.files?.[0]
              event.target.value = '' // the same file can be picked again after a fix

              if (file) {
                void importFile(file)
              }
            }
          }),
          jsxs(Button, {
            size: 'sm',
            variant: 'secondary',
            disabled: !skillsQuery.isSuccess,
            onClick: () => fileInput.current?.click(),
            children: [jsx(Codicon, { name: 'cloud-upload' }), t('importMd')]
          }),
          jsxs(Button, {
            size: 'sm',
            onClick: () => guarded(() => openNew(blankDraft(t))),
            children: [jsx(Codicon, { name: 'add' }), t('newSkill')]
          })
        ]
      }),
      jsxs('div', {
        className: 'hse-body flex min-h-0 flex-1',
        children: [
          jsx(SkillList, {
            skills,
            query: skillsQuery,
            selected: editor?.mode === 'edit' ? editor.name : '',
            onPick: skill => {
              if (editor?.mode !== 'edit' || editor.name !== skill.name) {
                guarded(() => void openSkill(skill))
              }
            },
            t
          }),
          editor
            ? jsx(
                Editor,
                {
                  editor,
                  scope,
                  descLimit: limitQuery.data ?? DEFAULT_DESC_LIMIT,
                  onClose: () => guarded(() => $editor.set(null)),
                  t
                },
                `${profile}/${editor.mode}/${editor.name}`
              )
            : jsx('div', {
                className: 'grid min-h-0 flex-1 place-items-center p-6',
                children: jsx(EmptyState, { title: t('pickTitle'), description: t('pickText') })
              })
        ]
      }),
      jsx(ConfirmDialog, {
        open: ask?.kind === 'discard',
        title: t('discardTitle'),
        description: t('discardText'),
        confirmLabel: t('discard'),
        cancelLabel: t('keep'),
        destructive: true,
        onClose: () => setAsk(current => (current?.kind === 'discard' ? null : current)),
        dismissOnConfirm: true,
        onConfirm: () => ask.run()
      }),
      jsx(ConfirmDialog, {
        open: ask?.kind === 'exists',
        title: ask?.kind === 'exists' ? t('existsTitle', ask.skill.name) : '',
        description: t('existsText'),
        confirmLabel: t('update'),
        cancelLabel: t('cancel'),
        dismissOnConfirm: true,
        secondaryAction: {
          label: t('importAsNew'),
          onClick: () => openNew(writeField(ask.draft, 'name', freeName(ask.skill.name, skills)), '')
        },
        onClose: () => setAsk(current => (current?.kind === 'exists' ? null : current)),
        onConfirm: () => void openSkill(ask.skill, ask.draft)
      })
    ]
  })
}

function freeName(name, skills) {
  const taken = new Set(skills.map(skill => skill.name))
  let n = 2

  while (taken.has(`${name.slice(0, 60)}-${n}`)) {
    n += 1
  }

  return `${name.slice(0, 60)}-${n}`
}

export default {
  id: ID,
  name: 'Skill Editor',
  register(ctx) {
    ctx.i18n.register(STRINGS)

    ctx.registerMany([
      { id: 'page', area: ROUTES_AREA, data: { path: PATH }, render: () => jsx(SkillEditorPage, {}) },
      { id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: PATH, label: ctx.i18n.t('title'), codicon: 'mortar-board' } },
      {
        id: 'open',
        area: PALETTE_AREA,
        data: {
          id: `${ID}.open`,
          label: ctx.i18n.t('title'),
          keywords: ['skill', 'markdown', 'import', 'SKILL.md'],
          run: () => host.navigate(PATH)
        }
      }
    ])
  }
}
