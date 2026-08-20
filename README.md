# flomo 随手记

[English](README.en.md) | [简体中文](README.md)

flomo 随手记是一款用于快速摘抄记录笔记并同步到 flomo 的第三方非官方 Chrome 扩展。

> 本项目与 flomo 官方无隶属、授权或背书关系。笔记仅会在用户主动操作后保存或同步。

[隐私政策](https://github.com/ocean-8848/flomo-note-extension/blob/main/privacy-policy.html)

## 当前功能

- **多笔记管理**：在弹窗中保存和管理多条本地笔记。
- **默认标签**：新笔记默认以 `#随手记` 开头，可在弹窗「使用配置」中修改为任意标签。
- **同步队列**：支持单条同步和批量同步待同步笔记。
- **同步状态**：显示待同步、同步中、已同步和失败状态，并提供时间和重试支持。
- **标签支持**：可在笔记内容中直接使用 `#工作` 等标签。
- **摘抄网页内容**：通过右键菜单或快捷键，将网页选中文字发送到笔记列表。
- **划选悬浮按钮**：网页选中文字时显示 `+` 按钮，点击保存到笔记列表。可在弹窗「使用配置」面板中开启或关闭（关闭后右键菜单和快捷键仍可用）。
- **本地优先**：笔记保存在本地，同步失败时仍可查看和重试。
- **普通模式**：通过已打开并登录的 `v.flomoapp.com` 标签页同步。
- **Pro API 模式**：可选配置 flomo Pro API URL，直接同步 Markdown 笔记。

## 安装与使用

### 1. 下载 ZIP 安装包

从 GitHub 下载最新 Release 安装包：

[下载 flomo-note-extension-1.0.1-chrome.zip](https://github.com/Keybird0/flomo-note-extension/releases/download/v1.0.1/flomo-note-extension-1.0.1-chrome.zip)

也可以打开 [Release 页面](https://github.com/Keybird0/flomo-note-extension/releases)，选择最新的 `flomo-note-extension-*.zip` 附件。

### 2. 解压安装包

将下载的 ZIP 文件解压到本地目录。请不要删除或移动该目录，因为 Chrome 会从这个目录加载扩展。

### 3. 在 Chrome 中加载扩展

1. 在 Chrome 地址栏打开 `chrome://extensions`。
2. 开启右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**。
4. 选择解压后包含 `manifest.json` 的目录。
5. 如有需要，可在 Chrome 扩展程序菜单中将「flomo 随手记」固定到工具栏。

### 4. 使用普通模式同步

1. 打开并登录 [v.flomoapp.com](https://v.flomoapp.com/)。
2. 保持该标签页打开。
3. 打开扩展，输入笔记后点击**保存**或**同步**。
4. 可对单条笔记点击**同步**，或点击**同步全部**处理所有待同步笔记。

### 5. 使用 Pro API 模式（可选）

1. 点击弹窗右上角的 ⚙ 图标，展开「使用配置」面板。
2. 在 Pro 模式区域开启 Pro 模式。
3. 输入 flomo Pro API URL。
4. 点击**保存配置**后，再点击**同步**发送笔记。

### 6. 从网页摘抄内容

在任意网页选中文字后，使用右键菜单中的**发送选中内容到 Flomo 随手记**。快捷键可在弹窗的**使用说明**中查看，也可以打开 `chrome://extensions/shortcuts` 修改。

如需关闭网页选中时显示的悬浮 `+` 按钮，在「使用配置」面板中取消勾选即可（刷新页面后生效）。

## 项目结构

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

## 当前同步说明

- 普通模式同步需要打开并登录 `v.flomoapp.com` 标签页。
- Pro API 模式需要有效的 flomo Pro API URL 及符合条件的 flomo 账号。
- 笔记保存在本地，同步失败后可在弹窗中重试。
- 当前仅支持单向同步到 flomo，不支持从 flomo 拉取笔记或提供多设备历史记录。

## 以资鼓励

如果这个扩展对你有帮助，欢迎以资鼓励，给作者众筹充个会员，支持继续开发与维护。

<img src="public/donate.jpg" alt="打赏二维码" width="480" />

微信 / 支付宝 扫码支持，感谢你的鼓励。
