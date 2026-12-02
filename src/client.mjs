// dsh-chat-attention — client half.
//
// Decorates the conversation stream of a Bot chat: every message that came from
// another Bot carries a `[Work #W9 · 后端开发 …]` header. This module reads that
// header, tags the message row with data attributes, colours its left rail by
// state (等你 / 进行中 / 已完成 / 知会) and lets one work be isolated from the
// rest. A small task console aggregates the same rows by work.
//
// Everything is derived from what is already on screen; nothing is sent to the
// host, no model context changes, and removing the plugin removes every trace.

const SOURCE = 'dsh-chat-attention'
const STYLE_ID = `${SOURCE}/style`
const PANEL_KEY = `${SOURCE}:panel`
const FOCUS_KEY = `${SOURCE}:focus`

/** Human labels for the four states. */
const KIND_LABEL = { ask: '等你处理', run: '进行中', done: '已完成', fyi: '知会' }
/** Rail colours per state. */
const KIND_COLOR = { ask: '#ff6b63', run: '#4f8cff', done: '#3fb950', fyi: '#8a919c' }
/** Section order in the console, and which states belong to each. */
const SECTIONS = [
  { id: 'ask', title: '等你处理' },
  { id: 'run', title: '进行中' },
  { id: 'done', title: '已完成' },
]

const CSS = `
.attn-row{position:relative}
.attn-row[data-attn-kind]{box-shadow:inset 3px 0 0 var(--attn-rail,#8a919c)}
.attn-row[data-attn-kind="ask"]{--attn-rail:#ff6b63}
.attn-row[data-attn-kind="run"]{--attn-rail:#4f8cff}
.attn-row[data-attn-kind="done"]{--attn-rail:#3fb950}
.attn-row[data-attn-kind="fyi"]{--attn-rail:#8a919c;opacity:.62}
.attn-row[data-attn-kind="fyi"]:hover{opacity:1}
.attn-row[data-attn-chip]:not([data-attn-chip=""])::after{
  content:attr(data-attn-chip);position:absolute;top:1px;right:2px;
  font:500 9px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
  letter-spacing:.02em;padding:0 6px;border-radius:999px;
  color:#fff;background:hsl(var(--attn-hue,220) 48% 38%);
  opacity:.72;pointer-events:none;z-index:2;max-width:60%;overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap
}
.attn-row[data-attn-kind="ask"]::after{background:#b3372f;opacity:.92}
.attn-flash{animation:attn-flash 1.2s ease-out 1}
@keyframes attn-flash{0%{background:rgba(79,140,255,.22)}100%{background:transparent}}

body[data-attn-focus]:not([data-attn-focus=""]) .attn-row[data-attn-work].attn-dimmed{opacity:.18;filter:saturate(.4)}

.attn-pill{position:fixed;right:18px;bottom:92px;z-index:2147483000;
  display:flex;align-items:center;gap:8px;padding:7px 11px;border-radius:999px;
  background:rgba(24,26,30,.92);color:#e9ecf1;border:1px solid rgba(255,255,255,.10);
  box-shadow:0 6px 22px rgba(0,0,0,.35);cursor:pointer;user-select:none;
  font:500 12px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;backdrop-filter:blur(8px)}
.attn-pill:hover{border-color:rgba(255,255,255,.2)}
.attn-pill .n{display:inline-grid;place-items:center;min-width:17px;height:17px;padding:0 4px;
  border-radius:999px;background:#d24a41;color:#fff;font-size:10px;font-weight:700}
.attn-pill .n.zero{background:#3a3f47;color:#aeb6c2}
.attn-pill .sep{width:1px;height:13px;background:rgba(255,255,255,.14)}

.attn-panel{position:fixed;right:18px;bottom:132px;width:274px;max-height:min(62vh,560px);z-index:2147483000;
  display:flex;flex-direction:column;border-radius:12px;overflow:hidden;
  background:rgba(22,24,28,.96);color:#e9ecf1;border:1px solid rgba(255,255,255,.10);
  box-shadow:0 12px 40px rgba(0,0,0,.45);backdrop-filter:blur(10px);
  font:400 12px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.attn-panel[hidden]{display:none}
.attn-panel .hd{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:1px solid rgba(255,255,255,.08)}
.attn-panel .hd b{font-size:12px;font-weight:600}
.attn-panel .hd .x{margin-left:auto;cursor:pointer;color:#8b93a1;font-size:14px;line-height:1;padding:2px 4px}
.attn-panel .hd .x:hover{color:#fff}
.attn-panel .bd{overflow-y:auto;padding:6px 6px 10px}
.attn-panel .bd::-webkit-scrollbar{width:7px}
.attn-panel .bd::-webkit-scrollbar-thumb{background:rgba(255,255,255,.14);border-radius:9px}
.attn-sec .st{display:flex;align-items:center;gap:6px;color:#96a0ae;font-size:10.5px;
  letter-spacing:.06em;padding:8px 6px 4px}
.attn-sec .st i{width:7px;height:7px;border-radius:2px;display:inline-block}
.attn-sec .st .c{margin-left:auto;color:#6f7885;font-size:10px}
.attn-item{display:flex;gap:7px;align-items:flex-start;padding:6px 7px;border-radius:7px;cursor:pointer}
.attn-item:hover{background:rgba(255,255,255,.07)}
.attn-item .k{font-family:ui-monospace,Menlo,monospace;font-size:10.5px;color:#dfe4ec;
  padding:0 5px;border-radius:4px;background:rgba(255,255,255,.09);flex:none;margin-top:1px}
.attn-item .t{min-width:0;flex:1}
.attn-item .t .w{color:#e9ecf1;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.attn-item .t .s{color:#7f8896;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.attn-item .d{color:#6f7885;font-size:10px;flex:none;margin-top:2px}
.attn-empty{color:#6f7885;font-size:11px;padding:8px 10px}
.attn-panel .ft{padding:6px 10px;border-top:1px solid rgba(255,255,255,.07);color:#6f7885;font-size:10px;
  display:flex;justify-content:space-between}
.attn-panel .ft span[data-act]{cursor:pointer}
.attn-panel .ft span[data-act]:hover{color:#cfd6e2}
`

