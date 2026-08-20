<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';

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

const notes = ref<Note[]>([]);
const DEFAULT_TAG_FALLBACK = '#随手记 ';
const defaultTag = ref(DEFAULT_TAG_FALLBACK);
const input = ref(defaultTag.value);

function onInputFocus(e: FocusEvent) {
  const el = e.target as HTMLTextAreaElement;
  if (el.value === defaultTag.value) {
    const len = defaultTag.value.length;
    el.setSelectionRange(len, len);
  }
}
const busy = ref(false);
const syncingIds = ref<Set<string>>(new Set());
const showGuide = ref(false);
const showPro = ref(false);
const showDonate = ref(false);
const donateUrl = chrome.runtime.getURL('donate.jpg');
const proConfig = ref<{ enabled: boolean; apiUrl: string }>({ enabled: false, apiUrl: '' });
const proUsage = ref<{ date: string; count: number }>({ date: '', count: 0 });
const proDailyLimit = 100;
const fabConfig = ref<{ enabled: boolean }>({ enabled: true });
const showFabPanel = ref(false);
const defaultTagInput = ref(DEFAULT_TAG_FALLBACK);
let defaultTagLoaded = false;

function send<T = unknown>(cmd: string, data?: unknown): Promise<T> {
  return chrome.runtime.sendMessage({ cmd, data });
}

async function loadNotes() {
  notes.value = (await send<Note[]>('getNotes')) || [];
}

