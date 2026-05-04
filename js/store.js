'use strict';

/* ============================================================
 * データストア層
 *  - 中学定期試験 (juniorHigh): NEW HORIZON 2025 中1〜中3 単語
 *  - 高校受験 (highSchool): 既存 1100語
 *  - 進捗データは localStorage に分離保存
 * ============================================================ */

const Store = (() => {
  // localStorage キー
  const KEY_PROGRESS_JH = 'progress_juniorHigh_v1';
  const KEY_PROGRESS_HS = 'progress_highSchool_v1';
  const KEY_MODE = 'selected_mode_v1';

  // ──────────────── データロード ────────────────
  let _juniorHigh = null;  // 配列
  let _highSchool = null;
  let _loaded = false;

  async function load() {
    if (_loaded) return;
    const [jh, hs] = await Promise.all([
      fetch('data/junior-high.json').then(r => r.json()),
      fetch('data/high-school.json').then(r => r.json()),
    ]);

    // ID 付与（決定論的: english + grade + unit などから）
    _juniorHigh = jh.map((w, i) => ({
      id: `jh_${w.grade}_${w.unit}_${w.english}_${i}`,
      english: w.english,
      japanese: w.japanese,
      katakana: w.katakana || '',
      important: !!w.important,
      grade: w.grade,
      unit: w.unit,
      part: w.part,
      textbookPages: w.textbook_pages || '',
      category: `中${w.grade} ${w.unit}`,
      source: 'juniorHigh',
    }));
    _highSchool = hs.map((w, i) => ({
      id: `hs_${w.english}_${i}`,
      english: w.english,
      japanese: w.japanese,
      example: w.example || '',
      exampleJapanese: w.exampleJapanese || '',
      category: w.category,
      source: 'highSchool',
    }));
    _loaded = true;
  }

  // ──────────────── モード ────────────────
  function getMode() {
    return localStorage.getItem(KEY_MODE) || 'juniorHigh';
  }
  function setMode(m) {
    localStorage.setItem(KEY_MODE, m);
  }

  // ──────────────── 単語取得 ────────────────
  function allWords(mode) {
    return mode === 'highSchool' ? _highSchool : _juniorHigh;
  }

  function categories(mode) {
    const set = new Set(allWords(mode).map(w => w.category));
    const arr = [...set];
    if (mode === 'juniorHigh') {
      arr.sort((a, b) => sortJhCategory(a) - sortJhCategory(b));
    } else {
      arr.sort();
    }
    return arr;
  }

  function sortJhCategory(c) {
    // "中1 Unit 0" → 1.000、"中2 LR1" → 2.101
    const m = c.match(/中(\d)\s*(.+)/);
    if (!m) return 9999;
    const grade = parseInt(m[1], 10);
    const unit = m[2];
    return grade * 1000 + sortUnitKey(unit);
  }

  function sortUnitKey(unit) {
    if (unit.startsWith('LR')) {
      return 100 + (parseInt(unit.slice(2), 10) || 0);
    }
    const raw = unit.replace('Unit ', '');
    if (raw.includes('・')) {
      const first = raw.split('・')[0];
      return (parseFloat(first) || 0) + 0.5;
    }
    return parseFloat(raw) || 999;
  }

  // 中学モード専用
  function jhUnits(grade) {
    const set = new Set(_juniorHigh.filter(w => w.grade === grade).map(w => w.unit));
    return [...set].sort((a, b) => sortUnitKey(a) - sortUnitKey(b));
  }

  function jhParts(grade, unit) {
    const set = new Set(
      _juniorHigh.filter(w => w.grade === grade && w.unit === unit).map(w => w.part)
    );
    return [...set].sort((a, b) => sortPart(a) - sortPart(b));
  }

  function sortPart(p) {
    const order = [
      ['Part', 0], ['Sounds', 1], ['Read and Think', 2],
      ['Real Life English', 3], ['Daily Scene', 4], ['Active', 5],
      ["Let's Read", 6], ['Stage Activity', 7], ['Project', 8],
      ['Presentation', 9], ['Goal', 10],
    ];
    for (const [pre, rank] of order) {
      if (p.startsWith(pre)) {
        const num = (p.match(/(\d+)/) || [, '0'])[1];
        return rank * 100 + parseInt(num, 10);
      }
    }
    return 9999;
  }

  function jhWords(grade, unit, parts) {
    let r = _juniorHigh.filter(w => w.grade === grade && w.unit === unit);
    if (parts && parts.size > 0) {
      r = r.filter(w => parts.has(w.part));
    }
    return r;
  }

  function wordsForCategory(mode, cat) {
    return allWords(mode).filter(w => w.category === cat);
  }

  // ──────────────── 進捗 ────────────────
  function getProgress(mode) {
    const key = mode === 'highSchool' ? KEY_PROGRESS_HS : KEY_PROGRESS_JH;
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch { return {}; }
  }
  function saveProgress(mode, prog) {
    const key = mode === 'highSchool' ? KEY_PROGRESS_HS : KEY_PROGRESS_JH;
    localStorage.setItem(key, JSON.stringify(prog));
  }

  function record(mode, wordId, correct) {
    const prog = getProgress(mode);
    const p = prog[wordId] || { c: 0, w: 0 };
    if (correct) p.c++;
    else p.w++;
    p.t = Date.now();
    prog[wordId] = p;
    saveProgress(mode, prog);
  }

  function resetProgress(mode) {
    const key = mode === 'highSchool' ? KEY_PROGRESS_HS : KEY_PROGRESS_JH;
    localStorage.removeItem(key);
  }

  // 進捗付き単語を返す（学習回数・正答率を結合）
  function withProgress(mode, words) {
    const prog = getProgress(mode);
    return words.map(w => {
      const p = prog[w.id] || { c: 0, w: 0 };
      const total = p.c + p.w;
      return {
        ...w,
        correctCount: p.c,
        incorrectCount: p.w,
        totalCount: total,
        accuracy: total > 0 ? p.c / total : 0,
      };
    });
  }

  function studiedCount(mode) {
    const prog = getProgress(mode);
    return Object.values(prog).filter(p => (p.c + p.w) > 0).length;
  }

  function overallAccuracy(mode) {
    const prog = getProgress(mode);
    let c = 0, t = 0;
    Object.values(prog).forEach(p => { c += p.c; t += p.c + p.w; });
    return t > 0 ? c / t : 0;
  }

  function weakWords(mode, minAttempts = 3, threshold = 0.6) {
    const wp = withProgress(mode, allWords(mode));
    return wp
      .filter(w => w.totalCount >= minAttempts && w.accuracy < threshold)
      .sort((a, b) => a.accuracy - b.accuracy);
  }

  // ──────────────── 試験範囲メモ ────────────────
  function saveLastRange(grade, unit, partsArr) {
    localStorage.setItem('last_range_v1', JSON.stringify({ grade, unit, parts: partsArr }));
  }
  function getLastRange() {
    try { return JSON.parse(localStorage.getItem('last_range_v1') || 'null'); }
    catch { return null; }
  }

  return {
    load,
    getMode, setMode,
    allWords, categories,
    jhUnits, jhParts, jhWords,
    wordsForCategory,
    record, resetProgress, withProgress,
    studiedCount, overallAccuracy, weakWords,
    saveLastRange, getLastRange,
  };
})();