/** Parse one `[Work …]` style header out of a message body. */
export function parseHeader(input) {
  const text = String(input || '').replace(/\s+/g, ' ').trimStart()
  if (!text || text.charCodeAt(0) !== 91) return null // '['
  const end = text.indexOf(']')
  if (end < 0 || end > 220) return null
  const head = text.slice(1, end)
  if (!head) return null

  if (head.startsWith('Work')) {
    let kind = 'run'
    if (/completed by|has finished|cancelled by|^Work #?\w* (?:closed|completed)/i.test(head)) kind = 'done'
    else if (/asks before continuing|asked during|asks before/i.test(head)) kind = 'ask'
    else if (/answered your question|answered during/i.test(head)) kind = 'run'
    else if (/failed|could not complete|did not complete|had already given up|waiting given up/i.test(head)) kind = 'done'
    const workMatch = head.match(/#([A-Za-z]*\d+)/)
    const work = workMatch ? workMatch[1] : null
    let sender = null
    const byMatch = head.match(/(?:completed|cancelled|stopped) by ([^·\]]+)/) ||
                    head.match(/\bfrom ([^·\]]+)/)
    if (byMatch) sender = byMatch[1].trim()
    if (!sender) {
      const askMatch = head.match(/·\s*([^·\]]+?)\s+(?:asks before continuing|answered your question|asked during)/)
      if (askMatch) sender = askMatch[1].trim()
    }
    return { kind, work, sender, head }
  }
  if (head.startsWith('Note from')) {
    return { kind: 'fyi', work: null, sender: head.slice(9).split('·')[0].trim(), head }
  }
  if (head.startsWith('Group chat')) {
    return { kind: 'fyi', work: null, sender: null, head }
  }
  if (head.startsWith('Stopped by')) {
    return { kind: 'done', work: null, sender: head.split('·')[0].replace(/^Stopped by\s*/, '').trim() || null, head }
  }
  if (head.startsWith('Waiting given up')) {
    return { kind: 'done', work: null, sender: null, head }
  }
  if (head.startsWith('Bot team setup') || head.startsWith('Background task')) return null
  return null
}

/**
 * ds-bot renders bot relays as `.bt-event` rows whose role survives only as a
 * localized prefix ("追问来自 后端开发"), and inline question cards as
 * `.bt-q-inline`. These labels are the same strings the Bot UI itself uses.
 */
