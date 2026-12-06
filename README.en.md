# 🏡 HFT Agent: a virtual office for Claude Code

<p align="center">
  <a href="README.md">ภาษาไทย</a> · <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

A pixel-art office where **every work folder on your computer is a room**. Each room has its own little agent.
Type a task in plain language. The agent goes to its desk and runs [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) in that folder. When it finishes, you get a notification and the result is saved for review.
You can also run the office as your desktop wallpaper, behind your desktop icons.

![Office overview](docs/images/01-overview.png)

<p align="center">
  <a href="https://github.com/seohft-create/hft-agent/releases/latest"><b>⬇️ Download the installer (Windows)</b></a> · <a href="DEVLOG.md"><b>📓 Devlog (Thai)</b></a>
</p>

> **Language note:** the app's interface is currently in **Thai only**. The screenshots show the Thai UI. You can still write tasks in any language. The AI replies in the language you use.

---

## ✨ Features

### 🚀 Give a task to one room
Click a room or its character, open the **Assign task** tab, type what you want, and choose one of these modes:

- **Read only**
- **Can edit files**
- **📋 Plan first**

The boss (a bear) walks the task over to the desk, and the agent starts working in that room's folder. You can attach files, links or whole folders.

![Assign a task](docs/images/02-assign-task.png)

### ✅ Review the work
When a task is done, the agent hands it to the boss. The result appears in the **Review** tab, formatted with tables, headings and lists.

From there you can:
- send a follow-up on the same task
- run the task again
- open the files it produced

![Task result](docs/images/03-task-result.png)

### 📁 Browse files in a room
The **Files** tab previews these files inside the app, or you can open them in Explorer:
- Markdown
- CSV, shown as a table
- HTML
- images
- video

New files get a "new" badge.

![Room files](docs/images/04-room-files.png)

### 👥 Teams: one command, many departments
Group rooms into teams, such as Marketing or Back office. You can then:
- see the status of every room on one page
- send **one command to every department at once**
- compare the results side by side

![Team overview](docs/images/05-team.png)

### 🔗 Departments hand work to each other
An agent can pass the next step to another department. For example, research goes to writing, then to video, then to upload.

For each chain you choose:
- **Run automatically**: the next step starts by itself.
- **Ask before each step**: you approve every step.

A chain stops after 8 steps unless you approve more. You can approve steps from the app, or by replying in Discord or Telegram.

### @ Mention other chats
Type `@` in any task box to pull in another Claude Code chat or an earlier task. The agent gets that conversation as context, so you don't need to copy and paste.

### 🤖 Several AIs, and the model of your choice
These engines are supported:

| Engine | Runs through |
|---|---|
| **Claude Code** | `claude` CLI |
| **Gemini** | Antigravity CLI `agy` |
| **ChatGPT** | Codex CLI |
| **Kimi** (Moonshot) | Claude Code harness, with your own API key |
| **OpenRouter** | Claude Code harness, with your own API key |

You can pick the engine for each task, or set a default AI and model for each room. For example, use Haiku or Gemini Flash for simple work.

If one AI **hits its usage limit or its login expires**, the task can move to another AI automatically. Kimi and OpenRouter are only used as a fallback if you allow it.

The **📊 button** shows how much of the 5-hour and weekly limits you have left for Claude and ChatGPT, and when each one resets.

![Choose AI and model](docs/images/11-ai-model.png)

### 📋 Plan first, then act
In **Plan first** mode, the agent reads the folder and proposes a plan without changing anything. The plan covers:
- the steps
- the files it will edit
- the commands it will run
- the questions it has for you

Then you choose:
- **✅ Approve**, with edit access or full access
- **🔁 Revise**
- **✕ Reject**

This is safer than giving full access from the start.

![Plan first](docs/images/17-plan-first.png)

### 🔔 Notifications and remote control (Discord / Telegram)
These events are sent to your chat:
- a task finished
- a plan is waiting for approval
- a task got stuck
- a level-up
- **a Claude Code chat you started yourself has replied**

From your phone you can:
- **reply to a notification** to continue that task
- write `room name: task` to start a new task
- send a message with no room and pick the category and room with buttons

