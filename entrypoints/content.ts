// ===== flomo-notes-extension v1.3 content script =====
// 职责：为快捷键路径提供 getSelection；同时注入一个轻量划选悬浮按钮
export default defineContentScript({
  matches: ['*://*/*'],
  runAt: 'document_start',

  main() {
    // 快捷键路径：返回当前选区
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

    // 读取划选悬浮按钮配置；启用时才注入（开关变化后刷新页面即生效）
    try {
      chrome.runtime.sendMessage({ cmd: 'getFabConfig' }, (resp: any) => {
        const enabled = !!(resp && resp.enabled);
        if (enabled) injectFloatingButton();
      });
    } catch {
      injectFloatingButton();
    }
  },
});

function injectFloatingButton() {
  const SHOW_DELAY = 0;
  const btnId = '__flomo_notes_fab__';
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  function ensureButton(): HTMLButtonElement | null {
    let btn = document.getElementById(btnId) as HTMLButtonElement | null;
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = btnId;
    btn.textContent = '+';
    btn.title = '添加到 Flomo 随手记';
    btn.style.cssText =
      'position:fixed;z-index:2147483647;width:28px;height:28px;line-height:28px;' +
      'border:none;border-radius:8px;background:#1f7a4d;color:#fff;font-size:16px;' +
      'cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);padding:0;text-align:center;' +
      'display:none;transition:opacity .15s ease;';
    btn.addEventListener('click', () => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      if (text) {
        chrome.runtime.sendMessage({ cmd: 'saveNote', data: { content: text } }).then(() => {
          btn.style.display = 'none';
        });
      }
    });
    document.documentElement.appendChild(btn);
    return btn;
  }

  document.addEventListener('mouseup', () => {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    hideTimer = setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      const btn = ensureButton();
      if (!btn) return;
      if (!text || sel?.rangeCount === 0) {
        btn.style.display = 'none';
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) {
        btn.style.display = 'none';
        return;
      }
      const x = Math.min(rect.left + rect.width / 2 - 14, window.innerWidth - 40);
      const y = Math.max(8, rect.top - 34);
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.display = 'block';
    }, SHOW_DELAY);
  });

  document.addEventListener('mousedown', (e) => {
    const btn = document.getElementById(btnId);
    if (btn && e.target !== btn && !btn.contains(e.target as Node)) {
      btn.style.display = 'none';
    }
  });
}
