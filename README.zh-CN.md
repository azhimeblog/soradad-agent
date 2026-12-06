# 🏡 HFT Agent：给 Claude Code 派活的虚拟办公室

<p align="center">
  <a href="README.md">ภาษาไทย</a> · <a href="README.en.md">English</a> · <b>简体中文</b>
</p>

这是一个像素风办公室：**电脑里的每个工作文件夹就是一个房间**，每个房间都有一个专属的小助手。
用日常语言输入任务，小助手会走到工位，在该文件夹里运行 [Claude Code](https://docs.claude.com/en/docs/claude-code/overview)。完成后会弹出通知，结果也会保存下来供你检查。
也可以把办公室设为桌面壁纸，让它一直在桌面图标后面运行。

![办公室总览](docs/images/01-overview.png)

<p align="center">
  <a href="https://github.com/seohft-create/hft-agent/releases/latest"><b>⬇️ 下载安装程序（Windows）</b></a> · <a href="DEVLOG.md"><b>📓 开发日志（泰语）</b></a>
</p>

> **语言说明：** 应用界面目前**只有泰语**，截图里的界面也是泰语。任务可以用任何语言输入，AI 会用你使用的语言回复。

---

## ✨ 功能

### 🚀 给单个房间派任务
点击房间或角色，打开 **派任务** 标签页，输入需求，然后选择一种模式：

- **只读**
- **可修改文件**
- **📋 先做计划**

老板（一只熊）会把任务送到工位，小助手随即在该房间的文件夹里开始工作。可以附加文件、链接，或整个文件夹。

![派任务](docs/images/02-assign-task.png)

### ✅ 检查结果
任务完成后，小助手会把结果交给老板。结果显示在 **检查** 标签页，以表格、标题和列表排版。

在这里你可以：
- 接着原任务继续追问
- 重新运行任务
- 打开生成的文件

![任务结果](docs/images/03-task-result.png)

### 📁 浏览房间里的文件
**文件** 标签页可以在应用内预览以下文件，也可以在资源管理器中打开：
- Markdown
- CSV（显示为表格）
- HTML
- 图片
- 视频

新文件会带“新”标记。

![房间文件](docs/images/04-room-files.png)

### 👥 团队：一条命令，多个部门
把房间分组成团队，例如市场部、后勤部。之后你可以：
- 在一个页面查看所有房间的状态
- **一条命令同时发给所有部门**
- 逐个部门对比结果

![团队总览](docs/images/05-team.png)

### 🔗 部门之间自动交接
小助手可以把下一步交给其他部门。例如：调研 → 写作 → 视频 → 上传。

每条任务链可以选择：
- **自动执行**：下一步自动开始。
- **每步先问我**：每一步都需要你批准。

任务链默认最多 8 步，超过需要你批准。可以在应用里批准，也可以在 Discord 或 Telegram 里回复批准。

### @ 引用其他对话
在任意任务输入框里输入 `@`，即可引用另一个 Claude Code 对话或之前的任务。小助手会拿到那段对话作为上下文，无需复制粘贴。

### 🤖 多种 AI，可选模型
支持以下引擎：

| 引擎 | 运行方式 |
|---|---|
| **Claude Code** | `claude` 命令行 |
| **Gemini** | Antigravity CLI `agy` |
| **ChatGPT** | Codex CLI |
| **Kimi**（Moonshot） | 通过 Claude Code 运行，需你自己的 API key |
| **OpenRouter** | 通过 Claude Code 运行，需你自己的 API key |

可以按任务选择引擎，也可以给每个房间设置默认的 AI 和模型。例如简单任务用 Haiku 或 Gemini Flash。

某个 AI **用量到上限或登录过期** 时，任务可以自动转给其他 AI。只有在你允许时，Kimi 和 OpenRouter 才会被用作备用。

**📊 按钮** 显示 Claude 和 ChatGPT 在 5 小时周期与每周周期里剩余的额度，以及各自的重置时间。

![选择 AI 和模型](docs/images/11-ai-model.png)

### 📋 先做计划，再动手
在 **先做计划** 模式下，小助手会先查看文件夹并提出计划，但不做任何改动。计划包括：
- 步骤
- 要修改的文件
- 要运行的命令
- 需要问你的问题

然后由你选择：
- **✅ 批准**（可修改文件，或完全权限）
- **🔁 修改计划**
- **✕ 拒绝**

这比一开始就给完全权限更安全。

![先做计划](docs/images/17-plan-first.png)

### 🔔 通知与手机远程操作（Discord / Telegram）
以下事件会发送到你的聊天：
- 任务完成
- 计划等待批准
- 任务遇到问题
- 升级
- **你自己发起的 Claude Code 对话已回复**

在手机上你可以：
- **回复通知消息** 来继续那个任务
- 输入 `房间名: 任务` 来派新任务
- 发送不带房间名的消息，然后用按钮选择分类和房间

只有用一次性配对码配对过的账号才能发命令。从聊天发起的任务都从 **先做计划** 开始。

![Discord / Telegram 通知](docs/images/18-notify.png)

### ⏰ 任务队列与定时任务
设置可以同时运行的任务数量。同一个房间一次只做一个任务，其余的排队等待。

定时任务可以设为：
- 运行一次
- 每天
- 指定星期几
- 每隔 N 小时

![定时与队列](docs/images/12-schedule-queue.png)

### 🖼️ 回答里直接显示图片和视频
AI 生成或提到的文件会 **直接显示在对话里**。右键图片或文件名可以：
- 预览
- 在资源管理器中显示
- 用其他程序打开
- 复制路径

![回答中的图片](docs/images/13-inline-media.png)

### 🎮 等级与 Diablo 风格界面
每个房间的小助手 **完成任务可获得经验值**，升级时会庆祝 🎉。

界面可以在 **像素** 和 **Diablo** 两种风格之间切换。Diablo 风格会显示进行中任务和今日已完成任务的法球，以及整个办公室的经验条。

| LEVEL UP! | Diablo 界面 |
|---|---|
| ![升级](docs/images/15-level-up.png) | ![Diablo 界面](docs/images/14-diablo-ui.png) |

### 🏙️ 十种办公室场景
- 🌲 森林小木屋
- 🏙️ 城市极简办公室
- 🏥 医院
- 🚀 科幻
- 🎤 KTV 包厢
- 🏘️ 可爱小镇
- 🌸 自然小镇
- 🐱 猫咪办公室
- 🏜️ 沙漠商会
- 🏰 王都广场（MMO）

昼夜跟随电脑时钟变化。

| 🏙️ 城市 | 🏥 医院 | 🚀 科幻 |
|---|---|---|
| ![城市](docs/images/08-scene-city.png) | ![医院](docs/images/09-scene-hospital.png) | ![科幻](docs/images/10-scene-scifi.png) |

### 🏰 王都广场：MMO 风格的办公室
每个部门都是广场周围的一家店铺，小助手们会四处走动，还有阳光、阴影和路灯。

广场带有 **MMO 风格的 HUD**：
- 状态窗口：HP 表示空闲部门的比例，SP 表示整个办公室的经验值。
- 小地图，点击圆点即可打开对应部门。
- 世界聊天框，输入任务后按 Enter 即可派发。
- 任务、团队、日程等菜单按钮。

![王都广场 MMO](docs/images/19-plaza-mmo.png)

点击店铺即可打开部门，场景不会重新绘制，角色可以继续流畅地走动。

![在广场中打开部门](docs/images/20-plaza-room.png)

### 🧭 等距视角 · ❄️ 下雪
王都广场现在默认以**等距（isometric）视角**打开。店铺、喷泉、树木、广场四周的楼房和石板地面都是全新绘制的。角色照常走动、进店，账户看板仍在全息投影上。
- HUD 菜单中的 **🧭 视角** 按钮可在等距视角和原来的正面视角之间切换，并会记住你的选择。
- **❄️ 下雪** 按钮开关飘雪。雪只在王都广场出现，默认开启；如果系统设置了"减少动态效果"，雪花会保持静止。

![等距视角的王都广场与飘雪](docs/images/27-plaza-iso.png)

### 💹 来自 SORADAD 的 MT5 账户
在 ⚙️ 设置 › 💹 SORADAD 账户 中填入 soradad.com 的 API key。只读访问，应用无法下单，key 只保存在本机。

之后可以在三个地方查看账户：
- 顶栏的 💹 按钮：今日总盈利和在线账户数。
- **王都广场全息投影上的看板**：大字显示今日盈利，每个账户一行，包括状态 🟢🟡🔴、今日盈利和当前回撤（DD），有问题的账户排在最前。
- 点击按钮或看板会打开完整的账户窗口：余额与净值、本月盈利和每日盈利图表。

数据约每 3 分钟自动刷新。

![全息投影上的 SORADAD 账户看板](docs/images/25-plaza-ports.png)

### 🎨 装修店铺 · 🏜️ 商会 · 🐱 猫咪办公室
**装修** 按钮可以为每个部门选择店面、桌子或房间以及角色，选项会根据当前场景变化。

| 🎨 装修店铺 | 🏜️ 沙漠商会 | 🐱 猫咪办公室 |
|---|---|---|
| ![装修](docs/images/21-plaza-decor.png) | ![商会](docs/images/22-market.png) | ![猫咪办公室](docs/images/23-cathouse.png) |

### 🛡️ RPG / 🗡️ MMO 皮肤与 2D 游戏图标
界面共有 7 种皮肤：🎮 像素、💼 专业、⚔️ Diablo、🐉 D&D、🫧 柔光玻璃、🗡️ 经典 MMO、🛡️ RPG 冒险。

在 **RPG** 和 **MMO** 皮肤下，顶栏、底栏和菜单中的表情符号会换成与场景风格一致的 **56 个 2D 游戏图标**。

![2D 游戏图标](docs/images/24-game-icons.png)

### 🎨 角色与 lofi 音乐
共有 20 个角色和 4 只猫，点击猫可以摸摸头 🐱。

你可以：
- 调整衣服、头发和肤色
- 给办公室起名
- 选择人类或动物角色
- 使用深色模式和 8-bit 音效

🎵 按钮会播放在本机实时生成的 lofi 音乐。没有版权问题，不会循环重复，还可以加上雨声。

![角色设置](docs/images/06-characters.png)

### 🌲 壁纸模式
在托盘图标菜单里开启。开启后，办公室会 **位于桌面图标后面**，代替原来的壁纸。所有按钮都会隐藏，只显示场景，角色会走来走去、互相聊天。不需要安装其他壁纸软件。

![壁纸模式](docs/images/07-wallpaper.png)

### 其他
- ➕ **从任意文件夹添加部门：** 选择文件夹，或把文件夹拖到场景上。
- 💬 **查看你的 Claude Code 对话：** 列出最近 14 天在该房间文件夹里进行过的所有对话。可以在应用里回复，或跳转到 Claude 桌面应用中的对应对话。
- 📤 **YouTube Shorts 上传队列：** 每次上传都 **必须先经过你批准**。
- 👤 **多个 Claude 账号：** 一个账号到上限时，自动切换到另一个。
- 🔔 **Windows 通知：** 任务完成、遇到问题、有视频等待上传批准时都会提醒。
- 🚀 **开机自启：** 关闭窗口后，办公室仍在托盘里继续运行。
- 🔄 **自动更新：** 无需重新安装。

---

## 🧭 工作原理

```mermaid
flowchart LR
  U["你<br/>输入任务"] --> A["Office Agent 应用<br/>（窗口 / 壁纸）"]
  A <--> S["本地服务器<br/>localhost:4777"]
  S -- "claude -p ...（在房间文件夹中）" --> C["Claude Code<br/>你的账号"]
  C -- "读取 / 修改文件" --> F[("工作文件夹<br/>桌面上")]
  S -- "结果 + 状态" --> A
  A -- "通知" --> U
```

- 一切都 **在你自己的电脑上** 运行。服务器只监听 `127.0.0.1`，局域网里的其他电脑无法访问。
- 每个任务都是在该房间的文件夹里调用 `claude`，使用你在这台电脑上登录的 Claude 账号。
- **只读** 模式没有写权限。**可修改文件** 模式只能修改该房间文件夹内的文件。

---

## 📦 安装（Windows 10 / 11）

1. 从 [Releases](https://github.com/seohft-create/hft-agent/releases/latest) 下载 `Office-Agent-Setup-x.y.z.exe`。
2. 双击安装。如果出现蓝色的 **“Windows 已保护你的电脑”** 界面，点击 **更多信息 → 仍要运行**。
   - 出现这个界面是因为安装程序还没有用付费证书签名。
   - 应用只为当前用户安装，不需要管理员权限。
3. 如果还没有 **Claude Code**，请先安装。打开 PowerShell 并粘贴：
   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```
   然后输入 `claude`，用你的账号登录一次。
   应用启动时也会检查 Claude Code。如果没有安装，会显示安装方法和复制按钮。

> 不需要安装 Node.js 或 Electron，安装程序已包含所有内容。

**可选扩展：**
- **其他命令行工具：** Gemini（`agy`）和 ChatGPT（Codex CLI）。
- **Kimi / OpenRouter：** 需要 API key，在 ⚙️ 设置 → 🤖 AI 里添加。
- **Discord 或 Telegram：** 用于通知的机器人，在 ⚙️ 设置 → 🔔 里设置。

## 🖱️ 使用方法

| 操作 | 方法 |
|---|---|
| 打开办公室 | 开始菜单或桌面上的 **Office Agent**，或点击托盘里的小房子图标 |
| 关闭窗口 | ✕ 只是隐藏，办公室继续工作 |
| 全部菜单 | **右键托盘里的小房子图标** |
| 开关壁纸模式 | 菜单 → 🌲 壁纸模式 |
| 开机自启 | 菜单 → 🚀 开机自启 |
| 更换办公室文件夹 | 菜单 → 📂 办公室文件夹（默认：桌面） |
| 彻底退出 | 菜单 → ⏻ 退出。如果有任务在运行，会先询问。 |

**房间** 就是办公室文件夹里的子文件夹。新建一个文件夹，就多一个房间。也可以在场景里点击“+ 添加部门”。

## 🔄 更新

应用在启动时和之后每 4 小时检查一次 Releases。更新会在后台静默下载，然后弹出 **“可以更新”** 通知。点击即可重启更新，或者等下次退出时自动安装。数据和设置都会保留。

## 🔒 数据存放位置

| 内容 | 位置 |
|---|---|
| 任务、团队、办公室名称、角色、账号 | `%APPDATA%\Office Agent\data\` |
| 应用设置和日志 | `%APPDATA%\Office Agent\settings.json`、`server.log` |
| 机器人 token 和 API key | `%LOCALAPPDATA%\OfficeAgent\` |
| 你真正的工作文件 | 你自己的房间文件夹。应用不会移动或上传它们。 |

只有以下情况数据会离开你的电脑：
- **Claude Code：** 照常把你的请求发送去处理。
- **你主动开启的可选服务：** Kimi 或 OpenRouter、Discord 或 Telegram，以及 YouTube。YouTube 上传只会在你逐个批准后进行。

**卸载：** 设置 → 应用 → Office Agent → 卸载。如果还想删除所有数据，请删除 `%APPDATA%\Office Agent` 和 `%LOCALAPPDATA%\OfficeAgent`。

---

## 🛠️ 开发者

```powershell
npm install              # 首次
npm start                # 从源码运行桌面应用（修改后关闭再打开即可）
npm run server           # 或只运行服务器，然后打开 http://localhost:4777
```

| 文件 | 作用 |
|---|---|
| `server.js` | 本地服务器，纯 Node、无额外依赖：房间、文件、任务、对话、团队、账号、交接链 |
| `providers.js` · `public/providers-ui.js` | Kimi / OpenRouter，通过兼容 Anthropic 的 base URL 用 Claude Code 运行 |
| `youtube.js` | YouTube Shorts 上传队列，使用你自己的 OAuth |
| `notify.js` · `public/notify-ui.js` | 通过 Discord（Gateway WebSocket）和 Telegram（long polling）发送通知、接收命令，以及设置页面 |
| `usage.js` · `public/usage-ui.js` | 各 AI 的剩余额度和续费日期 |
| `public/` | 网页界面。`pixel.js` 等距引擎，`pixel-chars.js` 角色，`office.js` 场景，`life.js` 行为，`app.js` 界面 |
| `public/chains.js` · `mention.js` | 交接链面板和 @ 引用选择器 |
| `public/schedule.js` · `ui.js` · `music.js` | 定时与队列、界面皮肤、lofi 音乐（Web Audio） |
| `desktop/main.js` · `preload.js` | Electron 应用：托盘、壁纸、通知、自动更新 |
| `desktop/wallpaper.ps1` | 把窗口嵌到桌面图标后面（支持 Windows 11 24H2+ 及更早版本） |
| `tools/` | `release.ps1` 发布，`save-gh-token.ps1` 保存 token，`screenshots.js` 文档截图 |

环境变量：

| 变量 | 作用 |
|---|---|
| `PORT` | 服务器端口（默认 4777） |
| `OFFICE_ROOT` | 办公室文件夹 |
| `OFFICE_DATA` | 数据文件夹 |
| `OFFICE_SECRETS` | token 和 key 的存放文件夹 |

> **新增服务器会加载的 `.js` 文件时，也要把它加到 `package.json` 的 `build.files` 里。** 否则安装后的应用找不到这个文件。发布前请用 `npx electron-builder --win --dir` 测试打包后的版本。

### 发布新版本
1. 仅首次：用 `npm run release:token` 加密保存 GitHub token（`repo` 权限）。
2. 修改 `package.json` 里的 `version`，在 [DEVLOG.md](DEVLOG.md) 添加条目，并提交到 `main`。
3. 运行 `npm run release:auto`。它会推送代码、构建 `Setup.exe`、创建 Release、检查上传的文件，并让 `latest.yml` 与实际的 `.exe` 一致。已安装的应用会自动更新。
4. 只在本地构建、不发布：运行 `npm run dist`，输出在 `dist/`。

### 文档截图
`node tools/screenshots.js` 会用虚构数据建一个示例办公室，再用本机的 Chrome 截取 1600×960 的截图，保存到 `docs/images/`。每次界面改动后都可以运行。
