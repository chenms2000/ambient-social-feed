# 场外回声（Ambient Social Feed）

一个独立于角色卡的 SillyTavern 浏览器扩展。它读取当前角色卡字段与最近 6 轮非系统聊天，通过当前已配置的聊天 API 在后台生成豆瓣小组体或微博体内容，并仅在自己的浮动面板中展示。每次固定生成 3 篇：平衡帖、吹帖、黑帖。

## 隔离边界

- 调用 `SillyTavern.getContext().generateRaw(...)`，不会创建正常聊天楼层。
- 不调用消息写入、prompt injection、世界书或变量写入接口。
- 生成结果只保存在当前页面 DOM 中；不会写入扩展设置，刷新或切换聊天即清空。
- 模型只生成 JSON 数据；界面通过 `textContent` 组装 HTML，避免执行模型返回的标签或脚本。
- 会持久化的只有内容形态和固定上下文轮次；插件不保存输出长度，也不覆盖当前模型/API预设。

## 安装

当前静态目标版本为 SillyTavern `1.18.0+`。

在 SillyTavern 中打开“扩展”→“安装扩展”，粘贴以下 Git 仓库地址并确认安装：

```text
https://github.com/chenms2000/ambient-social-feed
```

安装完成后刷新页面，并在扩展管理器中确认“Ambient Social Feed / 场外回声”已经启用。扩展会根据仓库更新检查新版本。也可以将本仓库克隆或复制到当前 SillyTavern 用户的 `extensions/ambient-social-feed` 目录后重载。

启用后，聊天页面右下方会出现圆形入口。选择“豆瓣小组”或“微博”后点击生成；上下文固定为最近 6 轮。豆瓣小组模式包含小组信息、长话题正文、回应/转发/赞/收藏和 8–14 条回应；微博模式包含账号、认证、时间来源、话题、转评赞和 10–16 条热门评论。插件不设置输出 token 上限，实际长度完全沿用当前 SillyTavern 模型、预设和服务端限制。

三篇按固定顺序显示：

- 平衡：优点、疑点与评论区不同立场并存。
- 吹：以欣赏和维护为主，同时保留少量不买账的声音。
- 黑：以尖锐质疑、阴阳和挑刺为主，同时保留辩护与温和反驳；不允许捏造严重事实。

当前版本仅支持单角色聊天；群聊会显示明确提示而不会猜测应使用哪张角色卡。

## 开发检查

```powershell
npm test
npm run check
```

清单与能力契约可使用 `sillytavern-extension-dev` 提供的验证脚本进一步检查。真实运行时仍需验证安装、启停、API 连通、生成结果、聊天切换清理与移动端布局。

## API 依据与真实运行门禁

版本敏感符号以 SillyTavern `1.18.0` 的固定提交 `8172dcd0ee672d3cd9a5e5f7af134f91a45cd2b8` 为静态依据：

- `SillyTavern.getContext()`、`chat`、`getCharacterCardFields`、`generateRaw` 与扩展设置来自固定版本的 [`public/scripts/st-context.js`](https://github.com/SillyTavern/SillyTavern/blob/8172dcd0ee672d3cd9a5e5f7af134f91a45cd2b8/public/scripts/st-context.js)。
- `generateRaw({ prompt, trimNames })` 的对象参数与后台返回行为来自固定版本的 [`public/script.js`](https://github.com/SillyTavern/SillyTavern/blob/8172dcd0ee672d3cd9a5e5f7af134f91a45cd2b8/public/script.js#L3922-L4092)；省略 `responseLength` 时不会启用插件级临时长度覆盖。
- 置信度：高（固定版本官方源码）；运行时检查：尚未在用户实例执行。

安装后应逐项确认：扩展管理器可见；启用后入口出现；禁用后 DOM 与监听器清理；当前 API 每次可完成“平衡、吹、黑”3 篇豆瓣小组体或微博体生成；聊天消息数在生成前后不变；切换聊天后结果清空；刷新后不恢复旧的输出长度设置；窄屏布局可操作。