function fmtTime(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function onSave(andSync = false) {
  const content = input.value.trim();
  if (!content || content === defaultTag.value.trim()) return;
  busy.value = true;
  try {
    const note = await send<Note>('saveNote', { content });
    input.value = defaultTag.value;
    await loadNotes();
    if (andSync && note?.id) {
      await onSync(note.id);
    }
  } finally {
    busy.value = false;
  }
}

async function onSync(id: string) {
  if (syncingIds.value.has(id)) return;
  syncingIds.value = new Set(syncingIds.value).add(id);
  try {
    await send('syncNote', { id });
    await loadNotes();
  } finally {
    const s = new Set(syncingIds.value);
    s.delete(id);
    syncingIds.value = s;
  }
}

async function onSyncAll() {
  if (busy.value) return;
  busy.value = true;
  try {
    await send('syncAll');
    await loadNotes();
  } finally {
    busy.value = false;
  }
}

async function onDelete(id: string) {
  if (!confirm('确定删除这条笔记吗？')) return;
  await send('deleteNote', { id });
  await loadNotes();
}

async function onClearAll() {
  if (notes.value.length === 0) return;
  if (!confirm(`确定清空全部 ${notes.value.length} 条笔记吗？此操作不可恢复。`)) return;
  busy.value = true;
  try {
    await send('clearAll');
    await loadNotes();
  } finally {
    busy.value = false;
  }
}

function onEdit(note: Note) {
  input.value = note.content;
}

const pendingCount = computed(() => notes.value.filter((n) => n.status === 'pending' || n.status === 'failed').length);

const hasContent = computed(() => input.value.trim() !== '' && input.value.trim() !== defaultTag.value.trim());

const statusLabel = (n: Note) => {
  switch (n.status) {
    case 'synced': return '已同步';
    case 'failed': return '失败';
    case 'syncing': return '同步中…';
    case 'pending': return '待同步';
    default: return '草稿';
  }
};

const statusClass = (n: Note) => {
  switch (n.status) {
    case 'synced': return 'state-synced';
    case 'failed': return 'state-failed';
    case 'syncing': return 'state-syncing';
    default: return 'state-pending';
  }
};

const statusTime = (n: Note) => {
  if (n.status === 'synced') return n.syncedAt;
  if (n.status === 'failed') return n.lastError?.at;
  return n.updatedAt;
};

function onStorageChanged(changes: Record<string, chrome.storage.StorageChange>, area: string) {
  if (area === 'local' && changes['flomo-note']) {
    loadNotes();
  }
  if (area === 'local' && (changes['flomo-pro-config'] || changes['flomo-pro-usage'])) {
    loadProStatus();
  }
  if (area === 'local' && changes['flomo-fab-config']) {
    loadFabConfig();
  }
  if (area === 'local' && changes['flomo-default-tag-config']) {
    loadDefaultTag();
  }
}

async function loadFabConfig() {
  const r = await send<{ enabled: boolean }>('getFabConfig');
  if (r) fabConfig.value = r;
}

async function onToggleFab(enabled: boolean) {
  fabConfig.value.enabled = enabled;
  await send('setFabConfig', { enabled });
}

async function loadDefaultTag() {
  const r = await send<{ tag: string }>('getDefaultTag');
  const tag = r && typeof r.tag === 'string' && r.tag.trim() ? r.tag : DEFAULT_TAG_FALLBACK;
  defaultTag.value = tag;
  defaultTagInput.value = tag;
  if (!defaultTagLoaded) {
    input.value = tag;
    defaultTagLoaded = true;
  }
}

async function onSaveDefaultTag() {
  let tag = (defaultTagInput.value || '').trim();
  if (!tag) tag = DEFAULT_TAG_FALLBACK;
  if (!tag.startsWith('#')) tag = '#' + tag;
  defaultTagInput.value = tag;
  await send('setDefaultTag', { tag });
  await loadDefaultTag();
}

async function loadProStatus() {
  const r = await send<{ config: { enabled: boolean; apiUrl: string }; usage: { date: string; count: number }; dailyLimit: number }>('getProStatus');
  if (r) {
    proConfig.value = r.config;
    proUsage.value = r.usage;
  }
}

async function onSavePro() {
  const apiUrl = (proConfig.value.apiUrl || '').trim();
  if (proConfig.value.enabled && !apiUrl) {
    alert('启用 Pro 模式时必须填写 API URL');
    return;
  }
  if (apiUrl && !/^https:\/\/flomoapp\.com\/iwh\//.test(apiUrl)) {
    if (!confirm('API URL 格式不像 flomo 官方的（应以 https://flomoapp.com/iwh/ 开头），仍要保存吗？')) {
      return;
    }
  }
  await send('setProConfig', { enabled: proConfig.value.enabled, apiUrl });
  await loadProStatus();
}

const proModeActive = computed(() => proConfig.value.enabled && !!proConfig.value.apiUrl);
const proUsagePercent = computed(() => Math.min(100, Math.round((proUsage.value.count / proDailyLimit) * 100)));

onMounted(() => {
  loadNotes();
  loadProStatus();
  loadFabConfig();
  loadDefaultTag();
  chrome.storage.onChanged.addListener(onStorageChanged);
});

onUnmounted(() => {
  chrome.storage.onChanged.removeListener(onStorageChanged);
});
</script>

<template>
  <header class="header">
    <h1>Flomo 随手记</h1>
    <div class="header-right">
      <button class="icon-btn" :title="showFabPanel ? '收起使用配置' : '使用配置'" @click="showFabPanel = !showFabPanel">⚙</button>
    </div>
  </header>
  <p class="unofficial-note">第三方非官方工具，与 flomo 官方无隶属、授权或背书关系。</p>

  <section v-if="showFabPanel" class="fab-panel">
    <h3>使用配置</h3>
    <div class="fab-row">
      <label class="fab-label">
        <input type="checkbox" :checked="fabConfig.enabled" @change="onToggleFab(($event.target as HTMLInputElement).checked)" />
        <span>网页悬浮快速记录</span>
      </label>
      <span class="fab-tip">开启后页面边缘显示书签形快速记录入口，可拖动并自动吸附到最近的左右边缘；划选后的 + 按钮也会一并启用。关闭后右键菜单和快捷键仍可用，当前网页会即时生效</span>
    </div>
    <div class="fab-row">
      <label class="fab-field">
        <span>默认标签</span>
        <input
          type="text"
          v-model="defaultTagInput"
          placeholder="#随手记"
          spellcheck="false"
          maxlength="64"
        />
      </label>
      <span class="fab-tip">新输入框将自动填入此标签（需以 # 开头）。保存配置后新开输入框生效</span>
      <div class="fab-actions">
        <button class="btn primary" @click="onSaveDefaultTag">保存标签</button>
      </div>
    </div>
    <div class="fab-divider"></div>
    <div class="pro-row">
      <label class="pro-label">
        <input type="checkbox" v-model="proConfig.enabled" />
        <span>启用 Pro 模式（API 直连，免登录）</span>
      </label>
    </div>
    <div class="pro-row">
      <label class="pro-field">
        <span>API URL</span>
        <input
          type="url"
          v-model="proConfig.apiUrl"
          placeholder="https://flomoapp.com/iwh/xxxxxxxx/xxxxxxxxxxxxxxxxxxxxxxxx/"
          spellcheck="false"
        />
      </label>
    </div>
    <div class="pro-actions">
      <button class="btn primary" @click="onSavePro">保存配置</button>
    </div>
    <div class="pro-status">
      <div class="pro-status-line">
        <span class="pro-status-label">当前模式：</span>
        <strong v-if="proModeActive" class="pro-on">Pro 模式（API）</strong>
        <strong v-else class="pro-off">普通模式（DOM 自动化）</strong>
      </div>
      <div v-if="proModeActive" class="pro-usage-block">
        <div class="pro-status-line">
          <span class="pro-status-label">今日用量：</span>
          <span :class="['pro-usage', { 'pro-usage-warn': proUsage.value.count >= 80 }]">
            {{ proUsage.value.count }} / {{ proDailyLimit }}（{{ proUsagePercent }}%）
          </span>
        </div>
        <div class="pro-usage-bar">
          <div class="pro-usage-fill" :style="{ width: proUsagePercent + '%' }"></div>
        </div>
      </div>
      <p class="pro-warn">⚠ 切勿泄露此 API URL（他人可借此往你 flomo 写内容）</p>
    </div>
  </section>

  <section class="composer">
    <textarea
      v-model="input"
      id="note-input"
      rows="3"
      placeholder="记点什么…（支持 #标签）"
      maxlength="5000"
      @focus="onInputFocus"
    ></textarea>
    <div class="composer-row">
      <div class="tags-box">
        <button class="link-btn guide-toggle" @click="showGuide = !showGuide">
          {{ showGuide ? '收起说明 ▲' : '使用说明 ▼' }}
        </button>
        <button class="link-btn donate-toggle" title="以资鼓励，给作者众筹会员" @click="showDonate = !showDonate">{{ showDonate ? '打赏作者 ▲' : '打赏作者 ▼' }}</button>
      </div>
      <div class="composer-actions">
        <button class="btn primary" :disabled="busy || !hasContent" @click="onSave(false)">保存</button>
        <button class="btn accent" :disabled="busy || !hasContent" @click="onSave(true)" title="保存并同步到 Flomo">同步 ⤴</button>
      </div>
    </div>
  </section>

  <section v-if="showGuide" class="guide">
    <h3>使用说明</h3>
    <ol>
      <li><strong>普通模式</strong>：先打开并登录 <a href="https://v.flomoapp.com/" target="_blank">v.flomoapp.com</a>，保持标签页打开；扩展通过该网页保存笔记，<strong>无需 flomo 会员</strong>。</li>
      <li><strong>Pro 模式</strong>：点击右上 ⚙ 打开「使用配置」面板，启用并填写 flomo Pro API URL，可免登录直发 Markdown（需 flomo Pro 会员，<strong>每日 100 条</strong>）。</li>
      <li><strong>输入笔记</strong>：输入框已预填默认标签（可在「使用配置」修改），光标自动定位到标签末尾，直接在后面打字即可。</li>
      <li><strong>保存与同步</strong>：点击 <strong>保存</strong> 仅加入本地列表；点击 <strong>同步 ⤴</strong> 直接保存到 Flomo。</li>
      <li><strong>批量操作</strong>：列表上方「同步全部」处理所有待同步笔记，「清空全部」清空本地笔记（<strong>不可恢复</strong>，请先确认已同步）。</li>
      <li><strong>标签</strong>：内容中支持 <code>#标签</code>（flomo 自动识别）。</li>
      <li><strong>网页摘抄</strong>：任意网页选中文字，使用右键菜单「发送选中内容到 Flomo 随手记」，或快捷键 <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>（Mac：<kbd>⌥</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>），可在 <code>chrome://extensions/shortcuts</code> 修改。</li>
      <li><strong>网页悬浮快速记录</strong>：默认在任意网页右侧显示图标，点击可直接输入笔记，并选择「保存」或「同步 ⤴」；支持 <kbd>⌘/Ctrl</kbd>+<kbd>Enter</kbd> 快速同步。网页选中文字时也会出现 + 按钮，点击即可保存摘录。可在「使用配置」中关闭。</li>
      <li><strong>打赏作者</strong>：点击输入框旁「打赏作者 ▼」展开，显示微信 / 支付宝二维码，欢迎鼓励支持。</li>
      <li><strong>状态说明</strong>：列表中每条笔记显示同步状态——「待同步 / 同步中 / 已同步 / 失败」；失败可点单条「同步」重试，悬停查看错误。</li>
    </ol>
    <div class="guide-legend">
      <strong>状态：</strong>
      <span class="note-state state-pending">待同步</span>
      <span class="note-state state-syncing">同步中…</span>
      <span class="note-state state-synced">已同步</span>
      <span class="note-state state-failed">失败</span>
      <span class="guide-tip">失败可点单条「同步」重试</span>
    </div>
  </section>

  <!-- 打赏作者展开 -->
  <section v-if="showDonate" class="donate-section">
    <div class="donate-title">以资鼓励，给作者众筹会员</div>
    <img :src="donateUrl" alt="打赏二维码" class="donate-img" />
    <div class="donate-sub">微信 / 支付宝 扫码支持</div>
  </section>

  <section class="notes">
    <div class="notes-head">
      <h2>最近笔记</h2>
      <div class="notes-head-actions">
        <button class="link-btn danger" :disabled="notes.length === 0" @click="onClearAll">清空全部</button>
        <button class="link-btn" :disabled="busy || pendingCount === 0" @click="onSyncAll">同步全部</button>
      </div>
    </div>
    <ul class="note-list">
      <li v-for="n in notes" :key="n.id" class="note-item">
        <div class="note-main" @click="onEdit(n)">
          <div class="note-title">{{ n.title || '(无标题)' }}</div>
          <div class="note-preview">{{ n.content }}</div>
          <div class="note-meta">
            <span class="note-state" :class="statusClass(n)">
              {{ statusLabel(n) }}<template v-if="statusTime(n)">· {{ fmtTime(statusTime(n)) }}</template>
            </span>
            <span v-for="t in n.tags" :key="t" class="note-tag">#{{ t }}</span>
            <span v-if="n.lastError" class="note-err" :title="n.lastError.message">{{ n.lastError.message }}</span>
          </div>
        </div>
        <div class="note-actions">
          <button class="sync-one" :disabled="n.status === 'syncing'" @click.stop="onSync(n.id)">同步</button>
          <button class="del" @click.stop="onDelete(n.id)">删除</button>
        </div>
      </li>
      <li v-if="notes.length === 0" class="empty-tip">还没有笔记，随手记一条吧 ✍</li>
    </ul>
  </section>

</template>

<style scoped>
.header {
  padding: 12px 14px 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.header h1 {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.unofficial-note {
  margin: 0 14px 8px;
  color: var(--text-2);
  font-size: 10px;
  line-height: 1.4;
}
.icon-btn {
  border: none;
  background: none;
  font-size: 16px;
  color: var(--text-2);
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
}
.icon-btn:hover {
  color: var(--text);
}
.pro-badge {
  background: linear-gradient(135deg, var(--brand), #14a085);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.5px;
}
.pro-badge.inline {
  font-size: 9px;
  padding: 1px 4px;
  vertical-align: 1px;
}

.pro-panel {
  padding: 10px 14px 12px;
  background: var(--bg-soft);
  border-bottom: 1px solid var(--border);
  font-size: 12px;
}
.fab-panel {
  padding: 10px 14px 12px;
  background: var(--bg-soft);
  border-bottom: 1px solid var(--border);
  font-size: 12px;
}
.fab-panel h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 8px;
}
.fab-row {
  margin-bottom: 8px;
}
.fab-label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  user-select: none;
}
.fab-label input {
  accent-color: var(--brand);
}
.fab-tip {
  display: block;
  color: var(--text-2);
  font-size: 11px;
  margin-top: 4px;
  line-height: 1.4;
}
.fab-field {
  display: block;
}
.fab-field span {
  display: block;
  color: var(--text-2);
  font-size: 11px;
  margin-bottom: 3px;
}
.fab-field input {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 12px;
  outline: none;
  background: #fff;
  color: var(--text);
}
.fab-field input:focus {
  border-color: var(--brand);
}
.fab-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
}
.fab-divider {
  height: 1px;
  background: var(--border);
  margin: 10px 0;
}
.pro-row {
  margin-bottom: 8px;
}
.pro-label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  user-select: none;
}
.pro-label input {
  accent-color: var(--brand);
}
.pro-field {
  display: block;
}
.pro-field span {
  display: block;
  color: var(--text-2);
  font-size: 11px;
  margin-bottom: 3px;
}
.pro-field input {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 11px;
  font-family: ui-monospace, "SF Mono", Consolas, monospace;
  outline: none;
  background: #fff;
  color: var(--text);
}
.pro-field input:focus {
  border-color: var(--brand);
}
.pro-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}
.pro-status {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--border);
}
.pro-status-line {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 4px;
  font-size: 11px;
}
.pro-status-label {
  color: var(--text-2);
}
.pro-on {
  color: var(--brand);
}
.pro-off {
  color: var(--text-2);
}
.pro-usage {
  font-variant-numeric: tabular-nums;
  color: var(--text);
}
.pro-usage-warn {
  color: var(--amber);
  font-weight: 600;
}
.pro-usage-block {
  margin-top: 4px;
}
.pro-usage-bar {
  height: 4px;
  background: #e8eef0;
  border-radius: 2px;
  overflow: hidden;
  margin-top: 4px;
}
.pro-usage-fill {
  height: 100%;
  background: var(--brand);
  transition: width 0.3s;
}
.pro-usage-warn + .pro-usage-bar .pro-usage-fill,
.pro-usage-block:has(.pro-usage-warn) .pro-usage-fill {
  background: var(--amber);
}
.pro-warn {
  font-size: 11px;
  color: var(--amber);
  margin-top: 6px;
  line-height: 1.4;
}

