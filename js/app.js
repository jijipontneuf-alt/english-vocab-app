'use strict';

/* ============================================================
 * App コントローラ — 画面遷移・タブ操作・履歴管理
 * ============================================================ */

const App = (() => {
  // 簡易履歴スタック（戻るボタン用）
  let _stack = [];

  function back() {
    if (_stack.length > 0) {
      const prev = _stack.pop();
      prev();
    } else {
      Views.home();
    }
  }

  function pushAndCall(currentRender, newRender) {
    _stack.push(currentRender);
    newRender();
  }

  function startSession({ mode, words, title, kind, distractorPool }) {
    if (!words || words.length === 0) {
      alert('単語がありません');
      return;
    }
    // 現在の画面を履歴に積む
    const back = () => {
      // 戻り先：もし Unit 詳細から来てたらそこへ。一旦は Home へ
      Views.home();
    };
    _stack.push(back);
    if (kind === 'flash') Views.flashCard({ mode, words, title });
    else if (kind === 'quiz') Views.quiz({ mode, words, title, distractorPool });
    else if (kind === 'spell') Views.spelling({ mode, words, title });
  }

  // ──────────────── タブ操作 ────────────────
  function bindTabs() {
    document.querySelectorAll('#tabbar .tab').forEach(b => {
      b.onclick = () => {
        _stack = [];  // タブ移動でスタッククリア
        const t = b.dataset.tab;
        if (t === 'home') Views.home();
        else if (t === 'progress') Views.progress();
        else if (t === 'list') Views.list();
      };
    });
  }

  // ──────────────── 初期化 ────────────────
  async function init() {
    bindTabs();
    Views.loading();
    try {
      await Store.load();
    } catch (e) {
      document.getElementById('main').innerHTML = `
        <div class="loading">
          <div style="color:#ff3b30;font-weight:700;">⚠️ データ読み込み失敗</div>
          <div style="font-size:12px;color:#8e8e93;text-align:center;padding:0 24px;">
            data/junior-high.json または data/high-school.json が見つかりません。<br>
            ローカルで確認する場合は <code>python3 -m http.server</code> 等のHTTPサーバーで開いてください。
          </div>
          <div style="font-size:11px;color:#c7c7cc;margin-top:8px;">${e.message}</div>
        </div>
      `;
      return;
    }
    Views.home();
  }

  // ボタンの戻る処理を公開
  return { init, back, startSession };
})();

// 起動
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', App.init);
} else {
  App.init();
}
