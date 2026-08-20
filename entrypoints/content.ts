// ===== flomo-note-extension content script =====
// 职责：提供选区给快捷键，并注入网页侧边的快速记录入口。
export default defineContentScript({
  matches: ['*://*/*'],
  runAt: 'document_start',

  main() {
    // 只在顶层页面展示，避免每个 iframe 都出现一个悬浮入口。
    if (window.top !== window) return;

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.cmd === 'getSelection') {
        let text = '';
        try {
          const sel = window.getSelection();
          text = sel ? sel.toString() : '';
        } catch {
          text = '';
        }
        sendResponse({ ok: true, text: text.trim() });
        return true;
      }
      return false;
    });

    // 默认开启；配置变化后即时显示或移除，无需刷新网页。
    void refreshFloatingWidget();
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes['flomo-fab-config']) {
        void refreshFloatingWidget();
      }
    });
  },
});

const WIDGET_ID = '__flomo_notes_widget__';
const SELECTION_BUTTON_ID = '__flomo_notes_selection_button__';
const FAB_CONFIG_KEY = 'flomo-fab-config';
const DEFAULT_TAG_CONFIG_KEY = 'flomo-default-tag-config';
const DEFAULT_TAG_FALLBACK = '#随手记 ';

type FloatingSide = 'left' | 'right';
interface FloatingConfig {
  enabled: boolean;
  side: FloatingSide;
  top: number;
}

async function getFloatingConfig(): Promise<FloatingConfig> {
  try {
    const result = await chrome.storage.local.get(FAB_CONFIG_KEY);
    const config = result[FAB_CONFIG_KEY];
    const side: FloatingSide = config?.side === 'left' ? 'left' : 'right';
    const top = typeof config?.top === 'number' && Number.isFinite(config.top)
      ? Math.min(92, Math.max(8, config.top))
      : 50;
    return {
      enabled: !(config && typeof config === 'object' && config.enabled === false),
      side,
      top,
    };
  } catch {
    return { enabled: true, side: 'right', top: 50 };
  }
}

async function refreshFloatingWidget(): Promise<void> {
  const config = await getFloatingConfig();
  const current = document.getElementById(WIDGET_ID);
  if (config.enabled) {
    if (!current) injectFloatingWidget(config);
  } else {
    current?.remove();
    document.getElementById(SELECTION_BUTTON_ID)?.remove();
  }
}