.composer {
  padding: 4px 14px 10px;
  border-bottom: 1px solid var(--border);
}

#note-input {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  font-family: inherit;
  resize: none;
  outline: none;
  background: var(--bg-soft);
  color: var(--text);
  transition: border-color 0.15s;
}
#note-input:focus {
  border-color: var(--brand);
  background: #fff;
}

.composer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}
.tags-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
}
.composer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn {
  border: none;
  border-radius: 6px;
  padding: 5px 12px;
  font-size: 13px;
  transition: opacity 0.15s;
}
.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.btn.primary {
  background: var(--brand);
  color: #fff;
}
.btn.primary:hover:not(:disabled) {
  opacity: 0.9;
}
.btn.accent {
  background: var(--brand-2);
  color: #fff;
}
.btn.accent:hover:not(:disabled) {
  opacity: 0.9;
}

.notes {
  padding: 10px 14px 14px;
}
.notes-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.notes-head h2 {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.notes-head-actions {
  display: flex;
  gap: 10px;
}
.link-btn {
  border: none;
  background: none;
  color: var(--brand);
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}
.link-btn:disabled {
  color: var(--text-2);
  cursor: not-allowed;
  opacity: 0.5;
}
.link-btn:hover:not(:disabled) {
  text-decoration: underline;
}
.link-btn.danger {
  color: var(--red);
}

.note-list {
  list-style: none;
  max-height: 320px;
  overflow-y: auto;
}
.note-item {
  padding: 8px 6px;
  border-bottom: 1px solid var(--border);
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.note-item:last-child {
  border-bottom: none;
}
.note-main {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.note-title {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.note-preview {
  color: var(--text-2);
  font-size: 12px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-all;
}
.note-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-2);
}
.note-tag {
  background: #e1f5ee;
  color: var(--brand);
  border-radius: 8px;
  padding: 0 6px;
}
.note-state {
  border-radius: 8px;
  padding: 0 6px;
  font-size: 11px;
}
.state-pending {
  background: #faeeda;
  color: var(--amber);
}
.state-syncing {
  background: #e6f1fb;
  color: #185fa5;
}
.state-synced {
  background: #eaf3de;
  color: var(--green);
}
.state-failed {
  background: #fcebeb;
  color: var(--red);
}
.note-err {
  color: var(--red);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 180px;
}
.note-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.note-actions button {
  border: none;
  background: none;
  font-size: 11px;
  cursor: pointer;
  color: var(--text-2);
  padding: 1px 2px;
}
.note-actions button:hover:not(:disabled) {
  color: var(--text);
}
.note-actions .sync-one:hover:not(:disabled) {
  color: var(--brand);
}
.note-actions .del:hover {
  color: var(--red);
}

.empty-tip {
  text-align: center;
  color: var(--text-2);
  padding: 24px 0;
  font-size: 12px;
}

.guide-toggle {
  font-size: 12px;
}

.guide {
  padding: 10px 14px 12px;
  background: var(--bg-soft);
  border-bottom: 1px solid var(--border);
  max-height: 220px;
  overflow-y: auto;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text);
}

.guide h3 {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--text);
}

