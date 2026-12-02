// Unit tests for the pure part of the client: header parsing and helpers.
// Run with `node tools/test.mjs` (no dependencies).

import { parseHeader, hueFor, preview } from '../src/client.mjs'

const cases = [
  ['[Work #W9 from 大总管 · reply closes work; call ask_back if blocked]\n报表模块先看索引。', { kind: 'run', work: 'W9', sender: '大总管' }],
  ['[Work #W9 · 后端开发 asks before continuing · call answer_work to unblock or cancel_work to stop]\n字段口径用哪个？', { kind: 'ask', work: 'W9', sender: '后端开发' }],
  ['[Work #W9 completed by 后端开发 · closed; reply [PASS] if nothing needs to be told to the user]\n索引加好了。', { kind: 'done', work: 'W9', sender: '后端开发' }],
  ['[Work #W9 · 后端开发 answered your question · continue and reply when done]\n用的是支付时间。', { kind: 'run', work: 'W9', sender: '后端开发' }],
  ['[Work #W3 · 前端开发 asks before continuing · for the work 大总管 asked you for; your answer goes to 大总管 once everything you handed on is back]', { kind: 'ask', work: 'W3', sender: '前端开发' }],
  ['[Work #W12 completed by 文档沉淀 · closed]', { kind: 'done', work: 'W12', sender: '文档沉淀' }],
  ['[Work #W7 cancelled by 发布运维 · no reply needed]', { kind: 'done', work: 'W7', sender: '发布运维' }],
  ['[Note from 测试验收 · FYI only, no reply needed]\n登录问题复现了。', { kind: 'fyi', work: null, sender: '测试验收' }],
  ['[Group chat "Launch" · new message]', { kind: 'fyi', work: null, sender: null }],
  ['[Work from 运维 · the user sees your reply here]', { kind: 'run', work: null, sender: '运维' }],
  ['[Stopped by 后端开发 · no reply needed]', { kind: 'done', work: null, sender: '后端开发' }],
  ['[Work #W4 failed · 测试验收]\ncould not complete this work', { kind: 'done', work: 'W4', sender: null }],
  ['[Waiting given up · 大总管 did not hand back this work]', { kind: 'done', work: null, sender: null }],
  ['[Bot team setup]\n你好', null],
  ['你好，帮我看看报表', null],
  ['', null],
  ['[]', null],
  ['[Result of a long run] plain text', null],
]

let failed = 0
for (const [input, expected] of cases) {
  const got = parseHeader(input)
  const ok = expected === null
    ? got === null
    : Boolean(got) && got.kind === expected.kind && got.work === expected.work && (expected.sender === undefined || got.sender === expected.sender)
  if (!ok) {
    failed += 1
    console.error('FAIL:', JSON.stringify(input.slice(0, 60)))
    console.error('  expected', JSON.stringify(expected))
    console.error('  got     ', JSON.stringify(got))
  }
}

// preview drops the header and keeps the first sentence
const previewCases = [
  ['[Work #W9 from 大总管 · reply closes work]\n报表模块的分页查询有性能瓶颈，先看索引。', '报表模块的分页查询有性能瓶颈，先看索引。'],
  ['[Note from 测试验收 · FYI only]', ''],
]
for (const [input, expected] of previewCases) {
  const got = preview(input)
  if (got !== expected) {
    failed += 1
    console.error('FAIL preview:', JSON.stringify(input), 'expected', JSON.stringify(expected), 'got', JSON.stringify(got))
  }
}

// hues stay inside the non-red band and are stable per label
const hues = ['W9', 'W3', 'W12', '后端开发', '测试验收'].map(hueFor)
const inBand = hues.every((h) => Number.isInteger(h) && h >= 150 && h < 350)
const stable = hueFor('W9') === hueFor('W9')
if (!inBand || !stable) {
  failed += 1
  console.error('FAIL hue:', hues, { inBand, stable })
}

if (failed > 0) {
  console.error(`\n${failed} failing case(s)`)
  process.exit(1)
}
console.log(`ok — ${cases.length} header cases, ${previewCases.length} preview cases, hue band ok`)
