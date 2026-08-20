// ===== flomo-note-extension v1.3 background =====
// 职责：笔记 store（chrome.storage）、同步队列、消息路由、右键菜单 + 快捷键
// 复用 minified flomoapp.js（v.flomoapp.com DOM 自动化），命令协议：
//   发送 {cmd:'flomoPing'}          -> {cmd:'flomoPingRes', ok:true, data:'ready'}
//   发送 {cmd:'saveFlomo', data:{html,draftHtml}} -> {cmd:'saveFlomoRes', ok:true, data:{confirmed:true}}
//   发送 {cmd:'getTags'}            -> {cmd:'getTagsRes', ok:true, data:string[]}

export default defineBackground(() => {
  const NOTES_KEY = 'flomo-note';
  const FLOMO_MATCH = 'https://v.flomoapp.com/*';
  const MENU_ID = 'send-selection-to-flomo';
  const COMMAND_ID = 'send-selection';
  const MAX_CONTENT_LEN = 50000;
  const PRO_CONFIG_KEY = 'flomo-pro-config';
  const PRO_USAGE_KEY = 'flomo-pro-usage';
  const PRO_DAILY_LIMIT = 100;
  const FAB_CONFIG_KEY = 'flomo-fab-config';
  const DEFAULT_TAG_CONFIG_KEY = 'flomo-default-tag-config';

  interface ProConfig {
    enabled: boolean;
    apiUrl: string;
  }

  interface FabConfig {
    enabled: boolean;
    side: 'left' | 'right';
    top: number;
  }

  interface DefaultTagConfig {
    tag: string;
  }

  const DEFAULT_TAG_FALLBACK = '#随手记 ';

  interface ProUsage {
    date: string;
    count: number;
  }

  type NoteStatus = 'draft' | 'pending' | 'syncing' | 'synced' | 'failed';

  interface Note {
    id: string;
    title: string;
    content: string;
    tags: string[];
    todo: boolean;
    todoDone: boolean;
    createdAt: number;
    updatedAt: number;
    status: NoteStatus;
    lastError?: { code: string; message: string; at: number };
    syncedAt?: number;
    retryCount: number;
  }

  // ---------- 工具 ----------
  function uuid(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function escapeHtml(s: string): string {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 纯文本 -> HTML（双换行分段，单换行 <br>），与本体 nt 一致
  function textToHtml(text: string): string {
    if (!text) return '';
    return text
      .split(/\n{2,}/)
      .map((p) => `<p>${p.split('\n').map(escapeHtml).join('<br>')}</p>`)
      .join('');
  }

  function extractTitle(text: string): string {
    const firstLine = (text || '').split('\n').find((l) => l.trim().length > 0) || '';
    const t = firstLine.trim();
    return t.length > 80 ? t.slice(0, 80) + '…' : t;
  }

  function parseTags(text: string): string[] {
    const m = (text || '').match(/#([\w\u4e00-\u9fa5][\w\u4e00-\u9fa5-]*)/g) || [];
    return Array.from(new Set(m.map((t) => t.replace(/^#/, '').trim()).filter(Boolean)));
  }

  // ---------- 存储 ----------
  async function getNotes(): Promise<Note[]> {
    const r = await chrome.storage.local.get(NOTES_KEY);
    const arr = r[NOTES_KEY];
    return Array.isArray(arr) ? (arr as Note[]) : [];
  }

  async function setNotes(notes: Note[]): Promise<void> {
    const obj: Record<string, unknown> = {};
    obj[NOTES_KEY] = notes;
    await chrome.storage.local.set(obj);
  }

  // 迁移：旧单草稿 flomo-draft 首次启动转为一条 pending 笔记
  async function migrateLegacyDraft(): Promise<void> {
    try {
      const r = await chrome.storage.local.get(['flomo-draft', 'flomo-draft-migrated']);
      if (r['flomo-draft-migrated']) return;
      const draft = (r['flomo-draft'] || '').toString().trim();
      await chrome.storage.local.set({ 'flomo-draft-migrated': true });
      if (!draft) return;
      const notes = await getNotes();
      const now = Date.now();
      notes.unshift({
        id: uuid(),
        title: extractTitle(draft),
        content: draft,
        tags: parseTags(draft),
        todo: false,
        todoDone: false,
        createdAt: now,
        updatedAt: now,
        status: 'pending',
        retryCount: 0,
      });
      await setNotes(notes);
    } catch (e) {
      /* 忽略迁移错误 */
    }
  }

  // 启动时：把残留 syncing 重置为 pending（防重启卡死）
  async function resetStuckSyncing(): Promise<void> {
    const notes = await getNotes();
    let changed = false;
    for (const n of notes) {
      if (n.status === 'syncing') {
        n.status = 'pending';
        changed = true;
      }
    }
    if (changed) await setNotes(notes);
  }

  // ---------- flomo 标签 + 保存 ----------
  async function findFlomoTab(): Promise<number | null> {
    try {
      const tabs = await chrome.tabs.query({ url: FLOMO_MATCH });
      for (const t of tabs) {
        if (t.id != null) return t.id;
      }
      return null;
    } catch {
      return null;
    }
  }

  async function pingFlomo(tabId: number, retries = 3): Promise<boolean> {
    for (let i = 0; i < retries; i++) {
      try {
        const resp = await chrome.tabs.sendMessage(tabId, { cmd: 'flomoPing' });
        if (resp && resp.cmd === 'flomoPingRes' && resp.ok && resp.data === 'ready') return true;
      } catch {
        /* content script 未就绪，重试 */
      }
      await new Promise((r) => setTimeout(r, 200 * (i + 1)));
    }
    return false;
  }

  interface FlomoResult {
    ok: boolean;
    code?: string;
    message?: string;
  }

  async function saveToFlomo(html: string): Promise<FlomoResult> {
    const tabId = await findFlomoTab();
    if (tabId == null) {
      return { ok: false, code: 'FLOMO_TAB_NOT_FOUND', message: '请先打开并登录 v.flomoapp.com' };
    }
    const ready = await pingFlomo(tabId);
    if (!ready) {
      return { ok: false, code: 'FLOMO_CONTENT_SCRIPT_UNAVAILABLE', message: 'Flomo 页面尚未就绪，请刷新 Flomo 页面后重试' };
    }
    try {
      // 注意：minified flomoapp.js 的 Ge 验证要求 draftHtml 是**非空**字符串
      // （Se 函数检查 trim().length > 0），否则消息会被静默拒绝、ke 不执行、返回 undefined。
      // ke() 本身只用 e.html 粘贴，所以 draftHtml 传非空占位字符串即可（同步 self 以满足校验）。
      const resp = await chrome.tabs.sendMessage(tabId, {
        cmd: 'saveFlomo',
        data: { html, draftHtml: html },
      });
      if (resp && resp.cmd === 'saveFlomoRes' && resp.ok && resp.data && resp.data.confirmed) {
        return { ok: true };
      }
      if (resp && resp.ok === false && resp.error) {
        return { ok: false, code: resp.error.code, message: resp.error.message };
      }
      // 响应结构不符（多半是 draftHtml 校验失败或 content script 未就绪）
      const raw = resp ? JSON.stringify(resp).slice(0, 200) : 'undefined';
      console.warn('[flomo] saveFlomo 响应异常:', raw);
      return { ok: false, code: 'FLOMO_SAVE_FAILED', message: 'Flomo 保存未确认（' + raw + '）' };
    } catch (e) {
      return { ok: false, code: 'FLOMO_TAB_UNAVAILABLE', message: 'Flomo 页面连接中断，请重试' };
    }
  }

  // ---------- 同步队列 ----------
  const syncing = new Set<string>();

  async function doSync(note: Note): Promise<Note> {
    if (note.content.trim().length === 0) {
      note.status = 'failed';
      note.lastError = { code: 'EMPTY_CONTENT', message: '笔记内容为空', at: Date.now() };
      return note;
    }
    if (note.content.length > MAX_CONTENT_LEN) {
      note.status = 'failed';
      note.lastError = { code: 'CONTENT_TOO_LONG', message: '笔记内容过长，请精简', at: Date.now() };
      return note;
    }
    note.status = 'syncing';
    await persistOne(note);
    const cfg = await getProConfig();
    const res = cfg.enabled
      ? await saveToFlomoPro(note.content)
      : await saveToFlomo(textToHtml(note.content));
    if (res.ok) {
      note.status = 'synced';
      note.syncedAt = Date.now();
      note.lastError = undefined;
      note.retryCount = 0;
    } else {
      note.status = 'failed';
      note.lastError = { code: res.code || 'UNKNOWN', message: res.message || '同步失败', at: Date.now() };
      note.retryCount += 1;
    }
    return note;
  }

  // ---------- Pro 模式（API 直连） ----------
  async function getProConfig(): Promise<ProConfig> {
    const r = await chrome.storage.local.get(PRO_CONFIG_KEY);
    const cfg = r[PRO_CONFIG_KEY];
    return cfg && typeof cfg === 'object' ? cfg : { enabled: false, apiUrl: '' };
  }

  async function setProConfig(cfg: ProConfig): Promise<void> {
    await chrome.storage.local.set({ [PRO_CONFIG_KEY]: cfg });
  }

  // ---------- 划选悬浮按钮（+）配置 ----------
  async function getFabConfig(): Promise<FabConfig> {
    const r = await chrome.storage.local.get(FAB_CONFIG_KEY);
    const cfg = r[FAB_CONFIG_KEY];
    const side = cfg && typeof cfg === 'object' && (cfg.side === 'left' || cfg.side === 'right')
      ? cfg.side
      : 'right';
    const top = cfg && typeof cfg === 'object' && typeof cfg.top === 'number' && Number.isFinite(cfg.top)
      ? Math.min(92, Math.max(8, cfg.top))
      : 50;
    return {
      enabled: !(cfg && typeof cfg === 'object' && cfg.enabled === false),
      side,
      top,
    };
  }

  async function setFabConfig(cfg: Partial<FabConfig>): Promise<void> {
    const current = await getFabConfig();
    const side = cfg.side === 'left' || cfg.side === 'right' ? cfg.side : current.side;
    const top = typeof cfg.top === 'number' && Number.isFinite(cfg.top)
      ? Math.min(92, Math.max(8, cfg.top))
      : current.top;
    await chrome.storage.local.set({
      [FAB_CONFIG_KEY]: {
        enabled: typeof cfg.enabled === 'boolean' ? cfg.enabled : current.enabled,
        side,
        top,
      },
    });
  }

  // ---------- 默认标签配置 ----------
  async function getDefaultTag(): Promise<DefaultTagConfig> {
    const r = await chrome.storage.local.get(DEFAULT_TAG_CONFIG_KEY);
    const cfg = r[DEFAULT_TAG_CONFIG_KEY];
    return cfg && typeof cfg === 'object' && typeof cfg.tag === 'string'
      ? { tag: cfg.tag }
      : { tag: DEFAULT_TAG_FALLBACK };
  }

  async function setDefaultTag(cfg: DefaultTagConfig): Promise<void> {
    let tag = (cfg.tag || '').trim();
    if (!tag) tag = DEFAULT_TAG_FALLBACK;
    if (!tag.startsWith('#')) tag = '#' + tag;
    await chrome.storage.local.set({ [DEFAULT_TAG_CONFIG_KEY]: { tag } });
  }

  function todayKey(): string {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  async function getProUsage(): Promise<ProUsage> {
    const r = await chrome.storage.local.get(PRO_USAGE_KEY);
    const u = r[PRO_USAGE_KEY];
    const today = todayKey();
    if (!u || u.date !== today) return { date: today, count: 0 };
    return u;
  }

  async function incProUsage(): Promise<void> {
    const today = todayKey();
    const usage = await getProUsage();
    await chrome.storage.local.set({ [PRO_USAGE_KEY]: { date: today, count: usage.count + 1 } });
  }

  async function saveToFlomoPro(content: string): Promise<FlomoResult> {
    const cfg = await getProConfig();
    if (!cfg.enabled) return { ok: false, code: 'PRO_DISABLED', message: 'Pro 模式未启用' };
    if (!cfg.apiUrl) return { ok: false, code: 'PRO_NO_URL', message: 'Pro API URL 未配置' };
    const usage = await getProUsage();
    if (usage.count >= PRO_DAILY_LIMIT) {
      return { ok: false, code: 'PRO_DAILY_LIMIT', message: `今日 API 额度已用完（${PRO_DAILY_LIMIT}/${PRO_DAILY_LIMIT}），明天再试` };
    }
    try {
      const resp = await fetch(cfg.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, content_type: 'markdown' }),
      });
      if (!resp.ok) {
        return { ok: false, code: 'PRO_API_ERROR', message: `API 返回 ${resp.status}` };
      }
      await incProUsage();
      return { ok: true };
    } catch (e) {
      return { ok: false, code: 'PRO_NETWORK_ERROR', message: '网络错误，' + (e instanceof Error ? e.message : String(e)) };
    }
  }

  async function persistOne(note: Note): Promise<void> {
    const notes = await getNotes();
    const idx = notes.findIndex((n) => n.id === note.id);
    if (idx >= 0) notes[idx] = note;
    else notes.unshift(note);
    await setNotes(notes);
  }

  async function syncNoteById(id: string): Promise<Note | null> {
    if (syncing.has(id)) {
      const notes = await getNotes();
      return notes.find((n) => n.id === id) || null;
    }
    const notes = await getNotes();
    const note = notes.find((n) => n.id === id);
    if (!note) return null;
    syncing.add(id);
    try {
      const updated = await doSync(note);
      await persistOne(updated);
      return updated;
    } finally {
      syncing.delete(id);
    }
  }

  async function syncAll(): Promise<Note[]> {
    const notes = await getNotes();
    const targets = notes.filter((n) => n.status === 'pending' || n.status === 'failed');
    for (const n of targets) {
      if (syncing.has(n.id)) continue;
      syncing.add(n.id);
      try {
        const updated = await doSync(n);
        await persistOne(updated);
      } finally {
        syncing.delete(n.id);
      }
    }
    return getNotes();
  }

  // ---------- 右键 / 快捷键：选中内容入笔记 ----------
  function sendSelection(text: string): void {
    const t = (text || '').trim();
    if (!t) return;
    (async () => {
      const notes = await getNotes();
      const now = Date.now();
      const note: Note = {
        id: uuid(),
        title: extractTitle(t),
        content: t,
        tags: parseTags(t),
        todo: false,
        todoDone: false,
        createdAt: now,
        updatedAt: now,
        status: 'pending',
        retryCount: 0,
      };
      notes.unshift(note);
      await setNotes(notes);
      // 打开 popup 展示
      try {
        chrome.runtime.sendMessage({ cmd: 'notesUpdated' }).catch(() => {});
      } catch {}
      try {
        chrome.action.openPopup();
      } catch {}
    })();
  }

  async function getActiveTabSelection(): Promise<string | null> {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs.length || tabs[0].id == null) return null;
      const resp = await chrome.tabs.sendMessage(tabs[0].id, { cmd: 'getSelection' });
      return resp && typeof resp.text === 'string' ? resp.text.trim() : null;
    } catch {
      return null;
    }
  }

  // ---------- 启动 ----------
  // 幂等创建右键菜单：先 removeAll 再 create，避免「duplicate id」lastError 警告。
  // context menu 跨 SW 重启持久化，所以不能每次都无脑 create。
  function ensureContextMenu() {
    try {
      chrome.contextMenus.removeAll(() => {
        try {
          chrome.contextMenus.create(
            { id: MENU_ID, title: '发送选中内容到 Flomo 随手记', contexts: ['selection'] },
            () => { void chrome.runtime.lastError; }
          );
        } catch (e) { /* ignore */ }
      });
    } catch (e) { /* ignore */ }
  }

  chrome.runtime.onInstalled.addListener(() => {
    migrateLegacyDraft();
    ensureContextMenu();
  });
  migrateLegacyDraft();
  resetStuckSyncing();
  ensureContextMenu();

  chrome.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId !== MENU_ID) return;
    const text = (info.selectionText || '').trim();
    if (text) sendSelection(text);
  });

  chrome.commands.onCommand.addListener((command) => {
    if (command !== COMMAND_ID) return;
    getActiveTabSelection().then((text) => {
      if (text) sendSelection(text);
    });
  });

  // ---------- 消息路由 ----------
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.cmd !== 'string') return;

    const respond = (p: Promise<unknown>) => {
      p.then((v) => sendResponse(v)).catch((e) => sendResponse({ ok: false, error: { code: 'ERROR', message: String(e) } }));
      return true; // 异步响应
    };

    switch (msg.cmd) {
      case 'getNotes':
        return respond(getNotes());
      case 'saveNote': {
        // data: {id?, content, todo?}
        return respond(
          (async () => {
            const content = (msg.data?.content ?? '').toString();
            const todo = !!msg.data?.todo;
            const notes = await getNotes();
            const now = Date.now();
            if (msg.data?.id) {
              const idx = notes.findIndex((n) => n.id === msg.data.id);
              if (idx >= 0) {
                notes[idx].content = content;
                notes[idx].title = extractTitle(content);
                notes[idx].tags = parseTags(content);
                notes[idx].todo = todo;
                notes[idx].updatedAt = now;
                notes[idx].status = 'pending';
                notes[idx].lastError = undefined;
                await setNotes(notes);
                return notes[idx];
              }
            }
            const note: Note = {
              id: uuid(),
              title: extractTitle(content),
              content,
              tags: parseTags(content),
              todo,
              todoDone: false,
              createdAt: now,
              updatedAt: now,
              status: 'pending',
              retryCount: 0,
            };
            notes.unshift(note);
            await setNotes(notes);
            return note;
          })()
        );
      }
      case 'deleteNote':
        return respond(
          (async () => {
            const id = msg.data?.id;
            let notes = await getNotes();
            notes = notes.filter((n) => n.id !== id);
            await setNotes(notes);
            return { ok: true };
          })()
        );
      case 'clearAll':
        return respond(
          (async () => {
            await setNotes([]);
            return { ok: true };
          })()
        );
      case 'syncNote':
        return respond(
          (async () => {
            const note = await syncNoteById(msg.data?.id);
            return { ok: !!note, note };
          })()
        );
      case 'syncAll':
        return respond(
          (async () => {
            const notes = await syncAll();
            return { ok: true, notes };
          })()
        );
      case 'getProConfig':
        return respond(getProConfig());
      case 'setProConfig':
        return respond(
          (async () => {
            const cfg = msg.data || {};
            const apiUrl = typeof cfg.apiUrl === 'string' ? cfg.apiUrl.trim() : '';
            await setProConfig({ enabled: !!cfg.enabled, apiUrl });
            return await getProConfig();
          })()
        );
      case 'getProStatus':
        return respond(
          (async () => {
            const cfg = await getProConfig();
            const usage = await getProUsage();
            return { config: cfg, usage, dailyLimit: PRO_DAILY_LIMIT };
          })()
        );
      case 'getFabConfig':
        return respond(getFabConfig());
      case 'setFabConfig':
        return respond(
          (async () => {
            const cfg = msg.data || {};
            await setFabConfig({
              enabled: typeof cfg.enabled === 'boolean' ? cfg.enabled : undefined,
              side: cfg.side,
              top: cfg.top,
            });
            return await getFabConfig();
          })()
        );
      case 'getDefaultTag':
        return respond(getDefaultTag());
      case 'setDefaultTag':
        return respond(
          (async () => {
            const cfg = msg.data || {};
            await setDefaultTag({ tag: cfg.tag });
            return await getDefaultTag();
          })()
        );
      default:
        return;
    }
  });
});