Only the account you paired with a one-time code can send commands. Tasks started from chat begin in **Plan first** mode.

![Discord / Telegram notifications](docs/images/18-notify.png)

### ⏰ Queue and scheduled tasks
Set how many tasks can run at the same time. One room runs one task at a time, and the rest wait in the queue.

You can schedule a task to run:
- once
- every day
- on chosen weekdays
- every N hours

![Schedule and queue](docs/images/12-schedule-queue.png)

### 🖼️ Images and video right in the answer
Files the AI creates or mentions **show up in the chat**. Right-click an image or file name to:
- preview it
- show it in Explorer
- open it with another app
- copy its path

![Inline media](docs/images/13-inline-media.png)

### 🎮 Levels and a Diablo-style UI
Each room's agent earns **XP for finished tasks** and celebrates level-ups 🎉.

You can switch the interface between **Pixel** and **Diablo** styles. The Diablo style shows orbs for running tasks and tasks finished today, plus an office-wide XP bar.

| LEVEL UP! | Diablo UI |
|---|---|
| ![Level up](docs/images/15-level-up.png) | ![Diablo UI](docs/images/14-diablo-ui.png) |

### 🏙️ Ten office scenes
- 🌲 Forest cabin
- 🏙️ Minimal city office
- 🏥 Hospital
- 🚀 Sci-fi
- 🎤 KTV room
- 🏘️ Cosy small town
- 🌸 Nature town
- 🐱 Cat house office
- 🏜️ Desert trade hall
- 🏰 Capital plaza (MMO)

Day and night follow your computer's clock.

| 🏙️ City | 🏥 Hospital | 🚀 Sci-fi |
|---|---|---|
| ![City](docs/images/08-scene-city.png) | ![Hospital](docs/images/09-scene-hospital.png) | ![Sci-fi](docs/images/10-scene-scifi.png) |

### 🏰 Capital plaza: an MMO-style office
Each department is a shop around a town square. The agents walk around, with sunlight, shadows and street lamps.

The plaza has an **MMO-style HUD**:
- A status window: HP is the share of free departments, SP is the office-wide XP.
- A minimap. Click a dot to open that department.
- A world chat box. Type a task and press Enter to send it.
- Menu buttons for quests, team and schedule.

![Capital plaza MMO](docs/images/19-plaza-mmo.png)

Click a shop to open its department. The scene stays as it is, so the walking carries on smoothly.

![Opening a department in the plaza](docs/images/20-plaza-room.png)

### 🧭 Isometric view · ❄️ Snow
The capital plaza now opens in an **isometric** view. The shops, fountain, trees, the buildings around the plaza and the stone floor are all new art. Characters still walk around and visit shops, and the ports board stays on the hologram.
- The **🧭 View** button in the HUD menu switches to the original front view and back. Your choice is remembered.
- The **❄️ Snow** button turns falling snow on or off. Snow shows on the plaza only and is on by default. If your system is set to reduce motion, the snow stays still.

![Capital plaza in isometric view with snow](docs/images/27-plaza-iso.png)

### 💹 MT5 ports from SORADAD
Add your soradad.com API key in ⚙️ Settings › 💹 SORADAD ports. Access is read-only, so the app can't place trades, and the key stays on this computer.

You can then see your ports in three places:
- The 💹 button on the top bar shows today's total profit and how many ports are online.
- A **board on the plaza hologram** shows today's profit in large type and one row per port: status 🟢🟡🔴, today's profit and current DD. Ports with a problem come first.
- Clicking the button or the board opens the full ports window: Balance and Equity, this month's profit and a daily profit chart.

The data refreshes about every 3 minutes.

![SORADAD ports board on the hologram](docs/images/25-plaza-ports.png)

### 🎨 Decorate · 🏜️ Trade hall · 🐱 Cat house
The **Decorate** button picks each department's shop front, desk or room, and its character. The choices follow the scene you're using.

