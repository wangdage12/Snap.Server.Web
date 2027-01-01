<template><div ref="host" class="monaco-host" /></template>
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/editor/editor.all.js'
import 'monaco-editor/esm/vs/language/json/monaco.contribution.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker'
import { useThemeStore } from '@/stores/theme'
import { container, decode, kind, type Node } from './json'
import type { Content } from '@/api/workspace'
import { idField, integerAt, preferredKind, referenceAt, referenceName, type Lookup } from './references'
import { describe, fileFields, nested, type Fields } from './metadataFields'

const props = defineProps<{ path: string; before: Content; after: Content; lookup: Lookup }>()
const emit = defineEmits<{ update: [text: string] }>()
const theme = useThemeStore()
const host = ref<HTMLElement>()
let editor: monaco.editor.IStandaloneDiffEditor
let left: monaco.editor.ITextModel, right: monaco.editor.ITextModel
const providers: monaco.IDisposable[] = []
function registerReferences() {
  // IME commits and pasted names don't reliably fire Monaco's word triggers.
  const modified = editor.getModifiedEditor()
  let timer: number | undefined
  let composing = false
  function suggestName() {
    window.clearTimeout(timer)
    if (composing || props.after === null) return
    timer = window.setTimeout(() => {
      const pos = modified.getPosition()
      if (!pos || !modified.hasTextFocus() || !modified.getSelection()?.isEmpty()) return
      const token = referenceAt(right.getLineContent(pos.lineNumber), pos.column)
      if (token && !token.numeric && props.lookup.hasName(token.query))
        modified.trigger('metadata', 'editor.action.triggerSuggest', {})
    }, 120)
  }
  providers.push(
    { dispose: () => window.clearTimeout(timer) },
    modified.onDidCompositionStart(() => {
      composing = true
      window.clearTimeout(timer)
    }),
    modified.onDidCompositionEnd(() => {
      composing = false
      suggestName()
    }),
    right.onDidChangeContent((event) => {
      if (!event.isFlush && !event.isUndoing && !event.isRedoing) suggestName()
    }),
  )
  providers.push(
    monaco.languages.registerCompletionItemProvider('json', {
      triggerCharacters: [...'0123456789'],
      provideCompletionItems(model, position, context) {
        if (model !== right || composing) return
        const line = position.lineNumber
        const token = referenceAt(model.getLineContent(line), position.column)
        if (!token) return
        const manual = context.triggerKind === monaco.languages.CompletionTriggerKind.Invoke
        if (token.numeric && !manual && !idField(token.field) && token.query.length < 3) return
        const kind = preferredKind(props.path, token.field)
        const matches = props.lookup.search(token.query, kind)
        const range = new monaco.Range(line, token.start, line, token.end)
        return {
          incomplete: true,
          suggestions: matches.map((item, index) => ({
            label: { label: item.id, description: referenceName(item) },
            kind: monaco.languages.CompletionItemKind.Reference,
            insertText: item.id,
            filterText: token.numeric ? item.id : token.query,
            sortText: String(index).padStart(2, '0'),
            range,
          })),
        }
      },
    }),
  )
  providers.push(
    monaco.languages.registerHoverProvider('json', {
      provideHover(model, position) {
        if (model !== left && model !== right) return
        const line = position.lineNumber
        const token = integerAt(model.getLineContent(line), position.column)
        if (!token) return
        const name = props.lookup.names(token.id, preferredKind(props.path, token.field))
        if (!name) return
        return {
          range: new monaco.Range(line, token.start, line, token.end),
          contents: [{ value: name.replace(/[^\p{L}\p{N}\s·]/gu, (char) => '\\' + char), isTrusted: false }],
        }
      },
    }),
  )
}
const scheme = () => (theme.isDark ? 'vs-dark' : 'vs')
type Schema = monaco.languages.json.JSONSchema
const types: Record<string, string> = {
  对象: 'object',
  数组: 'array',
  文本: 'string',
  数字: 'number',
  布尔: 'boolean',
  空值: 'null',
}
function infer(schema: Schema, v: Node, scope: Fields, depth = 0) {
  if (v === undefined || depth > 16) return
  const type = types[kind(v)]!
  if (!schema.type) schema.type = type
  else if (schema.type !== type) schema.type = Array.from(new Set([...[schema.type].flat(), type]))
  if (Array.isArray(v)) {
    const items = (schema.items ??= {}) as Schema
    v.slice(0, 80).forEach((item) => infer(items, item, scope, depth + 1))
  } else if (container(v)) {
    const fields = (schema.properties ??= Object.create(null))
    for (const [key, item] of Object.entries(v).slice(0, 500)) {
      const field = (fields[key] ??= {})
      field.description = describe(scope, key) || undefined
      infer(field, item, nested(scope, key), depth + 1)
    }
  }
}
onMounted(() => {
  self.MonacoEnvironment = {
    getWorker: (_, label) => (label === 'json' ? new JsonWorker() : new EditorWorker()),
  }
  const schema: Schema = {}
  for (const text of [props.before, props.after]) {
    try {
      infer(schema, decode(text), fileFields(props.path))
    } catch {
      /* Allow correction of an invalid draft. */
    }
  }
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    allowComments: false,
    enableSchemaRequest: false,
    schemaValidation: 'warning',
    schemas: [{ uri: 'inmemory://workspace/schema', fileMatch: ['*.json'], schema }],
  })
  left = monaco.editor.createModel(
    props.before ?? '',
    'json',
    monaco.Uri.parse('inmemory://workspace/before.json'),
  )
  right = monaco.editor.createModel(
    props.after ?? '',
    'json',
    monaco.Uri.parse('inmemory://workspace/after.json'),
  )
  editor = monaco.editor.createDiffEditor(host.value!, {
    theme: scheme(),
    automaticLayout: true,
    originalEditable: false,
    renderSideBySide: true,
    renderGutterMenu: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    fontSize: 14,
    ignoreTrimWhitespace: false,
    renderSideBySideInlineBreakpoint: 600,
    readOnly: props.after === null,
    wordWrap: 'on',
    maxComputationTime: 10000,
  })
  right.updateOptions({ tabSize: 2, insertSpaces: true })
  editor.setModel({ original: left, modified: right })
  registerReferences()
  right.onDidChangeContent(() => {
    if (right.getValue() !== (props.after ?? '')) emit('update', right.getValue())
  })
})
watch(
  () => props.before,
  (text) => left.setValue(text ?? ''),
)
watch(
  () => props.after,
  (text) => {
    editor.updateOptions({ readOnly: text === null })
    if (right.getValue() !== (text ?? '')) right.setValue(text ?? '')
  },
)
watch(scheme, (theme) => monaco.editor.setTheme(theme))
onBeforeUnmount(() => {
  providers.forEach((provider) => provider.dispose())
  editor?.setModel(null)
  editor?.dispose()
  left?.dispose()
  right?.dispose()
})
</script>
<style scoped>
.monaco-host {
  height: 100%;
  width: 100%;
  overflow: hidden;
}
</style>
