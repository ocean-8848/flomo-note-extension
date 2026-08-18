# flomo 随手记

A Chrome extension for quickly capturing notes and syncing them to flomo. The current release is **v1.4.6**.

## Current features

- **Multiple local notes**: save and manage multiple notes in the popup.
- **Default tag**: new notes start with `#随手记`.
- **Sync queue**: sync one note or sync all pending notes to flomo.
- **Sync status**: view pending, syncing, synced, and failed states with timestamps and retry support.
- **Tags**: write tags such as `#工作` directly in the note content.
- **Selection capture**: use the context menu or the keyboard shortcut to send selected webpage text to the note list.
- **Local-first storage**: notes are stored locally and remain available when synchronization fails.
- **Standard mode**: sync through an open, logged-in `v.flomoapp.com` tab.
- **Pro API mode**: optionally configure a flomo Pro API URL for direct Markdown syncing.
- **Donation support**: the popup includes a collapsible 「打赏作者」 section.

## Installation and usage

### 1. Download the ZIP package

Download the latest release package from GitHub:

[Download flomo-notes-extension-1.4.6.zip](https://github.com/Keybird0/flomo-notes-extension/releases/download/v1.4.6/flomo-notes-extension-1.4.6.zip)

You can also open the [Release page](https://github.com/Keybird0/flomo-notes-extension/releases) and choose the latest `flomo-notes-extension-*.zip` asset.

### 2. Unzip the package

Extract the downloaded ZIP file to a local folder. Keep the extracted folder in place because Chrome loads the extension from this folder.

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
4. Use **同步** on an individual note or **同步全部** to process pending notes.

### 5. Use Pro API synchronization (optional)

1. Click the `PRO` icon in the top-right corner of the popup.
2. Enable Pro mode.
3. Enter your flomo Pro API URL.
4. Save the configuration and use **同步**.

### 6. Capture text from webpages

Select text on any webpage, then use the extension context menu item **发送选中内容到 Flomo 随手记**. The keyboard shortcut is shown in the popup's **使用说明** section and can be changed at `chrome://extensions/shortcuts`.

## Project structure

```text
entrypoints/
├── background.ts     Local note store, sync queue, message routing, context menu, and shortcuts
├── content.ts        Selection capture and floating action button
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

## Current synchronization notes

- Standard synchronization requires an open and logged-in `v.flomoapp.com` tab.
- Pro API synchronization requires a valid flomo Pro API URL and an eligible flomo account.
- Notes are stored locally; failed notes can be retried from the popup.
- The extension currently provides one-way note syncing to flomo. It does not pull notes from flomo or provide multi-device history.
