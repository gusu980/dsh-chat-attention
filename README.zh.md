# dsh-chat-attention

给 **DeepSeek Harness** 的会话流补上「工作项」这一维。

当一个大总管 Bot 并行调度十几个子 Bot 时，它的聊天流里会混进大量
`[Work #W9 · 后端开发 asks before continuing]` 这样的跨 Bot 消息。这个插件把
它们从「长得一样的消息」变成**一眼能分出状态和归属**的行：

- **三档状态色条**：红的在等你、蓝的在跑、绿的已完成、灰的是知会
- **工作链徽标**：右上角 `#W9 · 后端开发`，同一条链同一种颜色
- **任务台面板**：按「等你处理 / 进行中 / 已完成」聚合，点一下跳到那条消息
- **聚焦模式**：点任务台里的某一项，其他链自动淡出

纯客户端插件，不改模型上下文、不上传任何数据；停用后所有标记立即消失。

## 效果

```
[Work #W9 from 大总管 · reply closes work]        ← 原本：一条普通消息
▌ [Work #W9 · 后端开发 asks before continuing]   ← 现在：红色左轨 + 徽标
```

右上角的胶囊按钮显示「N 等你处理」，点开就是任务台。

## 安装

要求：DeepSeek Harness ≥ 0.2（Web 端），profile 已启用 bundle 机制。

```bash
cd ~/.dsh/profiles/web
pnpm add github:gusu980/dsh-chat-attention
```

然后在 `package.json` 的 `dsh.profile.bundles` 数组里加一行：

```json
"dsh-chat-attention"
```

重启 DSH Desktop 或 `dsh web`。

> 也可以从源码目录安装：`pnpm add /path/to/dsh-chat-attention`。

## 卸载

从 `dsh.profile.bundles` 里删掉那一行，然后 `pnpm remove dsh-chat-attention`，
重启。残留的只有 localStorage 里两个键（面板开合、聚焦对象），删掉即可。

## 限制

- 靠消息正文里的 `[Work …]` 头部识别，不依赖 DSH 内部类名；头部文案变了会静默降级（只是不再标记，不会报错）
- 只在**会话流里**做视觉标注，不会改变消息顺序，也不做物理折叠
- 任务台的「等你处理」指**子 Bot 在等大总管的回答**（`asks before continuing`）。你自己的提问卡/审批卡仍是 DSH 原生交互，本插件不给它们计数

## 开发

```bash
node tools/test.mjs      # 头部解析单测
node tools/build.mjs     # 生成 lib/client.js（ModuleLoader 外壳）
```

`test/harness.html` 是一个假会话流页面，可直接在浏览器打开验证装饰、面板和清理。

## License

MIT
