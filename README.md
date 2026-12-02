# dsh-chat-attention

Adds the missing dimension to a DeepSeek Harness conversation: **the work item**.

When a lead Bot fans work out to a dozen teammates, its stream fills with
`[Work #W9 · 后端开发 asks before continuing]` messages that all look alike.
This plugin turns them into rows you can read at a glance:

- **Three-state rail** — red: waiting on you · blue: running · green: done · grey: FYI
- **Chain badge** — `#W9 · 后端开发` in the corner, one hue per work item
- **Task console** — groups rows into waiting / running / done, click to jump
- **Focus mode** — click one item and every other chain fades out

Pure client plugin: no model context changes, nothing leaves the page, and
disabling it removes every trace.

## Install

```bash
cd ~/.dsh/profiles/web
pnpm add github:gusu980/dsh-chat-attention
```

Add `"dsh-chat-attention"` to `dsh.profile.bundles` in that `package.json`, then
restart DSH Desktop or `dsh web`.

## Limits

- Detection reads the `[Work …]` header in the message body, not internal class
  names — if the wording changes, decoration silently stops instead of breaking.
- Visual only: message order is untouched and nothing is physically collapsed.
- "Waiting" means a **teammate is waiting on the lead**. Your own question and
  approval cards stay native to DSH and are not counted here.

## Development

```bash
node tools/test.mjs      # header parsing tests
node tools/build.mjs     # writes lib/client.js in the ModuleLoader shell
```

Open `test/harness.html` in a browser to check decoration, panel and cleanup.

MIT
