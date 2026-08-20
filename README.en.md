# flomo 随手记 / flomo Notes

[English](README.en.md) | [简体中文](README.md)

flomo Notes is an unofficial third-party Chrome extension for quickly capturing notes and syncing them to flomo.

> This project is not affiliated with, authorized by, or endorsed by flomo. Notes are saved or synced only after a user action.

[Privacy Policy](https://github.com/ocean-8848/flomo-note-extension/blob/main/privacy-policy.html)

## Current features

- **Multiple notes**: save and manage multiple local notes in the popup.
- **Default tag**: new notes start with `#随手记`. The tag can be changed in the popup's **使用配置** panel.
- **Sync queue**: sync one note or all pending notes.
- **Sync status**: view pending, syncing, synced, and failed states with timestamps and retry support.
- **Tags**: use tags such as `#工作` directly in note content.
- **Webpage capture**: send selected webpage text to the note list through the context menu or keyboard shortcut.
- **Selection floating button**: a `+` button appears next to selected text on any webpage. Click it to save the selection to the note list. This button can be turned on or off in the popup's **使用配置** panel (the context menu and keyboard shortcut remain available when the button is off).
- **Local-first storage**: notes remain available locally when synchronization fails.
- **Standard mode**: sync through an open, logged-in `v.flomoapp.com` tab.
- **Pro API mode**: optionally configure a flomo Pro API URL for direct Markdown synchronization.

## Installation and usage

### 1. Download the ZIP package

Download the latest Release package from GitHub:

[Download flomo-note-extension-1.0.1-chrome.zip](https://github.com/Keybird0/flomo-note-extension/releases/download/v1.0.1/flomo-note-extension-1.0.1-chrome.zip)

You can also open the [Release page](https://github.com/Keybird0/flomo-note-extension/releases) and choose the latest `flomo-note-extension-*.zip` asset.

### 2. Extract the package

Extract the downloaded ZIP file to a local folder. Keep the folder in place because Chrome loads the extension from this folder.

### 3. Load the extension in Chrome

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the extracted folder containing `manifest.json`.
5. Pin **flomo 随手记** from the Chrome extensions menu if needed.

### 4. Use standard synchronization

1. Open and log in to [v.flomoapp.com](https://v.flomoapp.com/).
2. Keep that tab open.
3. Open the extension, write a note, and click **保存** or **同步**.
4. Click **同步** for an individual note or **同步全部** to process all pending notes.

### 5. Use Pro API synchronization (optional)

1. Click the ⚙ icon in the top-right corner of the popup to open the **使用配置** panel.
2. Enable Pro mode in the Pro section.
3. Enter your flomo Pro API URL.
4. Click **保存配置**, then click **同步** to send notes.

### 6. Capture text from webpages

Select text on any webpage, then use the context menu item **发送选中内容到 Flomo 随手记**. The keyboard shortcut is shown in the popup's **使用说明** section and can be changed at `chrome://extensions/shortcuts`.

To disable the floating `+` button that appears next to selected text, uncheck it in the **使用配置** panel (takes effect after the page is reloaded).

## Project structure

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

## Synchronization notes

- Standard synchronization requires an open and logged-in `v.flomoapp.com` tab.
- Pro API synchronization requires a valid flomo Pro API URL and an eligible flomo account.
- Notes are stored locally; failed notes can be retried from the popup.
- The extension currently provides one-way syncing to flomo. It does not pull notes from flomo or provide multi-device history.

## Donate

If this extension is helpful to you, consider showing your support by donating to the author.

<img src="public/donate.jpg" alt="Donation QR code" width="480" />

Scan with WeChat or Alipay to support. Thank you for your encouragement.