| 🎨 Decorate | 🏜️ Desert trade hall | 🐱 Cat house office |
|---|---|---|
| ![Decorate](docs/images/21-plaza-decor.png) | ![Trade hall](docs/images/22-market.png) | ![Cat house](docs/images/23-cathouse.png) |

### 🛡️ RPG / 🗡️ MMO skins with 2D game icons
There are 7 UI skins: 🎮 Pixel, 💼 Pro, ⚔️ Diablo, 🐉 D&D, 🫧 Soft glass, 🗡️ Classic MMO and 🛡️ RPG adventure.

In the **RPG** and **MMO** skins, the emoji on the top bar, bottom bar and menus become **56 2D game icons** that match the scenes.

![2D game icons](docs/images/24-game-icons.png)

### 🎨 Characters and lofi music
There are 20 characters and 4 cats. Click a cat to pet it 🐱.

You can:
- change clothing, hair and skin colors
- name your office
- choose human or animal characters
- use dark mode and 8-bit sounds

The 🎵 button plays lofi music generated live on your computer. It is copyright-free and never loops, and you can add rain sounds.

![Characters](docs/images/06-characters.png)

### 🌲 Wallpaper mode
Turn it on from the tray icon menu. The office then sits **behind your desktop icons** in place of the wallpaper. All buttons are hidden, so only the scene shows, and the characters walk around and chat. You don't need any wallpaper software.

![Wallpaper mode](docs/images/07-wallpaper.png)

### More
- ➕ **Add a department from any folder:** pick it, or drag the folder onto the scene.
- 💬 **See your Claude Code chats:** every chat that worked in a room's folder from the last 14 days. Reply from the app, or jump to the chat in the Claude desktop app.
- 📤 **YouTube Shorts upload queue:** every upload **always needs your approval** first.
- 👤 **Several Claude accounts:** when one hits its limit, the app switches to another automatically.
- 🔔 **Windows notifications:** for finished tasks, problems, and clips waiting for upload approval.
- 🚀 **Start with Windows:** closing the window keeps the office running in the tray.
- 🔄 **Automatic updates:** no need to reinstall.

---

## 🧭 How it works

```mermaid
flowchart LR
  U["You<br/>type a task"] --> A["Office Agent app<br/>(window / wallpaper)"]
  A <--> S["Local server<br/>localhost:4777"]
  S -- "claude -p ... (in the room's folder)" --> C["Claude Code<br/>your account"]
  C -- "read / edit files" --> F[("Work folders<br/>on the Desktop")]
  S -- "results + status" --> A
  A -- "notifications" --> U
```

- Everything runs **on your own computer**. The server listens only on `127.0.0.1`, so other machines on your network can't reach it.
- Each task calls `claude` in that room's folder, using the Claude account you are signed in with on this computer.
- **Read only** gives no write access. **Can edit files** can only edit inside that room's folder.

---

## 📦 Install (Windows 10 / 11)

