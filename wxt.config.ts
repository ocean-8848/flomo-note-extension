import { defineConfig } from 'wxt';

// 见 https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  srcDir: '.',
  manifest: {
    name: 'flomo 随手记',
    description: '第三方非官方 flomo 工具：快速摘录网页文字、本地管理笔记，并按需同步到你的 flomo 账号。与 flomo 官方无隶属、授权或背书关系。',
    version: '1.0.0',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      96: 'icon/96.png',
      128: 'icon/128.png',
    },
    permissions: ['storage', 'tabs', 'contextMenus'],
    host_permissions: ['https://flomoapp.com/*'],
    commands: {
      'send-selection': {
        // 默认 Alt+Shift+S（Mac 上即 ⌥+Shift+S）—— 比 Cmd/Ctrl+Shift+Y
        // 不易撞 TickTick / Evernote / Raycast 等抢注的系统级快捷键。
        // 用户仍可在 chrome://extensions/shortcuts 改为自己顺手的键。
        suggested_key: { default: 'Alt+Shift+S', mac: 'Alt+Shift+S' },
        description: '发送当前选中内容到 Flomo 随手记',
      },
    },
    action: {
      default_title: 'Flomo 随手记',
    },
    // 复用 minified flomoapp.js（v.flomoapp.com DOM 自动化），位于 public/
    content_scripts: [
      {
        matches: ['https://v.flomoapp.com/*'],
        run_at: 'document_start',
        js: ['content-scripts/flomoapp.js'],
      },
    ],
    web_accessible_resources: [
      {
        resources: ['content-scripts/content.css'],
        matches: ['*://*/*'],
      },
    ],
  },
});
