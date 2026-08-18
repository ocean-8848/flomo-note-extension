# flomo 随手记 / flomo Notes

## 中文说明

flomo 随手记是一款用于快速摘抄记录笔记并同步到 flomo 的 Chrome 扩展。当前版本：**v1.4.6**。

### 当前功能

- **多笔记管理**：在弹窗中保存和管理多条本地笔记。
- **默认标签**：新笔记默认以 `#随手记` 开头。
- **同步队列**：支持单条同步和批量同步待同步笔记。
- **同步状态**：显示待同步、同步中、已同步和失败状态，并提供时间和重试支持。
- **标签支持**：可在笔记内容中直接使用 `#工作` 等标签。
- **摘抄网页内容**：通过右键菜单或快捷键，将网页选中文字发送到笔记列表。
- **本地优先**：笔记保存在本地，同步失败时仍可查看和重试。
- **普通模式**：通过已打开并登录的 `v.flomoapp.com` 标签页同步。
- **Pro API 模式**：可选配置 flomo Pro API URL，直接同步 Markdown 笔记。
- **打赏支持**：弹窗内提供可展开收起的「打赏作者」区域。

### 安装与使用

#### 1. 下载 ZIP 安装包

从 GitHub 下载最新 Release 安装包：

[下载 flomo-notes-extension-1.4.6.zip](https://github.com/Keybird0/flomo-notes-extension/releases/download/v1.4.6/flomo-notes-extension-1.4.6.zip)

也可以打开 [Release 页面](https://github.com/Keybird0/flomo-notes-extension/releases)，选择最新的 `flomo-notes-extension-*.zip` 附件。

#### 2. 解压安装包

将下载的 ZIP 文件解压到本地目录。请不要删除或移动该目录，因为 Chrome 会从这个目录加载扩展。

#### 3. 在 Chrome 中加载扩展

1. 在 Chrome 地址栏打开 `chrome://extensions`。
2. 开启右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**。
4. 选择解压后包含 `manifest.json` 的目录。
5. 如有需要，可在 Chrome 扩展程序菜单中将「flomo 随手记」固定到工具栏。

#### 4. 使用普通模式同步

1. 打开并登录 [v.flomoapp.com](https://v.flomoapp.com/)。
2. 保持该标签页打开。
3. 打开扩展，输入笔记后点击**保存**或**同步**。
4. 可对单条笔记点击**同步**，或点击**同步全部**处理所有待同步笔记。

#### 5. 使用 Pro API 模式（可选）

1. 点击弹窗右上角的 `PRO` 图标。
2. 开启 Pro 模式。
3. 输入 flomo Pro API URL。
4. 保存配置后，点击**同步**发送笔记。

#### 6. 从网页摘抄内容

在任意网页选中文字后，使用右键菜单中的**发送选中内容到 Flomo 随手记**。快捷键可在弹窗的**使用说明**中查看，也可以打开 `chrome://extensions/shortcuts` 修改。

### 项目结构

```text
entrypoints/
├── background.ts     本地笔记存储、同步队列、消息路由、右键菜单和快捷键
├── content.ts        网页选中文字捕获和悬浮操作按钮
└── popup/
    ├── App.vue       弹窗界面和笔记管理
    ├── index.html
    └── style.css

public/
├── content-scripts/
│   └── flomoapp.js   普通模式同步所需的 flomo 页面自动化脚本
├── donate.jpg        打赏二维码
└── icon/             扩展图标
```

### 当前同步说明

- 普通模式同步需要打开并登录 `v.flomoapp.com` 标签页。
- Pro API 模式需要有效的 flomo Pro API URL 及符合条件的 flomo 账号。
- 笔记保存在本地，同步失败后可在弹窗中重试。
- 当前仅支持单向同步到 flomo，不支持从 flomo 拉取笔记或提供多设备历史记录。

---

## English

flomo Notes is a Chrome extension for quickly capturing notes and syncing them to flomo. Current version: **v1.4.6**.

### Current features

- **Multiple notes**: save and manage multiple local notes in the popup.
- **Default tag**: new notes start with `#随手记`.
- **Sync queue**: sync one note or all pending notes.
- **Sync status**: view pending, syncing, synced, and failed states with timestamps and retry support.
- **Tags**: use tags such as `#工作` directly in note content.
- **Webpage capture**: send selected webpage text to the note list through the context menu or keyboard shortcut.
- **Local-first storage**: notes remain available locally when synchronization fails.
- **Standard mode**: sync through an open, logged-in `v.flomoapp.com` tab.
- **Pro API mode**: optionally configure a flomo Pro API URL for direct Markdown synchronization.
- **Donation support**: the popup includes a collapsible 「打赏作者」 section.

### Installation and usage

#### 1. Download the ZIP package

Download the latest Release package from GitHub:

[Download flomo-notes-extension-1.4.6.zip](https://github.com/Keybird0/flomo-notes-extension/releases/download/v1.4.6/flomo-notes-extension-1.4.6.zip)

You can also open the [Release page](https://github.com/Keybird0/flomo-notes-extension/releases) and choose the latest `flomo-notes-extension-*.zip` asset.

#### 2. Extract the package

Extract the downloaded ZIP file to a local folder. Keep the folder in place because Chrome loads the extension from this folder.

#### 3. Load the extension in Chrome

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the extracted folder containing `manifest.json`.
5. Pin **flomo 随手记** from the Chrome extensions menu if needed.

#### 4. Use standard synchronization

1. Open and log in to [v.flomoapp.com](https://v.flomoapp.com/).
2. Keep that tab open.
3. Open the extension, write a note, and click **保存** or **同步**.
4. Click **同步** for an individual note or **同步全部** to process all pending notes.

#### 5. Use Pro API synchronization (optional)

1. Click the `PRO` icon in the top-right corner of the popup.
2. Enable Pro mode.
3. Enter your flomo Pro API URL.
4. Save the configuration and click **同步** to send notes.

#### 6. Capture text from webpages

Select text on any webpage, then use the context menu item **发送选中内容到 Flomo 随手记**. The keyboard shortcut is shown in the popup's **使用说明** section and can be changed at `chrome://extensions/shortcuts`.

### Project structure

```text
entrypoints/
├── background.ts     Local note storage, sync queue, message routing, context menu, and shortcuts
├── content.ts        Webpage selection capture and floating action button
└── popup/
    ├── App.vue       Popup UI and note management
    ├── index.html
    └── style.css

public/
├── content-scripts/
│   └── flomoapp.js   flomo page automation for standard synchronization
├── donate.jpg        Donation QR code
└── icon/             Extension icons
```

### Synchronization notes

- Standard synchronization requires an open and logged-in `v.flomoapp.com` tab.
- Pro API synchronization requires a valid flomo Pro API URL and an eligible flomo account.
- Notes are stored locally; failed notes can be retried from the popup.
- The extension currently provides one-way syncing to flomo. It does not pull notes from flomo or provide multi-device history.