function injectFloatingWidget(config: FloatingConfig): void {
  if (document.getElementById(WIDGET_ID)) return;

  const host = document.createElement('div');
  host.id = WIDGET_ID;
  host.style.cssText = 'position:fixed;z-index:2147483647;isolation:isolate;width:32px;height:36px;';
  host.style.top = `${config.top}%`;
  host.style[config.side] = '0';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      *, *::before, *::after { box-sizing: border-box; }
      .widget { position: relative; width: 32px; height: 36px; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; color: #1f2328; }
      .trigger { width: 32px; height: 36px; border: 0; border-radius: 10px 0 0 10px; background: #0f6e56; color: #fff; cursor: grab; box-shadow: 0 3px 12px rgba(0, 0, 0, .2); display: flex; align-items: center; justify-content: center; padding: 0; transition: transform .18s ease, background .18s ease; }
      .trigger:active { cursor: grabbing; }
      .trigger:hover { background: #0b5b47; }
      .widget.left .trigger { border-radius: 0 10px 10px 0; }
      .widget.docked.right .trigger { transform: translateX(20px); }
      .widget.docked.left .trigger { transform: translateX(-20px); }
      .widget.open .trigger, .widget.docked .trigger:hover { transform: translateX(0); }
      .trigger:focus-visible, textarea:focus-visible, .action:focus-visible { outline: 2px solid #72c5b1; outline-offset: 2px; }
      .trigger svg { width: 18px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
      .panel { position: absolute; top: 50%; transform: translateY(-50%) translateX(8px); width: min(330px, calc(100vw - 72px)); padding: 12px; border: 1px solid #e3e5e8; border-radius: 12px; background: #fff; box-shadow: 0 10px 30px rgba(0, 0, 0, .2); opacity: 0; pointer-events: none; transition: opacity .16s ease, transform .16s ease; }
      .widget.right .panel { right: 40px; }
      .widget.left .panel { left: 40px; transform: translateY(-50%) translateX(-8px); }
      .widget.open .panel { opacity: 1; pointer-events: auto; transform: translateY(-50%) translateX(0); }
      .heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 14px; font-weight: 600; }
      .close { border: 0; background: transparent; color: #6b7280; font-size: 20px; line-height: 1; cursor: pointer; padding: 0 2px; }
      textarea { display: block; width: 100%; min-height: 94px; resize: vertical; border: 1px solid #d9dde3; border-radius: 8px; padding: 8px 9px; color: #1f2328; background: #f6f7f9; font: 13px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; outline: none; }
      textarea:focus { background: #fff; border-color: #0f6e56; }
      .footer { display: flex; align-items: center; justify-content: flex-end; gap: 7px; margin-top: 9px; }
      .action { border: 0; border-radius: 6px; padding: 6px 11px; color: #fff; cursor: pointer; font: 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
      .save { background: #0f6e56; }
      .sync { background: #d85a30; }
      .action:hover:not(:disabled) { opacity: .9; }
      .action:disabled { cursor: wait; opacity: .55; }
      .message { margin-right: auto; color: #6b7280; font-size: 11px; }
      .message.error { color: #c2362b; }
      .settings { margin-top: 9px; padding-top: 8px; border-top: 1px solid #eef0f2; }
      .setting-toggle { display: flex; align-items: center; gap: 6px; color: #30353b; font-size: 12px; cursor: pointer; user-select: none; }
      .setting-toggle input { margin: 0; accent-color: #0f6e56; }
      .setting-tip { margin: 4px 0 0 20px; color: #6b7280; font-size: 11px; line-height: 1.4; }
      @media (max-width: 420px) { .panel { top: 0; transform: translateY(-14px) translateX(8px); } .widget.left .panel { transform: translateY(-14px) translateX(-8px); } .widget.open .panel { transform: translateY(-14px) translateX(0); } }
    </style>
    <div class="widget">
      <div class="panel" role="dialog" aria-label="快速记录">
        <div class="heading"><span>快速记录</span><button class="close" type="button" aria-label="关闭">×</button></div>
        <textarea maxlength="5000" placeholder="记点什么…（支持 #标签）"></textarea>
        <div class="footer"><span class="message" aria-live="polite"></span><button class="action save" type="button">保存</button><button class="action sync" type="button">同步 ⤴</button></div>
        <div class="settings">
          <label class="setting-toggle"><input class="disable-toggle" type="checkbox"><span>关闭悬浮图标</span></label>
          <div class="setting-tip">关闭后当前网页不再显示悬浮入口；可在扩展弹窗右上角「使用配置」中重新开启。</div>
        </div>
      </div>
      <button class="trigger" type="button" aria-label="打开快速记录" title="拖动或点击打开快速记录"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-3.2-6 3.2z"/></svg></button>
    </div>
  `;

  const widget = shadow.querySelector('.widget') as HTMLDivElement;
  const trigger = shadow.querySelector('.trigger') as HTMLButtonElement;
  const close = shadow.querySelector('.close') as HTMLButtonElement;
  const textarea = shadow.querySelector('textarea') as HTMLTextAreaElement;
  const saveButton = shadow.querySelector('.save') as HTMLButtonElement;
  const syncButton = shadow.querySelector('.sync') as HTMLButtonElement;
  const message = shadow.querySelector('.message') as HTMLSpanElement;
  const disableToggle = shadow.querySelector('.disable-toggle') as HTMLInputElement;
  widget.classList.add(config.side, 'docked');
  let defaultTag = DEFAULT_TAG_FALLBACK;
  let suppressClick = false;
  let dragState: { pointerId: number; startX: number; startY: number; startLeft: number; startTop: number; moved: boolean } | null = null;

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const saveDockPosition = () => {
    const rect = host.getBoundingClientRect();
    const side: FloatingSide = rect.left + rect.width / 2 < window.innerWidth / 2 ? 'left' : 'right';
    const top = clamp((rect.top / Math.max(1, window.innerHeight)) * 100, 8, 92);
    host.style.left = side === 'left' ? '0px' : 'auto';
    host.style.right = side === 'right' ? '0px' : 'auto';
    host.style.top = `${top}%`;
    widget.classList.remove('left', 'right');
    widget.classList.add(side, 'docked');
    void chrome.runtime.sendMessage({ cmd: 'setFabConfig', data: { side, top } });
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;
    if (!dragState.moved) return;
    widget.classList.remove('docked');
    host.style.left = `${clamp(dragState.startLeft + dx, 0, Math.max(0, window.innerWidth - host.offsetWidth))}px`;
    host.style.right = 'auto';
    host.style.top = `${clamp(dragState.startTop + dy, 8, Math.max(8, window.innerHeight - host.offsetHeight - 8))}px`;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const moved = dragState.moved;
    dragState = null;
    if (moved) {
      suppressClick = true;
      saveDockPosition();
      window.setTimeout(() => { suppressClick = false; }, 0);
    } else {
      widget.classList.add('docked');
    }
  };

  const open = async () => {
    widget.classList.add('open');
    try {
      const stored = await chrome.storage.local.get(DEFAULT_TAG_CONFIG_KEY);
      const tag = stored[DEFAULT_TAG_CONFIG_KEY]?.tag;
      defaultTag = typeof tag === 'string' && tag.trim() ? tag : DEFAULT_TAG_FALLBACK;
    } catch { /* use fallback */ }
    if (!textarea.value) textarea.value = defaultTag;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  };
  const closePanel = () => {
    widget.classList.remove('open');
    message.textContent = '';
    message.classList.remove('error');
  };
  const save = async (andSync: boolean) => {
    const content = textarea.value.trim();
    if (!content || content === defaultTag.trim()) {
      message.textContent = '请输入笔记内容';
      message.classList.add('error');
      textarea.focus();
      return;
    }
    saveButton.disabled = true;
    syncButton.disabled = true;
    message.classList.remove('error');
    message.textContent = andSync ? '同步中…' : '保存中…';
    try {
      const note = await chrome.runtime.sendMessage({ cmd: 'saveNote', data: { content } });
      if (andSync && note?.id) {
        const syncResult = await chrome.runtime.sendMessage({ cmd: 'syncNote', data: { id: note.id } });
        if (!syncResult?.ok) throw new Error('SYNC_FAILED');
      }
      textarea.value = defaultTag;
      message.textContent = andSync ? '已保存并同步' : '已保存到本地';
      window.setTimeout(closePanel, 900);
    } catch (error) {
      message.textContent = error instanceof Error && error.message === 'SYNC_FAILED'
        ? '同步失败，已保存到本地'
        : '保存失败，请重试';
      message.classList.add('error');
    } finally {
      saveButton.disabled = false;
      syncButton.disabled = false;
    }
  };

  trigger.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const rect = host.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: rect.left,
      startTop: rect.top,
      moved: false,
    };
    trigger.setPointerCapture(event.pointerId);
  });
  trigger.addEventListener('pointermove', onPointerMove);
  trigger.addEventListener('pointerup', onPointerUp);
  trigger.addEventListener('pointercancel', onPointerUp);
  trigger.addEventListener('click', () => {
    if (suppressClick) return;
    widget.classList.contains('open') ? closePanel() : void open();
  });
  close.addEventListener('click', closePanel);
  saveButton.addEventListener('click', () => void save(false));
  syncButton.addEventListener('click', () => void save(true));
  disableToggle.addEventListener('change', async () => {
    disableToggle.disabled = true;
    try {
      await chrome.runtime.sendMessage({ cmd: 'setFabConfig', data: { enabled: !disableToggle.checked } });
    } catch {
      disableToggle.checked = false;
    } finally {
      disableToggle.disabled = false;
    }
  });
  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closePanel();
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void save(true);
    }
  });

  document.documentElement.appendChild(host);
  injectSelectionButton();
}

function injectSelectionButton(): void {
  if (document.getElementById(SELECTION_BUTTON_ID)) return;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  const button = document.createElement('button');
  button.id = SELECTION_BUTTON_ID;
  button.textContent = '+';
  button.title = '添加到 Flomo 随手记';
  button.style.cssText = 'position:fixed;z-index:2147483647;width:28px;height:28px;line-height:28px;border:none;border-radius:8px;background:#1f7a4d;color:#fff;font-size:16px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);padding:0;text-align:center;display:none;';
  button.addEventListener('click', () => {
    const text = window.getSelection()?.toString().trim() || '';
    if (text) void chrome.runtime.sendMessage({ cmd: 'saveNote', data: { content: text } });
    button.style.display = 'none';
  });
  document.documentElement.appendChild(button);

  document.addEventListener('mouseup', () => {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      const selection = window.getSelection();
      const text = selection?.toString().trim() || '';
      if (!text || !selection?.rangeCount) return void (button.style.display = 'none');
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return void (button.style.display = 'none');
      button.style.left = `${Math.max(8, Math.min(rect.left + rect.width / 2 - 14, window.innerWidth - 40))}px`;
      button.style.top = `${Math.max(8, rect.top - 34)}px`;
      button.style.display = 'block';
    }, 0);
  });
  document.addEventListener('mousedown', (event) => {
    if (event.target !== button) button.style.display = 'none';
  });
}