1. Download `Office-Agent-Setup-x.y.z.exe` from [Releases](https://github.com/seohft-create/hft-agent/releases/latest).
2. Double-click to install. If Windows shows a blue **"Windows protected your PC"** screen, click **More info → Run anyway**.
   - This screen appears because the installer is not signed with a paid certificate.
   - The app installs for the current user only, so you don't need admin rights.
3. Install **Claude Code** if you don't have it. Open PowerShell and paste:
   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```
   Then type `claude` and sign in to your account once.
   The app also checks for Claude Code when it starts. If it's missing, the app shows how to install it, with a copy button.

> You don't need to install Node.js or Electron. The installer includes everything.

**Optional extras:**
- **Other CLIs:** Gemini (`agy`) and ChatGPT (Codex CLI).
- **Kimi / OpenRouter:** an API key, added in ⚙️ Settings → 🤖 AI.
- **Discord or Telegram:** a bot for notifications, set up in ⚙️ Settings → 🔔.

## 🖱️ Usage

| What | How |
|---|---|
| Open the office | **Office Agent** in the Start menu or on the Desktop, or click the house icon in the tray |
| Close the window | ✕ hides it. The office keeps working. |
| All menus | **Right-click the house icon** in the tray |
| Wallpaper on/off | Menu → 🌲 Wallpaper mode |
| Start with Windows | Menu → 🚀 Start with Windows |
| Change the office folder | Menu → 📂 Office folder (default: Desktop) |
| Quit for real | Menu → ⏻ Quit. If tasks are running, the app asks first. |

A **room** is a subfolder of the office folder. Create a new folder and you get a new room. You can also click "+ Add department" in the scene.

## 🔄 Updates

The app checks Releases when it starts and every 4 hours. It downloads updates quietly, then shows a **"Ready to update"** notification. Click it to restart now, or the update installs the next time you quit. Your data and settings are kept.

## 🔒 Where your data lives

| What | Where |
|---|---|
| Tasks, teams, office name, characters, accounts | `%APPDATA%\Office Agent\data\` |
| App settings and log | `%APPDATA%\Office Agent\settings.json`, `server.log` |
| Bot tokens and API keys | `%LOCALAPPDATA%\OfficeAgent\` |
| Your actual work files | Your own room folders. The app never moves or uploads them. |

Data leaves your computer only in these cases:
- **Claude Code:** it sends your requests for processing, as it normally does.
- **Optional services you turn on:** Kimi or OpenRouter, Discord or Telegram, and YouTube. YouTube uploads happen only after you approve each one.

**Uninstall:** Settings → Apps → Office Agent → Uninstall. To remove all data too, delete `%APPDATA%\Office Agent` and `%LOCALAPPDATA%\OfficeAgent`.

---

## 🛠️ For developers

```powershell
npm install              # first time
npm start                # run the desktop app from source (close and reopen after edits)
npm run server           # or run only the server, then open http://localhost:4777
```

| File | Purpose |
|---|---|
| `server.js` | Local server, plain Node with no extra packages: rooms, files, tasks, chats, teams, accounts, handoff chains |
| `providers.js` · `public/providers-ui.js` | Kimi / OpenRouter, run through the Claude Code harness with an Anthropic-compatible base URL |
| `youtube.js` | YouTube Shorts upload queue, with your own OAuth |
| `notify.js` · `public/notify-ui.js` | Notifications and commands over Discord (Gateway WebSocket) and Telegram (long polling), plus the settings page |
| `usage.js` · `public/usage-ui.js` | Remaining limits for each AI and renewal dates |
| `public/` | Web UI. `pixel.js` isometric engine, `pixel-chars.js` characters, `office.js` scenes, `life.js` behaviour, `app.js` UI |
| `public/chains.js` · `mention.js` | Handoff chain panel and the @-mention picker |
| `public/schedule.js` · `ui.js` · `music.js` | Schedule and queue, UI skins, lofi music (Web Audio) |
| `desktop/main.js` · `preload.js` | Electron app: tray, wallpaper, notifications, auto-update |
| `desktop/wallpaper.ps1` | Puts the window behind the desktop icons (Windows 11 24H2+ and earlier) |
| `tools/` | `release.ps1` release, `save-gh-token.ps1` token storage, `screenshots.js` doc screenshots |

Environment variables:

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 4777) |
| `OFFICE_ROOT` | Office folder |
| `OFFICE_DATA` | Data folder |
| `OFFICE_SECRETS` | Folder for tokens and keys |

> **When you add a new `.js` file that the server loads, also add it to `build.files` in `package.json`.** Otherwise the installed app can't find it. Test a packaged build with `npx electron-builder --win --dir` before releasing.

### Releasing
1. First time only: store a GitHub token (`repo` scope), encrypted, with `npm run release:token`.
2. Bump `version` in `package.json`, add an entry to [DEVLOG.md](DEVLOG.md), and commit on `main`.
3. Run `npm run release:auto`. It pushes, builds `Setup.exe`, creates the Release, checks the uploaded files and makes `latest.yml` match the real `.exe`. Installed apps then update themselves.
4. To build locally without releasing, run `npm run dist`. The output goes to `dist/`.

### Doc screenshots
`node tools/screenshots.js` builds a sample office with made-up data. It then takes 1600×960 screenshots into `docs/images/` with your local Chrome. Run it whenever the UI changes.