.guide ol {
  list-style: decimal;
  padding-left: 20px;
  margin: 0 0 8px;
}

.guide ol li {
  margin-bottom: 3px;
}

.guide a {
  color: var(--brand);
  text-decoration: none;
}

.guide a:hover {
  text-decoration: underline;
}

.guide code {
  background: #e8eef0;
  padding: 0 4px;
  border-radius: 3px;
  font-size: 11px;
  color: var(--brand);
  font-family: ui-monospace, "SF Mono", Consolas, monospace;
}

.guide kbd {
  display: inline-block;
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 4px;
  padding: 0 5px;
  font-size: 11px;
  font-family: ui-monospace, "SF Mono", Consolas, monospace;
  background: #fff;
  color: var(--text-2);
  line-height: 1.5;
}

.guide-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--border);
  font-size: 11px;
  color: var(--text-2);
}

.guide-legend strong {
  color: var(--text);
  margin-right: 2px;
}

.guide-tip {
  color: var(--text-2);
  margin-left: 4px;
}

.donate-section {
  padding: 10px 14px 12px;
  text-align: center;
  border-bottom: 1px solid var(--border);
  background: var(--bg-soft);
}
.donate-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 10px;
  line-height: 1.5;
}
.donate-img {
  width: 100%;
  max-width: 240px;
  height: auto;
  border-radius: 6px;
  display: block;
  margin: 0 auto 6px;
}
.donate-sub {
  font-size: 11px;
  color: var(--text-2);
}
</style>