export const ROLE_LABELS = [
  ['追问来自', 'ask'], ['Question from', 'ask'],
  ['答复来自', 'run'], ['Answer from', 'run'],
  ['收到回复', 'done'], ['Reply from', 'done'],
  ['静默留言来自', 'fyi'], ['Note from', 'fyi'],
  ['已由以下成员取消', 'done'], ['Cancelled by', 'done'],
  ['叫停者', 'done'], ['Stopped by', 'done'],
  ['收到消息', 'run'], ['Message from', 'run'],
]

/** Read one ds-bot event row: kind from its label, sender from the remainder. */
export function classifyEvent(text) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  if (!flat) return null
  for (const [label, kind] of ROLE_LABELS) {
    if (!flat.startsWith(label)) continue
    const sender = flat.slice(label.length).replace(/^[：:\s]+/, '').trim() || null
    return { kind, sender, label, chip: sender || label, preview: '' }
  }
  return null
}

/** Stable hue for a work or sender label. */
export function hueFor(label) {
  let h = 0
  for (let i = 0; i < label.length; i += 1) h = (h * 31 + label.charCodeAt(i)) % 360
  return 150 + (h % 200) // avoid the red band, which is reserved for "等你"
}

/** Trim a message body down to the sentence after the header. */
export function preview(text) {
  const body = String(text || '').replace(/\s+/g, ' ').trim()
  const close = body.indexOf(']')
  const rest = (close >= 0 ? body.slice(close + 1) : body).trim()
  return rest.length > 46 ? `${rest.slice(0, 46)}…` : rest
}

/** Nearest ancestor that adds no other content — the message bubble. */
function bubbleOf(el) {
  let node = el
  let guard = 0
  while (node.parentElement && node.parentElement !== document.body && guard < 12) {
    const parent = node.parentElement
    const extra = (parent.textContent || '').length - (node.textContent || '').length
    if (extra > 6) break
    node = parent
    guard += 1
  }
  return node
}

/**
 * Decorate the conversation: Bot relay rows and inline question cards first
 * (the real Bot-mode DOM), then a text fallback for plain conversations.
 */
function decorateTree(_root, seen, onFound) {
  for (const el of document.querySelectorAll('.bt-event, .bt-q-inline')) {
    if (seen.has(el)) continue
    const parsed = el.classList.contains('bt-q-inline')
      ? { kind: 'ask', sender: null, label: '提问卡', chip: '等你回答', preview: '' }
      : classifyEvent(el.textContent)
    if (!parsed) continue
    seen.add(el)
    onFound(el, parsed)
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (node.classList.contains('bt-event') || node.classList.contains('bt-q-inline')) {
        return NodeFilter.FILTER_REJECT
      }
      const first = node.firstChild
      if (!first || first.nodeType !== 3) return NodeFilter.FILTER_SKIP
      const lead = first.data.trimStart()
      return lead.charCodeAt(0) === 91 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    },
  })
  let found = 0
  let node = walker.nextNode()
  while (node && found < 120) {
    const text = (node.textContent || '').trimStart()
    if (text.length > 2 && text.length < 4000) {
      const parsed = parseHeader(text)
      if (parsed) {
        const host = bubbleOf(node)
        if (host && !seen.has(host)) {
          seen.add(host)
          onFound(host, { ...parsed, label: parsed.work ? `#${parsed.work}` : parsed.sender || '工作', chip: parsed.work ? `#${parsed.work}` : parsed.sender || '' })
          found += 1
        }
      }
    }
    node = walker.nextNode()
  }
}

