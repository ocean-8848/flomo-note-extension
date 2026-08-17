# flomo-notes-extension v1.3（WXT 重建版）

从零用 **WXT + Vue 3** 重建的 flomo 随手记扩展，实现**多笔记管理 + 同步队列**。

## 与 v1.2（minified 补丁版）的区别

| 项 | v1.2（补丁版） | v1.3（重建版） |
|---|---|---|
| 代码形态 | 在原 minified 产物上打补丁 | 干净 TypeScript 源码 |
| popup | 复刻原扩展（812K minified Home） | 全新 Vue3 多笔记 UI |
| 笔记模型 | 单草稿 `flomo-draft` | 多笔记 `Note[]`（独立状态机） |
| 同步 | 单条保存 | 单条 + 批量同步队列 |
| 体积 | 1.2 MB | **165 KB** |
| 可维护性 | 低（minified） | 高（TS 源码 + HMR） |

## 功能

- **多笔记列表**：输入区写笔记 → 保存入列表，每条独立状态
- **同步队列**：单条同步 / 同步全部（串行，flomo DOM 互斥）
- **状态追踪**：`已同步`（绿）/ `失败`（红）/ `同步中` / `待同步` + 时间戳，失败悬停看错误
- **标签 / 待办**：输入区 `#标签` 解析、`待办` 勾选
- **发送选中内容**：右键菜单「发送选中内容到 Flomo 随手记」或快捷键 `Ctrl+Shift+Y`/`⌘+Shift+Y` → 新建待同步笔记
- **划选悬浮按钮**：任意网页划选文字出现 `+` 按钮，点击入笔记
- **离线可用**：全部本地存储，失败可重试
- **旧草稿迁移**：首次启动自动把旧 `flomo-draft` 迁移为一条待同步笔记

## 架构

```
entrypoints/
├── background.ts     笔记 store + 同步队列 + 消息路由 + 右键/快捷键
├── content.ts        任意网页：getSelection + 轻量划选悬浮按钮
└── popup/
    ├── App.vue       多笔记 UI（输入区 + 列表 + 同步）
    └── style.css

public/
├── content-scripts/
│   └── flomoapp.js   【复用】minified flomo DOM 自动化（保存到 v.flomoapp.com）
├── icon/*.png
└── flomo.svg
```

### 关键设计

- **复用 flomoapp.js**：`v.flomoapp.com` 的 DOM 自动化（粘贴 + 点保存）原样复用，不重写
- **消息协议**：background 发送 `{cmd:'saveFlomo', data:{html,draftHtml}}` → flomoapp.js 返回 `{cmd:'saveFlomoRes', ok:true, data:{confirmed:true}}`
- **同步队列**：`Set<string>` 互斥锁，flomo 一次只保存一条
- **实时刷新**：popup 用 `chrome.storage.onChanged` 监听 `flomo-notes` 变化自动刷新

## 开发

```bash
npm install
npm run dev       # 开发（HMR）
npm run build     # 构建到 .output/chrome-mv3/
```

## 安装测试

1. `npm run build`
2. Chrome 打开 `chrome://extensions`，开启开发者模式
3. 「加载已解压的扩展程序」选择 `.output/chrome-mv3/`
4. **先打开并登录 `https://v.flomoapp.com/` 并保持标签页打开**
5. 写笔记 → 保存 → 点「同步」→ 笔记自动写入 flomo

## 已知限制

- 保存依赖打开且登录的 v.flomoapp.com 标签页（DOM 自动化，flomo 改版可能失效）
- 不做多设备实时同步 / 版本历史 / Pull 拉取（见 `../notes-sync-design.md`）
- 单向 push，冲突不处理（v1 无并发源）
