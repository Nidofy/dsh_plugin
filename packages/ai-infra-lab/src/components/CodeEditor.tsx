import { completePython } from './completions.ts'
import { useEffect, useLayoutEffect, useId, useMemo, useState, useRef, type KeyboardEvent, type ReactNode } from 'react'

const useCaretEffect=typeof document==='undefined'?useEffect:useLayoutEffect
const INDENT = '    '

const PY_KEYWORDS = new Set([
  'def',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'while',
  'in',
  'not',
  'and',
  'or',
  'import',
  'from',
  'as',
  'class',
  'with',
  'try',
  'except',
  'finally',
  'raise',
  'assert',
  'pass',
  'break',
  'continue',
  'lambda',
  'yield',
  'True',
  'False',
  'None',
])

const PY_BUILTINS = new Set([
  'len',
  'range',
  'sum',
  'min',
  'max',
  'abs',
  'int',
  'float',
  'str',
  'list',
  'dict',
  'tuple',
  'set',
  'enumerate',
  'zip',
  'print',
  'isinstance',
  'np',
  'numpy',
  'torch',
  'math',
  'time',
])

function highlightLine(line: string): ReactNode[] {
  if (line.length === 0) return ['\u200b']
  const tokens: ReactNode[] = []
  const pattern =
    /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gi
  let lastIdx = 0
  let keyIdx = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(line.slice(lastIdx, match.index))
    }
    const text = match[0]
    if (text.startsWith('#')) {
      tokens.push(
        <span key={keyIdx++} className="ail-tok-comment">
          {text}
        </span>,
      )
    } else if (text.startsWith('"') || text.startsWith("'")) {
      tokens.push(
        <span key={keyIdx++} className="ail-tok-string">
          {text}
        </span>,
      )
    } else if (/^\d/.test(text)) {
      tokens.push(
        <span key={keyIdx++} className="ail-tok-number">
          {text}
        </span>,
      )
    } else if (PY_KEYWORDS.has(text)) {
      tokens.push(
        <span key={keyIdx++} className="ail-tok-keyword">
          {text}
        </span>,
      )
    } else if (PY_BUILTINS.has(text)) {
      tokens.push(
        <span key={keyIdx++} className="ail-tok-builtin">
          {text}
        </span>,
      )
    } else {
      tokens.push(text)
    }
    lastIdx = match.index + text.length
  }

  if (lastIdx < line.length) {
    tokens.push(line.slice(lastIdx))
  }
  return tokens
}

export interface CodeEditorProps {
  readonly projectSources?:readonly string[]
  readonly locale?:'zh'|'en'
  readonly value: string
  readonly label: string
  readonly readOnly?: boolean
  readonly onChange: (next: string) => void
  readonly onRun?: () => void
  readonly onSelection?: (selected: string) => void
}

