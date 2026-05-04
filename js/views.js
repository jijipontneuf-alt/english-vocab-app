'use strict';

/* ============================================================
 * View 層 — 各画面の HTML を生成・描画する
 * ============================================================ */

const Views = (() => {

  // ──────────────── ヘルパ ────────────────
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }
  function escapeHtml(s) {
    return String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function setMain(node) {
    const main = document.getElementById('main');
    main.innerHTML = '';
    main.appendChild(node);
    main.scrollTop = 0;
  }

  function setTopbar({ title = '英単語トレーニング', back = false, reset = null }) {
    document.getElementById('topTitle').textContent = title;
    const backBtn = document.getElementById('backBtn');
    backBtn.hidden = !back;
    backBtn.onclick = () => App.back();
    const resetBtn = document.getElementById('resetBtn');
    if (reset) {
      resetBtn.hidden = false;
      resetBtn.onclick = reset;
    } else {
      resetBtn.hidden = true;
      resetBtn.onclick = null;
    }
  }

  function setActiveTab(name) {
    document.querySelectorAll('#tabbar .tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === name);
    });
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.9;
    speechSynthesis.speak(u);
  }

  // ──────────────── ホーム ────────────────
  function home() {
    setActiveTab('home');
    setTopbar({ title: '英単語トレーニング' });
    const mode = Store.getMode();
    const root = el(`<div></div>`);

    // モード切替
    const segHTML = `
      <div class="section" style="padding-bottom:0;">
        <div class="segmented">
          <button data-m="juniorHigh" class="${mode==='juniorHigh'?'active':''}">中学定期試験</button>
          <button data-m="highSchool" class="${mode==='highSchool'?'active':''}">高校受験</button>
        </div>
      </div>
    `;
    const seg = el(segHTML);
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        Store.setMode(b.dataset.m);
        home();
      };
    });
    root.appendChild(seg);

    if (mode === 'juniorHigh') {
      root.appendChild(juniorHighHome());
    } else {
      root.appendChild(highSchoolHome());
    }

    root.appendChild(creditFooter());
    setMain(root);
  }

  function creditFooter() {
    return el(`
      <div class="credit">
        単語データ出典: 星組の英単語置き場 (hoshigumi.net) / 東京書籍 NEW HORIZON 2025年度版<br>
        本アプリは個人学習用補助ツールです。
      </div>
    `);
  }

  // ──────────────── 中学モード Home ────────────────
  let _selectedGrade = 1;
  function juniorHighHome() {
    const wrap = el(`<div></div>`);
    const total = Store.allWords('juniorHigh').length;
    const studied = Store.studiedCount('juniorHigh');
    const pct = total > 0 ? Math.round(studied / total * 100) : 0;

    wrap.appendChild(el(`
      <div class="hero jh">
        <h3>中学定期試験対策</h3>
        <div class="sub">NEW HORIZON 2025</div>
        <div class="stats">
          <div class="stat"><div class="v">${total}</div><div class="k">総単語</div></div>
          <div class="stat"><div class="v">${studied}</div><div class="k">学習済</div></div>
          <div class="stat"><div class="v">${pct}%</div><div class="k">達成率</div></div>
        </div>
      </div>
    `));

    // 学年セレクタ
    const gradeSeg = el(`
      <div class="section" style="padding-top:8px;padding-bottom:8px;">
        <div class="segmented">
          <button data-g="1" class="${_selectedGrade===1?'active':''}">中1</button>
          <button data-g="2" class="${_selectedGrade===2?'active':''}">中2</button>
          <button data-g="3" class="${_selectedGrade===3?'active':''}">中3</button>
        </div>
      </div>
    `);
    gradeSeg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        _selectedGrade = parseInt(b.dataset.g, 10);
        home();
      };
    });
    wrap.appendChild(gradeSeg);

    // 苦手復習
    const weak = Store.weakWords('juniorHigh');
    if (weak.length > 0) {
      const wb = el(`
        <div class="section" style="padding-top:0;">
          <button class="study-btn" id="weakBtn">
            <div class="icon-box weak">⚠️</div>
            <div class="txt">
              <div class="t">苦手単語を復習</div>
              <div class="s">${weak.length}語 (正答率60%未満)</div>
            </div>
            <div class="arrow">›</div>
          </button>
        </div>
      `);
      wb.querySelector('#weakBtn').onclick = () => App.startSession({
        mode: 'juniorHigh',
        words: weak,
        title: '苦手単語の復習',
        kind: 'flash',
      });
      wrap.appendChild(wb);
    }

    // Unit グリッド
    const unitsBox = el(`
      <div class="section" style="padding-top:0;">
        <h2>UNIT から選ぶ</h2>
        <div class="unit-grid"></div>
      </div>
    `);
    const grid = unitsBox.querySelector('.unit-grid');
    Store.jhUnits(_selectedGrade).forEach(u => {
      grid.appendChild(unitCard(_selectedGrade, u));
    });
    wrap.appendChild(unitsBox);

    return wrap;
  }

  function unitCard(grade, unit) {
    const words = Store.jhWords(grade, unit, null);
    const imp = words.filter(w => w.important).length;
    const wp = Store.withProgress('juniorHigh', words);
    const studied = wp.filter(w => w.totalCount > 0).length;
    const pct = words.length > 0 ? Math.round(studied / words.length * 100) : 0;
    const card = el(`
      <button class="unit-card jh">
        <div class="uc-name">${escapeHtml(unit)}</div>
        <div class="uc-meta">
          <span>${words.length}語</span>
          ${imp > 0 ? `<span class="uc-star">★ ${imp}</span>` : ''}
        </div>
        <div class="uc-bar"><div class="uc-bar-fill" style="width:${pct}%"></div></div>
        <div class="uc-progress">${studied}/${words.length} 学習済</div>
      </button>
    `);
    card.onclick = () => unitDetail(grade, unit);
    return card;
  }

  // ──────────────── Unit 詳細（Part 選択） ────────────────
  function unitDetail(grade, unit) {
    setTopbar({ title: `中${grade} ${unit}`, back: true });
    const allParts = Store.jhParts(grade, unit);
    // 直近の選択範囲を復元
    const last = Store.getLastRange();
    let selected;
    if (last && last.grade === grade && last.unit === unit) {
      selected = new Set(last.parts);
    } else {
      selected = new Set(allParts);
    }
    const allWords = Store.jhWords(grade, unit, null);
    const pages = [...new Set(allWords.map(w => w.textbookPages).filter(Boolean))].sort().join(' / ');
    const imp = allWords.filter(w => w.important).length;

    const root = el(`<div></div>`);
    root.appendChild(el(`
      <div class="detail-header">
        <div class="name">中${grade} ${escapeHtml(unit)}</div>
        ${pages ? `<div class="ref">教科書: ${escapeHtml(pages)}</div>` : ''}
        <div class="stats">
          <span>📘 ${allWords.length}語</span>
          ${imp > 0 ? `<span class="imp">★ 重要 ${imp}語</span>` : ''}
        </div>
      </div>
    `));

    // Part コントロール
    const ctrl = el(`
      <div class="part-controls">
        <span class="lbl">出題する Part を選ぶ</span>
        <button id="toggleAll"></button>
      </div>
    `);
    root.appendChild(ctrl);

    const chips = el(`<div class="part-chips"></div>`);
    function renderChips() {
      chips.innerHTML = '';
      allParts.forEach(p => {
        const cnt = Store.jhWords(grade, unit, new Set([p])).length;
        const c = el(`
          <button class="part-chip ${selected.has(p) ? 'selected' : ''}">
            <span class="pn">${escapeHtml(p)}</span>
            <span class="pc">${cnt}語</span>
          </button>
        `);
        c.onclick = () => {
          if (selected.has(p)) selected.delete(p);
          else selected.add(p);
          updateUI();
        };
        chips.appendChild(c);
      });
    }
    root.appendChild(chips);

    const rangeInfo = el(`<div class="range-info"></div>`);
    root.appendChild(rangeInfo);

    // 学習方法ボタン
    const buttons = el(`
      <div class="section">
        <button class="study-btn" id="bFlash">
          <div class="icon-box flash">🃏</div>
          <div class="txt"><div class="t">フラッシュカード</div><div class="s">1枚ずつめくって覚える</div></div>
          <div class="arrow">›</div>
        </button>
        <div style="height:8px;"></div>
        <button class="study-btn" id="bQuiz">
          <div class="icon-box quiz">❓</div>
          <div class="txt"><div class="t">4択クイズ</div><div class="s">20問のテスト形式</div></div>
          <div class="arrow">›</div>
        </button>
        <div style="height:8px;"></div>
        <button class="study-btn" id="bSpell">
          <div class="icon-box spell">✏️</div>
          <div class="txt"><div class="t">書き取りテスト</div><div class="s">意味を見て英語を入力</div></div>
          <div class="arrow">›</div>
        </button>
      </div>
    `);
    root.appendChild(buttons);

    function getCurrentWords() {
      return Store.jhWords(grade, unit, selected.size === allParts.length ? null : selected);
    }
    function getTitle() {
      if (selected.size === 0) return `中${grade} ${unit}`;
      if (selected.size === allParts.length) return `中${grade} ${unit}`;
      const partsList = allParts.filter(p => selected.has(p)).join(' / ');
      return `中${grade} ${unit} (${partsList})`;
    }

    function updateUI() {
      // 全選択トグル
      const allSel = selected.size === allParts.length;
      ctrl.querySelector('#toggleAll').textContent = allSel ? '全て解除' : '全て選ぶ';
      ctrl.querySelector('#toggleAll').onclick = () => {
        if (allSel) selected.clear();
        else selected = new Set(allParts);
        updateUI();
      };
      const cnt = getCurrentWords().length;
      rangeInfo.textContent = `${cnt}語が出題範囲`;
      // ボタン無効化
      buttons.querySelector('#bFlash').disabled = cnt === 0;
      buttons.querySelector('#bQuiz').disabled = cnt < 4;
      buttons.querySelector('#bSpell').disabled = cnt === 0;
      renderChips();
    }
    function persistRange() {
      Store.saveLastRange(grade, unit, [...selected]);
    }
    buttons.querySelector('#bFlash').onclick = () => {
      persistRange();
      App.startSession({
        mode: 'juniorHigh', words: getCurrentWords(),
        title: getTitle(), kind: 'flash',
      });
    };
    buttons.querySelector('#bQuiz').onclick = () => {
      persistRange();
      App.startSession({
        mode: 'juniorHigh', words: getCurrentWords(),
        title: getTitle(), kind: 'quiz',
        distractorPool: Store.jhWords(grade, unit, null),
      });
    };
    buttons.querySelector('#bSpell').onclick = () => {
      persistRange();
      App.startSession({
        mode: 'juniorHigh', words: getCurrentWords(),
        title: getTitle(), kind: 'spell',
      });
    };

    updateUI();
    setMain(root);
  }

  // ──────────────── 高校受験モード Home ────────────────
  function highSchoolHome() {
    const wrap = el(`<div></div>`);
    const total = Store.allWords('highSchool').length;
    const studied = Store.studiedCount('highSchool');
    const pct = total > 0 ? Math.round(studied / total * 100) : 0;

    wrap.appendChild(el(`
      <div class="hero hs">
        <h3>高校入試英単語</h3>
        <div class="sub">難関私立レベル</div>
        <div class="stats">
          <div class="stat"><div class="v">${total}</div><div class="k">総単語</div></div>
          <div class="stat"><div class="v">${studied}</div><div class="k">学習済</div></div>
          <div class="stat"><div class="v">${pct}%</div><div class="k">達成率</div></div>
        </div>
      </div>
    `));

    // 全単語フラッシュ + 4択
    const sec = el(`<div class="section" style="padding-top:8px;"></div>`);
    const allW = Store.allWords('highSchool');
    const flash = el(`
      <button class="study-btn">
        <div class="icon-box flash">🃏</div>
        <div class="txt"><div class="t">全単語フラッシュカード</div><div class="s">${allW.length}語</div></div>
        <div class="arrow">›</div>
      </button>
    `);
    flash.onclick = () => App.startSession({
      mode: 'highSchool', words: allW, title: '全単語フラッシュカード', kind: 'flash',
    });
    sec.appendChild(flash);
    sec.appendChild(el(`<div style="height:8px;"></div>`));

    const quiz = el(`
      <button class="study-btn">
        <div class="icon-box quiz">❓</div>
        <div class="txt"><div class="t">4択クイズ</div><div class="s">ランダム20問</div></div>
        <div class="arrow">›</div>
      </button>
    `);
    quiz.onclick = () => App.startSession({
      mode: 'highSchool', words: allW, title: '4択クイズ', kind: 'quiz',
    });
    sec.appendChild(quiz);

    const weak = Store.weakWords('highSchool');
    if (weak.length > 0) {
      sec.appendChild(el(`<div style="height:8px;"></div>`));
      const wb = el(`
        <button class="study-btn">
          <div class="icon-box weak">⚠️</div>
          <div class="txt"><div class="t">苦手単語を復習</div><div class="s">${weak.length}語</div></div>
          <div class="arrow">›</div>
        </button>
      `);
      wb.onclick = () => App.startSession({
        mode: 'highSchool', words: weak, title: '苦手単語の復習', kind: 'flash',
      });
      sec.appendChild(wb);
    }
    wrap.appendChild(sec);

    // カテゴリ別
    const catSec = el(`<div class="section" style="padding-top:0;"><h2>カテゴリで学ぶ</h2></div>`);
    Store.categories('highSchool').forEach(cat => {
      const catW = Store.wordsForCategory('highSchool', cat);
      const wp = Store.withProgress('highSchool', catW);
      const studiedC = wp.filter(w => w.totalCount > 0).length;
      const p = catW.length > 0 ? Math.round(studiedC / catW.length * 100) : 0;
      const icon = ({'動詞':'🔁','名詞':'📦','形容詞':'🎨','副詞':'⚡','熟語':'💬'})[cat] || '📚';
      const row = el(`
        <button class="study-btn" style="margin-bottom:8px;">
          <div class="icon-box flash" style="background:linear-gradient(135deg,#10B981,#059669);">${icon}</div>
          <div class="txt">
            <div class="t">${escapeHtml(cat)}</div>
            <div class="s">${catW.length}語 / ${p}% 学習済</div>
          </div>
          <div class="arrow">›</div>
        </button>
      `);
      row.onclick = () => App.startSession({
        mode: 'highSchool', words: catW, title: cat, kind: 'flash',
      });
      catSec.appendChild(row);
    });
    wrap.appendChild(catSec);

    return wrap;
  }

  // ──────────────── フラッシュカード ────────────────
  function flashCard({ mode, words, title }) {
    setTopbar({ title, back: true });
    setActiveTab('');
    let direction = 'enToJp';  // 英→日 / 日→英
    let cards = shuffle(words);
    let idx = 0;
    let flipped = false;

    const root = el(`
      <div class="fc-screen">
        <div class="segmented" style="margin-bottom:8px;">
          <button data-d="enToJp" class="active">英 → 日</button>
          <button data-d="jpToEn">日 → 英</button>
        </div>
        <div class="fc-bar"><div class="fc-bar-fill"></div></div>
        <div class="fc-progress"></div>
        <div class="flashcard-wrap">
          <div class="flashcard">
            <div class="fc-side fc-front"></div>
            <div class="fc-side fc-back"></div>
          </div>
        </div>
        <div class="fc-tip"></div>
        <div class="fc-bottom"></div>
      </div>
    `);
    root.querySelectorAll('.segmented button').forEach(b => {
      b.onclick = () => {
        direction = b.dataset.d;
        cards = shuffle(words);
        idx = 0; flipped = false;
        root.querySelectorAll('.segmented button').forEach(x => x.classList.toggle('active', x.dataset.d === direction));
        renderCard();
      };
    });

    const cardEl = root.querySelector('.flashcard');
    const front = root.querySelector('.fc-front');
    const back = root.querySelector('.fc-back');
    const bar = root.querySelector('.fc-bar-fill');
    const prog = root.querySelector('.fc-progress');
    const tip = root.querySelector('.fc-tip');
    const bottom = root.querySelector('.fc-bottom');

    function renderCard() {
      if (idx >= cards.length) {
        showCompletion();
        return;
      }
      const w = cards[idx];
      flipped = false;
      cardEl.classList.remove('flipped');

      const showEnglishOnFront = direction === 'enToJp';
      // 表面
      front.innerHTML = `
        <div class="fc-main">${escapeHtml(showEnglishOnFront ? w.english : w.japanese)}</div>
        <div class="fc-cat">${escapeHtml(w.category)}</div>
      `;
      // 裏面
      back.innerHTML = `
        ${w.important ? `<div class="fc-imp">★ 重要語</div>` : ''}
        <div class="fc-main">${escapeHtml(showEnglishOnFront ? w.japanese : w.english)}</div>
        ${w.katakana ? `<div class="fc-kana">${escapeHtml(w.katakana)}</div>` : ''}
        <div class="fc-cat">${escapeHtml(showEnglishOnFront ? w.english : w.japanese)}</div>
        ${w.example ? `<div class="fc-cat" style="font-style:italic;color:#1d4ed8;">${escapeHtml(w.example)}<br>${escapeHtml(w.exampleJapanese || '')}</div>` : ''}
      `;
      bar.style.width = `${idx / cards.length * 100}%`;
      prog.textContent = `${idx + 1} / ${cards.length}`;
      tip.textContent = 'カードをタップして答えを確認';

      // 発音 + 判定ボタン
      bottom.innerHTML = '';
      if ((direction === 'enToJp' && !flipped) || (direction === 'jpToEn' && flipped)) {
        const sb = el(`<button class="fc-speak">🔊 発音を聞く</button>`);
        sb.onclick = (e) => { e.stopPropagation(); speak(w.english); };
        bottom.appendChild(sb);
      }
    }

    cardEl.onclick = () => {
      flipped = !flipped;
      cardEl.classList.toggle('flipped', flipped);
      tip.textContent = flipped ? '○か×を選んでください' : 'カードをタップして答えを確認';
      bottom.innerHTML = '';
      const w = cards[idx];
      if (flipped) {
        // 判定ボタン
        const actions = el(`
          <div class="fc-actions">
            <button class="fc-action wrong"><div class="em">❌</div><div class="lbl">もう一度</div></button>
            <button class="fc-action correct"><div class="em">⭕</div><div class="lbl">覚えた！</div></button>
          </div>
        `);
        actions.querySelector('.wrong').onclick = () => answer(false);
        actions.querySelector('.correct').onclick = () => answer(true);
        bottom.appendChild(actions);
        // 発音ボタン（裏面でも英語が見えるなら）
        const showEng = (direction === 'jpToEn' && flipped);
        if (showEng || direction === 'enToJp') {
          const sb = el(`<button class="fc-speak">🔊 発音を聞く</button>`);
          sb.onclick = (e) => { e.stopPropagation(); speak(w.english); };
          bottom.appendChild(sb);
        }
      } else {
        if (direction === 'enToJp') {
          const sb = el(`<button class="fc-speak">🔊 発音を聞く</button>`);
          sb.onclick = (e) => { e.stopPropagation(); speak(w.english); };
          bottom.appendChild(sb);
        }
      }
    };

    function answer(correct) {
      Store.record(mode, cards[idx].id, correct);
      idx++;
      renderCard();
    }

    function showCompletion() {
      bar.style.width = '100%';
      prog.textContent = `完了 (${cards.length}/${cards.length})`;
      tip.textContent = '';
      cardEl.style.display = 'none';
      bottom.innerHTML = `
        <div class="result-wrap">
          <div style="font-size:60px;">⭐</div>
          <div class="result-msg">セッション完了！</div>
          <button class="action-btn primary" id="restart">もう一度</button>
          <button class="action-btn outline" id="goBack">戻る</button>
        </div>
      `;
      bottom.querySelector('#restart').onclick = () => {
        cards = shuffle(words); idx = 0; cardEl.style.display = '';
        renderCard();
      };
      bottom.querySelector('#goBack').onclick = () => App.back();
    }

    renderCard();
    setMain(root);
  }

  // ──────────────── 4択クイズ ────────────────
  function quiz({ mode, words, title, distractorPool }) {
    setTopbar({ title, back: true });
    setActiveTab('');
    let direction = 'enToJp';
    let qWords = [];
    let pool = distractorPool && distractorPool.length >= 4 ? distractorPool : words;
    let idx = 0;
    let selected = null;
    let correctCount = 0;
    let wrongList = [];
    const TOTAL = Math.min(20, words.length);

    const root = el(`
      <div>
        <div class="section" style="padding:12px 16px 0;">
          <div class="segmented">
            <button data-d="enToJp" class="active">英→日</button>
            <button data-d="jpToEn">日→英</button>
          </div>
        </div>
        <div class="fc-bar" style="margin:0 16px;"><div class="fc-bar-fill"></div></div>
        <div class="fc-progress" id="qprog"></div>
        <div id="qbody"></div>
      </div>
    `);
    root.querySelectorAll('.segmented button').forEach(b => {
      b.onclick = () => {
        direction = b.dataset.d;
        root.querySelectorAll('.segmented button').forEach(x => x.classList.toggle('active', x.dataset.d === direction));
        startQuiz();
      };
    });
    const bar = root.querySelector('.fc-bar-fill');
    const prog = root.querySelector('#qprog');
    const body = root.querySelector('#qbody');

    function startQuiz() {
      qWords = shuffle(words).slice(0, TOTAL);
      idx = 0; correctCount = 0; wrongList = [];
      renderQ();
    }

    function genChoices(w) {
      const correctAns = direction === 'enToJp' ? w.japanese : w.english;
      const others = shuffle(pool.filter(x => x.id !== w.id)).slice(0, 3)
        .map(x => direction === 'enToJp' ? x.japanese : x.english);
      return shuffle([correctAns, ...others]);
    }

    function renderQ() {
      if (idx >= qWords.length) {
        showResult();
        return;
      }
      const w = qWords[idx];
      selected = null;
      bar.style.width = `${idx / qWords.length * 100}%`;
      prog.textContent = `${idx + 1} / ${qWords.length}問   ✓${correctCount}`;
      const showEn = direction === 'enToJp';
      const term = showEn ? w.english : w.japanese;
      const choices = genChoices(w);
      body.innerHTML = `
        <div class="quiz-q">
          <div class="ask">${showEn ? '次の英単語の意味は？' : '次の日本語の英訳は？'}</div>
          <div class="term-row">
            <div class="term">${escapeHtml(term)}</div>
            ${showEn ? `<button class="speak-mini">🔊</button>` : ''}
          </div>
          <div class="reveal" hidden></div>
        </div>
        <div class="choices"></div>
        <button class="next-btn" id="nextBtn" hidden>次の問題へ</button>
      `;
      const speakBtn = body.querySelector('.speak-mini');
      if (speakBtn) speakBtn.onclick = () => speak(w.english);
      const correctAns = showEn ? w.japanese : w.english;
      const choicesEl = body.querySelector('.choices');
      choices.forEach(c => {
        const b = el(`<button class="choice"><span>${escapeHtml(c)}</span></button>`);
        b.onclick = () => selectChoice(b, c, correctAns, w);
        choicesEl.appendChild(b);
      });
    }

    function selectChoice(btn, choice, correct, word) {
      if (selected !== null) return;
      selected = choice;
      const all = body.querySelectorAll('.choice');
      all.forEach(b => {
        b.disabled = true;
        const t = b.querySelector('span').textContent;
        if (t === correct) b.classList.add('correct');
        else if (t === choice) b.classList.add('wrong');
      });
      const isCorrect = choice === correct;
      if (isCorrect) {
        correctCount++;
        Store.record(mode === 'highSchool' ? 'highSchool' : 'juniorHigh', word.id, true);
      } else {
        wrongList.push(word);
        Store.record(mode === 'highSchool' ? 'highSchool' : 'juniorHigh', word.id, false);
      }
      // ◎ + カタカナ表示
      const reveal = body.querySelector('.reveal');
      reveal.hidden = false;
      let parts = [];
      if (word.important) parts.push(`<span class="imp-tag">★ 重要語</span>`);
      if (word.katakana && direction === 'enToJp') parts.push(`<span class="kana-tag">発音: ${escapeHtml(word.katakana)}</span>`);
      reveal.innerHTML = parts.join('');
      const nb = body.querySelector('#nextBtn');
      nb.hidden = false;
      nb.textContent = idx + 1 < qWords.length ? '次の問題へ' : '結果を見る';
      nb.onclick = () => { idx++; renderQ(); };
    }

    function showResult() {
      const acc = qWords.length > 0 ? correctCount / qWords.length : 0;
      const dash = 2 * Math.PI * 65;
      bar.style.width = '100%';
      prog.textContent = `完了 ${correctCount}/${qWords.length}`;
      const color = acc >= 0.8 ? '#34c759' : acc >= 0.5 ? '#ff9500' : '#ff3b30';
      const msg = acc >= 0.9 ? '🏆 パーフェクト！素晴らしい！' :
                  acc >= 0.7 ? '👏 よくできました！' :
                  acc >= 0.5 ? '📚 もう少し！復習を続けよう' :
                               '💪 まだまだこれから！諦めないで';
      let html = `
        <div class="result-wrap">
          <div class="score-circle">
            <svg viewBox="0 0 150 150">
              <circle class="bg" cx="75" cy="75" r="65" fill="none" stroke-width="14"></circle>
              <circle class="fg" cx="75" cy="75" r="65" fill="none" stroke="${color}" stroke-width="14"
                stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${dash * (1 - acc)}"></circle>
            </svg>
            <div class="label"><div class="n" style="color:${color}">${correctCount}/${qWords.length}</div><div class="k">正解</div></div>
          </div>
          <div class="result-msg">${msg}</div>
        </div>
      `;
      if (wrongList.length > 0) {
        html += `<div class="wrong-list"><h3>間違えた単語</h3>`;
        wrongList.forEach(w => {
          html += `
            <div class="wrong-row">
              <div class="left">
                <div class="en">${escapeHtml(w.english)} ${w.important ? '★' : ''}</div>
                <div class="ja">${escapeHtml(w.japanese)}</div>
                ${w.katakana ? `<div class="ja" style="opacity:0.7;">${escapeHtml(w.katakana)}</div>` : ''}
              </div>
              <div class="cat">${escapeHtml(w.category)}</div>
            </div>
          `;
        });
        html += `</div>`;
      }
      html += `
        ${wrongList.length > 0 ? `<button class="action-btn warn" id="retryWrong">間違えた単語を再挑戦</button>` : ''}
        <button class="action-btn primary" id="restart">もう一度チャレンジ</button>
        <button class="action-btn outline" id="goBack">戻る</button>
      `;
      body.innerHTML = html;
      const rw = body.querySelector('#retryWrong');
      if (rw) rw.onclick = () => {
        words = wrongList; startQuiz();
      };
      body.querySelector('#restart').onclick = startQuiz;
      body.querySelector('#goBack').onclick = () => App.back();
    }

    startQuiz();
    setMain(root);
  }

  // ──────────────── 書き取りテスト ────────────────
  function spelling({ mode, words, title }) {
    setTopbar({ title, back: true });
    setActiveTab('');
    let qWords = [];
    let idx = 0;
    let judged = false;
    let correctCount = 0;
    let wrongList = [];
    const TOTAL = Math.min(20, words.length);

    const root = el(`
      <div>
        <div class="fc-bar" style="margin:12px 16px;"><div class="fc-bar-fill"></div></div>
        <div class="fc-progress" id="sprog"></div>
        <div id="sbody"></div>
      </div>
    `);
    const bar = root.querySelector('.fc-bar-fill');
    const prog = root.querySelector('#sprog');
    const body = root.querySelector('#sbody');

    function start() {
      qWords = shuffle(words).slice(0, TOTAL);
      idx = 0; correctCount = 0; wrongList = []; judged = false;
      renderQ();
    }

    function renderQ() {
      if (idx >= qWords.length) { showResult(); return; }
      judged = false;
      const w = qWords[idx];
      bar.style.width = `${idx / qWords.length * 100}%`;
      prog.textContent = `${idx + 1} / ${qWords.length}問   ✓${correctCount}`;
      body.innerHTML = `
        <div class="quiz-q">
          <div class="ask">次の意味の英単語を書こう</div>
          <div class="term">${escapeHtml(w.japanese)}</div>
          ${w.katakana ? `<div class="ask" style="margin-top:6px;">（発音ヒント: ${escapeHtml(w.katakana)}）</div>` : ''}
        </div>
        <input class="spell-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ここに英単語を入力">
        <div id="sresult"></div>
        <button class="action-btn primary" id="submitBtn" disabled>採点する</button>
      `;
      const inp = body.querySelector('.spell-input');
      const sub = body.querySelector('#submitBtn');
      inp.oninput = () => {
        sub.disabled = !inp.value.trim();
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Enter' && inp.value.trim()) { judge(); }
      };
      sub.onclick = judge;
      // フォーカス
      setTimeout(() => inp.focus(), 100);

      function judge() {
        if (judged) return;
        judged = true;
        const ans = inp.value.trim().toLowerCase();
        const correct = w.english.toLowerCase();
        const ok = ans === correct;
        if (ok) {
          correctCount++;
          Store.record(mode, w.id, true);
        } else {
          wrongList.push(w);
          Store.record(mode, w.id, false);
        }
        inp.disabled = true;
        const res = body.querySelector('#sresult');
        res.innerHTML = `
          <div class="spell-result ${ok ? 'ok' : 'ng'}">
            ${ok ? '✓ 正解！' : '✗ 残念…'}
            ${!ok ? `<div class="ans">${escapeHtml(w.english)}</div><div>${escapeHtml(w.japanese)}</div>` : ''}
            ${w.important ? '<div style="color:#ff9500;font-size:11px;font-weight:700;margin-top:4px;">★ 重要語</div>' : ''}
          </div>
        `;
        sub.textContent = idx + 1 < qWords.length ? '次の問題へ' : '結果を見る';
        sub.disabled = false;
        sub.onclick = () => { idx++; renderQ(); };
      }
    }

    function showResult() {
      const acc = qWords.length > 0 ? correctCount / qWords.length : 0;
      const dash = 2 * Math.PI * 65;
      bar.style.width = '100%';
      prog.textContent = `完了 ${correctCount}/${qWords.length}`;
      const color = acc >= 0.8 ? '#34c759' : acc >= 0.5 ? '#ff9500' : '#ff3b30';
      const msg = acc >= 0.9 ? '🏆 パーフェクト！' :
                  acc >= 0.7 ? '👏 よくできました！' :
                  acc >= 0.5 ? '📚 もう少し！' :
                               '💪 まだまだこれから！';
      let html = `
        <div class="result-wrap">
          <div class="score-circle">
            <svg viewBox="0 0 150 150">
              <circle class="bg" cx="75" cy="75" r="65" fill="none" stroke-width="14"></circle>
              <circle class="fg" cx="75" cy="75" r="65" fill="none" stroke="${color}" stroke-width="14"
                stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${dash * (1 - acc)}"></circle>
            </svg>
            <div class="label"><div class="n" style="color:${color}">${correctCount}/${qWords.length}</div><div class="k">正解</div></div>
          </div>
          <div class="result-msg">${msg}</div>
        </div>
      `;
      if (wrongList.length > 0) {
        html += `<div class="wrong-list"><h3>間違えた単語</h3>`;
        wrongList.forEach(w => {
          html += `
            <div class="wrong-row">
              <div class="left">
                <div class="en">${escapeHtml(w.english)} ${w.important ? '★' : ''}</div>
                <div class="ja">${escapeHtml(w.japanese)}</div>
              </div>
              <div class="cat">${escapeHtml(w.category)}</div>
            </div>
          `;
        });
        html += `</div>`;
      }
      html += `
        ${wrongList.length > 0 ? `<button class="action-btn warn" id="retryWrong">間違えた単語を再挑戦</button>` : ''}
        <button class="action-btn primary" id="restart">もう一度チャレンジ</button>
        <button class="action-btn outline" id="goBack">戻る</button>
      `;
      body.innerHTML = html;
      const rw = body.querySelector('#retryWrong');
      if (rw) rw.onclick = () => { words = wrongList; start(); };
      body.querySelector('#restart').onclick = start;
      body.querySelector('#goBack').onclick = () => App.back();
    }

    start();
    setMain(root);
  }

  // ──────────────── 進捗ダッシュボード ────────────────
  function progress() {
    setActiveTab('progress');
    const mode = Store.getMode();
    setTopbar({
      title: '学習進捗',
      reset: () => {
        if (confirm(`${mode === 'highSchool' ? '高校受験' : '中学定期試験'}モードの学習記録を全て削除します。よろしいですか？`)) {
          Store.resetProgress(mode);
          progress();
        }
      }
    });

    const root = el(`<div></div>`);

    // モード切替
    const seg = el(`
      <div class="section" style="padding-bottom:0;">
        <div class="segmented">
          <button data-m="juniorHigh" class="${mode==='juniorHigh'?'active':''}">中学定期試験</button>
          <button data-m="highSchool" class="${mode==='highSchool'?'active':''}">高校受験</button>
        </div>
      </div>
    `);
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => { Store.setMode(b.dataset.m); progress(); };
    });
    root.appendChild(seg);

    const all = Store.allWords(mode);
    const studied = Store.studiedCount(mode);
    const acc = Store.overallAccuracy(mode);
    const studiedPct = all.length > 0 ? studied / all.length : 0;

    const dash = 2 * Math.PI * 36;
    const accColor = acc >= 0.8 ? '#34c759' : acc >= 0.5 ? '#ff9500' : '#ff3b30';

    root.appendChild(el(`
      <div class="prog-summary">
        <div class="prog-circ-row">
          <div class="prog-circ">
            <svg viewBox="0 0 80 80">
              <circle class="bg" cx="40" cy="40" r="36" fill="none" stroke-width="6"></circle>
              <circle cx="40" cy="40" r="36" fill="none" stroke="#007aff" stroke-width="6"
                stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${dash * (1 - studiedPct)}"
                style="transform:rotate(-90deg);transform-origin:center;"></circle>
            </svg>
            <div class="label" style="color:#007aff;">${studied}/${all.length}</div>
          </div>
          <div class="l">学習済み</div>
        </div>
        <div class="prog-circ-row">
          <div class="prog-circ">
            <svg viewBox="0 0 80 80">
              <circle class="bg" cx="40" cy="40" r="36" fill="none" stroke-width="6"></circle>
              <circle cx="40" cy="40" r="36" fill="none" stroke="${accColor}" stroke-width="6"
                stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${dash * (1 - acc)}"
                style="transform:rotate(-90deg);transform-origin:center;"></circle>
            </svg>
            <div class="label" style="color:${accColor};">${Math.round(acc * 100)}%</div>
          </div>
          <div class="l">正答率</div>
        </div>
      </div>
    `));

    root.appendChild(el(`
      <div class="prog-stats">
        <div class="prog-stat"><div class="v">${all.length}</div><div class="k">総単語</div></div>
        <div class="prog-stat"><div class="v" style="color:#34c759;">${studied}</div><div class="k">学習済</div></div>
        <div class="prog-stat"><div class="v" style="color:#ff9500;">${all.length - studied}</div><div class="k">未学習</div></div>
      </div>
    `));

    // カテゴリ別
    const sec = el(`<div class="section"><h2>カテゴリ別進捗</h2></div>`);
    Store.categories(mode).forEach(cat => {
      const w = Store.wordsForCategory(mode, cat);
      const wp = Store.withProgress(mode, w);
      const s = wp.filter(x => x.totalCount > 0).length;
      let cTotal = 0, cCorrect = 0;
      wp.forEach(x => { cTotal += x.totalCount; cCorrect += x.correctCount; });
      const ac = cTotal > 0 ? cCorrect / cTotal : 0;
      const pct = w.length > 0 ? s / w.length * 100 : 0;
      sec.appendChild(el(`
        <div class="cat-row">
          <div class="cr-head">
            <span>${escapeHtml(cat)}</span>
            <span style="color:#8e8e93;font-weight:400;">${s}/${w.length}</span>
          </div>
          <div class="cr-bar"><div class="fill" style="width:${pct}%;background:${pct === 100 ? '#34c759' : '#007aff'};"></div></div>
          <div class="cr-acc">正答率 ${Math.round(ac * 100)}%</div>
        </div>
      `));
    });
    root.appendChild(sec);

    // 苦手単語
    const weak = Store.weakWords(mode);
    if (weak.length > 0) {
      const ws = el(`<div class="section"><h2 style="color:#ff9500;">⚠️ 苦手単語 TOP ${Math.min(weak.length, 10)}</h2></div>`);
      weak.slice(0, 10).forEach(w => {
        const ac = Math.round(w.accuracy * 100);
        ws.appendChild(el(`
          <div class="wrong-row">
            <div class="left">
              <div class="en">${escapeHtml(w.english)}</div>
              <div class="ja">${escapeHtml(w.japanese)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:700;color:${ac >= 80 ? '#34c759' : ac >= 50 ? '#ff9500' : '#ff3b30'}">${ac}%</div>
              <div style="font-size:10px;color:#8e8e93;">${w.correctCount}/${w.totalCount}回</div>
            </div>
          </div>
        `));
      });
      root.appendChild(ws);
    }

    setMain(root);
  }

  // ──────────────── 単語一覧 ────────────────
  let _listFilter = null;
  let _listSearch = '';
  function list() {
    setActiveTab('list');
    const mode = Store.getMode();
    setTopbar({ title: '単語一覧' });

    const root = el(`<div></div>`);

    // モード切替
    const seg = el(`
      <div class="section" style="padding-bottom:0;">
        <div class="segmented">
          <button data-m="juniorHigh" class="${mode==='juniorHigh'?'active':''}">中学定期試験</button>
          <button data-m="highSchool" class="${mode==='highSchool'?'active':''}">高校受験</button>
        </div>
      </div>
    `);
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        Store.setMode(b.dataset.m);
        _listFilter = null;
        list();
      };
    });
    root.appendChild(seg);

    // 検索バー
    const sb = el(`
      <div class="search-bar">
        <input type="search" placeholder="英語・日本語で検索" value="${escapeHtml(_listSearch)}">
      </div>
    `);
    sb.querySelector('input').oninput = (e) => {
      _listSearch = e.target.value;
      renderList();
    };
    root.appendChild(sb);

    // カテゴリフィルタ
    const cf = el(`<div class="cat-filter"></div>`);
    const allChip = el(`<button class="cat-chip ${_listFilter === null ? 'selected' : ''}">すべて</button>`);
    allChip.onclick = () => { _listFilter = null; list(); };
    cf.appendChild(allChip);
    Store.categories(mode).forEach(c => {
      const chip = el(`<button class="cat-chip ${_listFilter === c ? 'selected' : ''}">${escapeHtml(c)}</button>`);
      chip.onclick = () => { _listFilter = (_listFilter === c ? null : c); list(); };
      cf.appendChild(chip);
    });
    root.appendChild(cf);

    const listBox = el(`<div id="listBox"></div>`);
    root.appendChild(listBox);

    function renderList() {
      let words = Store.allWords(mode);
      if (_listFilter) words = words.filter(w => w.category === _listFilter);
      if (_listSearch) {
        const s = _listSearch.toLowerCase();
        words = words.filter(w =>
          w.english.toLowerCase().includes(s) || w.japanese.includes(_listSearch)
        );
      }
      const wp = Store.withProgress(mode, words);
      // パフォーマンス: 上位300件まで
      const SHOW = 300;
      listBox.innerHTML = '';
      const titleEl = document.getElementById('topTitle');
      titleEl.textContent = `単語一覧 (${wp.length}語)`;
      if (wp.length === 0) {
        listBox.appendChild(el(`<div class="empty-msg"><div class="em">🔍</div><div>該当する単語がありません</div></div>`));
        return;
      }
      wp.slice(0, SHOW).forEach(w => {
        const accBadge = w.totalCount > 0
          ? `<div class="acc ${w.accuracy >= 0.7 ? 'ok' : 'ng'}">${Math.round(w.accuracy * 100)}%</div>`
          : '';
        listBox.appendChild(el(`
          <div class="word-row">
            <div class="left">
              <div class="en">${escapeHtml(w.english)} ${w.important ? '<span style="color:#ff9500;">★</span>' : ''}</div>
              <div class="ja">${escapeHtml(w.japanese)}</div>
              ${w.katakana ? `<div class="ka">${escapeHtml(w.katakana)}</div>` : ''}
            </div>
            <div class="right">
              <div class="tag">${escapeHtml(w.part || w.category)}</div>
              ${accBadge}
            </div>
          </div>
        `));
      });
      if (wp.length > SHOW) {
        listBox.appendChild(el(`<div class="empty-msg" style="padding:16px;">あと ${wp.length - SHOW} 語…検索で絞り込んでください</div>`));
      }
    }

    setMain(root);
    renderList();
  }

  // ──────────────── ローディング ────────────────
  function loading() {
    setMain(el(`
      <div class="loading">
        <div class="spinner"></div>
        <div>単語データを読み込み中…</div>
      </div>
    `));
  }

  return { home, unitDetail, flashCard, quiz, spelling, progress, list, loading };
})();