function install(ctx) {
  const seen = new WeakSet()
  /** Latest row per work key, used by the console. */
  const rowsByWork = new Map()
  let panel = null
  let pill = null
  let open = false
  let focus = null
  let scheduled = false
  let disposed = false

  try { open = localStorage.getItem(PANEL_KEY) === 'open' } catch { open = false }
  try { focus = localStorage.getItem(FOCUS_KEY) || null } catch { focus = null }

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.appendChild(style)

  const keyOf = (p) => (p.work ? `W:${p.work}` : p.sender ? `B:${p.sender}` : `L:${p.label || p.kind}`)
  const labelOf = (p) => p.label || (p.work ? `#${p.work}` : p.sender || KIND_LABEL[p.kind])

  function applyFocus() {
    if (focus) document.body.setAttribute('data-attn-focus', focus)
    else document.body.removeAttribute('data-attn-focus')
    document.querySelectorAll('.attn-row[data-attn-work]').forEach((el) => {
      el.classList.toggle('attn-dimmed', Boolean(focus) && el.dataset.attnWork !== focus && el.dataset.attnKind !== 'ask')
    })
  }

  function onFound(host, parsed) {
    host.classList.add('attn-row')
    host.dataset.attnKind = parsed.kind
    if (parsed.work) host.dataset.attnWork = parsed.work
    if (parsed.sender) host.dataset.attnSender = parsed.sender
    const chip = parsed.chip || parsed.sender || ''
    if (chip) host.dataset.attnChip = chip
    host.style.setProperty('--attn-hue', String(hueFor(parsed.work || parsed.sender || 'work')))
    host.dataset.attnKey = keyOf(parsed)
    host.dataset.attnLabel = labelOf(parsed)
    host.dataset.attnPreview = parsed.preview || ''
    const prev = rowsByWork.get(keyOf(parsed))
    if (!prev || !prev.isConnected || (prev.compareDocumentPosition(host) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      rowsByWork.set(keyOf(parsed), host)
    }
  }

  function scan(root) {
    decorateTree(root, seen, onFound)
    scheduleConsole()
  }

  function counts() {
    let ask = 0; let run = 0
    rowsByWork.forEach((row) => {
      if (!row.isConnected) return
      if (row.dataset.attnKind === 'ask') ask += 1
      else if (row.dataset.attnKind === 'run') run += 1
    })
    return { ask, run }
  }

  function buildPill() {
    if (pill) return pill
    pill = document.createElement('div')
    pill.className = 'attn-pill'
    pill.innerHTML = '<span class="n zero">0</span><span class="lbl">等你</span>'
      + '<span class="sep"></span><span class="r">0 进行中</span>'
    pill.addEventListener('click', () => setOpen(!open))
    document.body.appendChild(pill)
    return pill
  }

  function liveRows() {
    let live = 0
    rowsByWork.forEach((row) => { if (row.isConnected) live += 1 })
    return live
  }

  function paintPill() {
    buildPill()
    const { ask, run } = counts()
    // Nothing decorated in this conversation: stay out of the way entirely.
    pill.hidden = liveRows() === 0
    if (pill.hidden) return
    const badge = pill.querySelector('.n')
    badge.textContent = String(ask)
    badge.classList.toggle('zero', ask === 0)
    pill.querySelector('.lbl').textContent = ask > 0 ? '等你处理' : '没有等你的事'
    pill.querySelector('.r').textContent = `${run} 进行中`
  }

  function buildPanel() {
    if (panel) return panel
    panel = document.createElement('div')
    panel.className = 'attn-panel'
    panel.innerHTML = ''
    const hd = document.createElement('div')
    hd.className = 'hd'
    hd.innerHTML = '<b>任务台</b><span class="x" title="收起">×</span>'
    hd.querySelector('.x').addEventListener('click', () => setOpen(false))
    const bd = document.createElement('div')
    bd.className = 'bd'
    const ft = document.createElement('div')
    ft.className = 'ft'
    ft.innerHTML = '<span data-act="clear">清除聚焦</span><span data-act="top">回到最新</span>'
    ft.querySelector('[data-act="clear"]').addEventListener('click', () => {
      focus = null
      try { localStorage.removeItem(FOCUS_KEY) } catch {}
      applyFocus(); paintPanel()
    })
    ft.querySelector('[data-act="top"]').addEventListener('click', () => {
      const rows = document.querySelectorAll('.attn-row')
      const last = rows[rows.length - 1]
      if (last) last.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
    panel.append(hd, bd, ft)
    document.body.appendChild(panel)
    return panel
  }

  function paintPanel() {
    buildPanel()
    const body = panel.querySelector('.bd')
    body.textContent = ''
    const groups = { ask: [], run: [], done: [] }
    rowsByWork.forEach((row, key) => {
      if (!row.isConnected) { rowsByWork.delete(key); return }
      const kind = row.dataset.attnKind
      if (groups[kind]) groups[kind].push(row)
    })
    let total = 0
    for (const section of SECTIONS) {
      const rows = groups[section.id]
      if (!rows.length) continue
      total += rows.length
      const sec = document.createElement('div')
      sec.className = 'attn-sec'
      const st = document.createElement('div')
      st.className = 'st'
      st.innerHTML = `<i style="background:${KIND_COLOR[section.id]}"></i>${section.title}<span class="c">${rows.length}</span>`
      sec.appendChild(st)
      for (const row of rows.slice(0, section.id === 'done' ? 6 : 30)) {
        const item = document.createElement('div')
        item.className = 'attn-item'
        const k = document.createElement('span')
        k.className = 'k'
        k.textContent = row.dataset.attnLabel || '·'
        const t = document.createElement('div')
        t.className = 't'
        const w = document.createElement('div')
        w.className = 'w'
        w.textContent = row.dataset.attnSender || KIND_LABEL[row.dataset.attnKind] || ''
        const s = document.createElement('div')
        s.className = 's'
        s.textContent = row.dataset.attnPreview || ''
        t.append(w, s)
        item.append(k, t)
        item.title = '点击定位'
        item.addEventListener('click', () => {
          const work = row.dataset.attnWork
          if (work) {
            focus = work
            try { localStorage.setItem(FOCUS_KEY, work) } catch {}
            applyFocus()
          }
          row.classList.remove('attn-flash')
          void row.offsetWidth
          row.classList.add('attn-flash')
          row.scrollIntoView({ block: 'center', behavior: 'smooth' })
        })
        sec.appendChild(item)
      }
      body.appendChild(sec)
    }
    if (!total) {
      const empty = document.createElement('div')
      empty.className = 'attn-empty'
      empty.textContent = '这一段会话里还没有跨 Bot 的工作消息。'
      body.appendChild(empty)
    }
    panel.hidden = !open || liveRows() === 0
  }

  function setOpen(next) {
    open = next
    try { localStorage.setItem(PANEL_KEY, open ? 'open' : 'closed') } catch {}
    if (panel) panel.hidden = !open
  }

  function refresh() {
    scheduled = false
    if (disposed) return
    paintPill()
    paintPanel()
  }

  function scheduleConsole() {
    if (scheduled || disposed) return
    scheduled = true
    requestAnimationFrame(refresh)
  }

  const observer = new MutationObserver(() => { scheduleScan() })
  let scanTimer = null
  let scanPending = false
  let bootTimers = []

  function scheduleScan() {
    if (scanPending || disposed) return
    scanPending = true
    setTimeout(() => {
      scanPending = false
      if (!disposed) scan(document.body)
    }, 220)
  }

  function onVisible() {
    if (!disposed && document.visibilityState !== 'hidden') scan(document.body)
  }

  function start() {
    buildPill()
    paintPanel()
    applyFocus()
    scan(document.body)
    observer.observe(document.body, { childList: true, subtree: true })
    // Sessions render in stages: catch late paints without depending on mutations.
    bootTimers = [400, 1200, 3000, 6000].map((ms) => setTimeout(() => { if (!disposed) scan(document.body) }, ms))
    scanTimer = setInterval(() => {
      if (!disposed && document.visibilityState !== 'hidden') scan(document.body)
    }, 4000)
    document.addEventListener('visibilitychange', onVisible)
    refresh()
  }

  start()

  return () => {
    disposed = true
    observer.disconnect()
    if (scanTimer) clearInterval(scanTimer)
    for (const timer of bootTimers) clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
    document.querySelectorAll('.attn-row').forEach((el) => {
      el.classList.remove('attn-row', 'attn-flash', 'attn-dimmed')
      for (const key of ['attnKind', 'attnWork', 'attnSender', 'attnChip', 'attnKey', 'attnLabel', 'attnPreview']) {
        delete el.dataset[key]
      }
      el.style.removeProperty('--attn-hue')
    })
    document.body.removeAttribute('data-attn-focus')
    panel?.remove()
    pill?.remove()
    style.remove()
    panel = null; pill = null
  }
}

export const name = SOURCE
export const inject = []

export function apply(ctx) {
  try {
    globalThis.__dshChatAttention = {
      version: '0.2.0',
      stats: () => ({
        rows: document.querySelectorAll('.attn-row').length,
        kinds: [...document.querySelectorAll('.attn-row')].reduce((acc, el) => {
          acc[el.dataset.attnKind] = (acc[el.dataset.attnKind] || 0) + 1
          return acc
        }, {}),
      }),
    }
  } catch {}
  if (typeof document === 'undefined') return
  if (typeof ctx?.effect === 'function') {
    ctx.effect(() => install(ctx), 'dsh-chat-attention: decorate conversation')
  } else {
    install(ctx)
  }
}