export function CodeEditor({
  value,
  label,
  projectSources=[],locale='zh',
  readOnly = false,
  onChange,
  onRun,
  onSelection,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const preRef = useRef<HTMLPreElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)
  const composingRef = useRef(false)
  const pendingCaret=useRef<{text:string;position:number}>()
  useCaretEffect(()=>{
    const pending=pendingCaret.current
    if(pending?.text===value)textareaRef.current?.setSelectionRange(pending.position,pending.position)
    pendingCaret.current=undefined
  },[value])

  const [suggestion,setSuggestion]=useState<ReturnType<typeof completePython>>()
  const [choice,setChoice]=useState(0)
  const listId=useId()
  const suggest=(s:string,pos:number,manual=false)=>{
    setSuggestion(completePython(s,pos,projectSources,manual));setChoice(0)
  }
  const accept=(index:number)=>{
    if(!suggestion)return
    const item=suggestion.options[index]
    if(item)replaceRange(suggestion.start,suggestion.end,item,suggestion.start+item.length)
    setSuggestion(undefined)
  }

  const lines = useMemo(() => value.split('\n'), [value])
  const highlightedRows = useMemo(
    () => lines.map((line) => highlightLine(line)),
    [lines],
  )

  const replaceRange = (start: number, end: number, insert: string, caret: number) => {
    if (readOnly) return
    const next = value.slice(0, start) + insert + value.slice(end)
    pendingCaret.current={text:next,position:caret}
    onChange(next)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return
    if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
      return
    }

    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      setSuggestion(undefined)
      onRun?.()
      return
    }

    const target = event.currentTarget
    const { selectionStart: start, selectionEnd: end } = target

    if((event.ctrlKey||event.metaKey)&&event.code==='Space'){event.preventDefault();suggest(value,start,true);return}
    if(suggestion){
      if(event.key==='Escape'){event.preventDefault();setSuggestion(undefined);return}
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setChoice(i=>(i+(event.key==='ArrowDown'?1:-1)+suggestion.options.length)%suggestion.options.length);return}
      if((event.key==='Tab'||event.key==='Enter')&&!event.shiftKey){event.preventDefault();accept(choice);return}
      if(['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(event.key))setSuggestion(undefined)
    }

    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      if (event.shiftKey) {
        const leading = value.slice(lineStart, lineStart + INDENT.length)
        const removable = /^ {1,4}/.exec(leading)?.[0].length ?? 0
        if (removable > 0) {
          replaceRange(
            lineStart,
            lineStart + removable,
            '',
            Math.max(lineStart, start - removable),
          )
        }
        return
      }
      replaceRange(start, end, INDENT, start + INDENT.length)
      return
    }

    if (event.key === 'Enter' && !event.shiftKey && start === end) {
      event.preventDefault()
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const currentLine = value.slice(lineStart, start)
      const indent = /^\s*/.exec(currentLine)?.[0] ?? ''
      const extraIndent = /:\s*(?:#.*)?$/.test(currentLine) ? INDENT : ''
      const insert = `\n${indent}${extraIndent}`
      replaceRange(start, end, insert, start + insert.length)
    }
  }

  const syncScroll = () => {
    const area = textareaRef.current
    if (!area) return
    if (preRef.current) {
      preRef.current.scrollTop = area.scrollTop
      preRef.current.scrollLeft = area.scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = area.scrollTop
    }
  }

  return (
    <div className="ail-editor">
      <div ref={gutterRef} className="ail-editor-gutter" aria-hidden="true">
        {lines.map((_line, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>
      <div className="ail-editor-stage">
        <pre ref={preRef} className="ail-editor-highlight" aria-hidden="true">
          {highlightedRows.map((rowTokens, rowIdx) => (
            <div key={rowIdx} className="ail-editor-line">
              {rowTokens}
            </div>
          ))}
        </pre>
        <textarea
          ref={textareaRef}
          className="ail-editor-input"
          value={value}
          readOnly={readOnly}
          aria-label={label}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-keyshortcuts="Control+Space Meta+Space"
          aria-description={{zh:'输入两个字符或按 Ctrl/⌘ + 空格补全，用方向键选择，Tab 或回车插入。',en:'Type two characters or press Ctrl/⌘ + Space for completions. Choose with the arrow keys and insert with Tab or Enter.'}[locale]}
          aria-autocomplete="list"
          aria-controls={suggestion?listId:undefined}
          aria-activedescendant={suggestion?listId+'-'+choice:undefined}
          onBlur={()=>setSuggestion(undefined)}
          onPointerDown={()=>setSuggestion(undefined)}
          onChange={(e) => {const el=e.currentTarget;onChange(el.value);if(!composingRef.current)suggest(el.value,el.selectionStart)}}
          onSelect={(e) => {
            const el = e.currentTarget
            if (el.selectionStart !== el.selectionEnd) {
              onSelection?.(el.value.slice(el.selectionStart, el.selectionEnd).slice(0, 2000))
            }
          }}
          onCompositionStart={() => {
            setSuggestion(undefined)
            composingRef.current = true
          }}
          onCompositionEnd={() => {
            composingRef.current = false
          }}
          onKeyDown={handleKeyDown}
          onScroll={syncScroll}
        />
        {suggestion&&!readOnly&&<div id={listId} role="listbox" aria-label={{zh:'代码补全',en:'Code completions'}[locale]} className="ail-completions">
          {suggestion.options.map((s,i)=><button tabIndex={-1} role="option" aria-selected={choice===i} id={listId+'-'+i} key={s} onMouseDown={e=>e.preventDefault()} onClick={()=>accept(i)}>{s}</button>)}
        </div>}
      </div>
    </div>
  )
}
