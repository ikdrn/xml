/**
 * app.js — XML ビューア & エディタ
 *
 * 主な機能:
 *  - XMLパース (DOMParser)
 *  - ツリービュー生成
 *  - 書籍カード一覧表示
 *  - フィルタ / 検索
 *  - 書籍追加 / XMLエクスポート
 *  - XML整形
 *  - XPath風検索 (getElementsByTagName)
 */

const App = (() => {

  // -----------------------------------------------------------------
  // 状態
  // -----------------------------------------------------------------
  let currentDoc = null;   // パース済み XMLDocument
  let allBooks   = [];     // 書籍オブジェクト配列

  // -----------------------------------------------------------------
  // サンプル XML の読み込み (fetch)
  // -----------------------------------------------------------------
  async function loadSample() {
    try {
      const res  = await fetch('books.xml');
      const text = await res.text();
      document.getElementById('xml-input').value = text;
      parseAndRender();
    } catch (e) {
      showMessage('books.xml の読み込みに失敗しました: ' + e.message, 'error');
    }
  }

  // -----------------------------------------------------------------
  // XMLパース & 全体レンダリング
  // -----------------------------------------------------------------
  function parseAndRender() {
    const raw = document.getElementById('xml-input').value.trim();
    if (!raw) {
      showMessage('XMLを入力してください。', 'error');
      return;
    }

    const parser = new DOMParser();
    const doc    = parser.parseFromString(raw, 'application/xml');

    // パースエラーチェック
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      showMessage('XMLの構文エラー: ' + parseError.textContent.split('\n')[0], 'error');
      return;
    }

    currentDoc = doc;
    allBooks   = extractBooks(doc);

    renderTree(doc.documentElement);
    renderBooks(allBooks);
    renderStats(allBooks);
    showMessage('XMLを正常にパースしました。(' + allBooks.length + '冊)', 'success');
  }

  // -----------------------------------------------------------------
  // XML → 書籍オブジェクト抽出
  // -----------------------------------------------------------------
  function extractBooks(doc) {
    return Array.from(doc.getElementsByTagName('book')).map(node => ({
      id:          node.getAttribute('id')       || '',
      category:    node.getAttribute('category') || '',
      title:       getText(node, 'title'),
      author:      getText(node, 'author'),
      year:        getText(node, 'year'),
      price:       Number(getText(node, 'price')) || 0,
      description: getText(node, 'description'),
    }));
  }

  function getText(parent, tagName) {
    const el = parent.getElementsByTagName(tagName)[0];
    return el ? el.textContent.trim() : '';
  }

  // -----------------------------------------------------------------
  // 書籍カード レンダリング
  // -----------------------------------------------------------------
  function renderBooks(books) {
    const container = document.getElementById('book-list');
    if (!books.length) {
      container.innerHTML = '<p style="color:#999;">該当する書籍がありません。</p>';
      return;
    }

    const categoryLabel = { fiction: '小説', technical: '技術書', science: '科学' };

    container.innerHTML = books.map(book => `
      <div class="book-card">
        <span class="badge badge-${book.category}">${categoryLabel[book.category] || book.category}</span>
        <div class="book-title">${escHtml(book.title)}</div>
        <div class="book-meta">
          <span>著者: ${escHtml(book.author)}</span>
          <span>${escHtml(book.year)}年</span>
          <span>¥${book.price.toLocaleString()}</span>
        </div>
        <div class="book-desc">${escHtml(book.description)}</div>
      </div>
    `).join('');
  }

  // -----------------------------------------------------------------
  // 統計 レンダリング
  // -----------------------------------------------------------------
  function renderStats(books) {
    const total = books.length;
    const avg   = total ? Math.round(books.reduce((s, b) => s + b.price, 0) / total) : 0;
    const max   = total ? Math.max(...books.map(b => b.price)) : 0;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-avg').textContent   = avg.toLocaleString();
    document.getElementById('stat-max').textContent   = max.toLocaleString();
  }

  // -----------------------------------------------------------------
  // ツリービュー レンダリング
  // -----------------------------------------------------------------
  function renderTree(element, depth = 0) {
    const container = document.getElementById('xml-tree');
    if (depth === 0) container.innerHTML = '';
    container.innerHTML += buildTreeHtml(element, depth);
  }

  function buildTreeHtml(node, depth) {
    const indent = '  '.repeat(depth);

    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.trim();
      return text ? `${indent}<span class="tree-text">${escHtml(text)}</span>\n` : '';
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    // 属性
    const attrs = Array.from(node.attributes)
      .map(a => ` <span class="tree-attr">${escHtml(a.name)}</span>="<span class="tree-val">${escHtml(a.value)}</span>"`)
      .join('');

    const tagOpen  = `${indent}&lt;<span class="tree-tag">${escHtml(node.tagName)}</span>${attrs}&gt;\n`;
    const tagClose = `${indent}&lt;/<span class="tree-tag">${escHtml(node.tagName)}</span>&gt;\n`;

    const children = Array.from(node.childNodes)
      .map(child => buildTreeHtml(child, depth + 1))
      .join('');

    return `<div class="tree-node">${tagOpen}${children}${tagClose}</div>`;
  }

  // -----------------------------------------------------------------
  // フィルタ
  // -----------------------------------------------------------------
  function filterBooks() {
    const text     = document.getElementById('filter-text').value.toLowerCase();
    const category = document.getElementById('filter-category').value;

    const filtered = allBooks.filter(book => {
      const matchText     = !text || book.title.toLowerCase().includes(text) || book.author.toLowerCase().includes(text);
      const matchCategory = !category || book.category === category;
      return matchText && matchCategory;
    });

    renderBooks(filtered);
  }

  // -----------------------------------------------------------------
  // XPath 風検索 (getElementsByTagName)
  // -----------------------------------------------------------------
  function xpathSearch() {
    const tagName = document.getElementById('xpath-input').value.trim();
    const result  = document.getElementById('xpath-result');

    if (!currentDoc) {
      result.textContent = 'まずXMLをパースしてください。';
      return;
    }
    if (!tagName) {
      result.textContent = 'タグ名を入力してください。';
      return;
    }

    const nodes = currentDoc.getElementsByTagName(tagName);
    if (!nodes.length) {
      result.textContent = `<${tagName}> 要素は見つかりませんでした。`;
      return;
    }

    const lines = Array.from(nodes).map((n, i) =>
      `[${i + 1}] <${tagName}>${escHtml(n.textContent.trim())}</${tagName}>`
    );
    result.innerHTML = lines.join('<br/>');
  }

  // -----------------------------------------------------------------
  // 書籍追加 (XMLDocument に要素を追加して再描画)
  // -----------------------------------------------------------------
  function addBook() {
    if (!currentDoc) {
      showMessage('まずXMLをパースしてください。', 'error');
      return;
    }

    // 簡易プロンプトで入力取得
    const title  = prompt('タイトル:');
    if (!title) return;
    const author   = prompt('著者:')   || '不明';
    const year     = prompt('出版年:') || new Date().getFullYear();
    const price    = prompt('価格 (円):') || '0';
    const category = prompt('カテゴリ (fiction / technical / science):') || 'fiction';
    const desc     = prompt('説明:') || '';

    // 新しい <book> 要素を生成
    const root    = currentDoc.documentElement;
    const newBook = currentDoc.createElement('book');
    newBook.setAttribute('id', allBooks.length + 1);
    newBook.setAttribute('category', category);

    const fields = { title, author, year, price, description: desc };
    Object.entries(fields).forEach(([tag, val]) => {
      const el = currentDoc.createElement(tag);
      el.textContent = val;
      newBook.appendChild(el);
    });

    root.appendChild(newBook);

    // textarea を更新
    document.getElementById('xml-input').value = serializeXml(currentDoc);
    allBooks = extractBooks(currentDoc);
    renderBooks(allBooks);
    renderStats(allBooks);
    renderTree(currentDoc.documentElement);
    showMessage(`「${title}」を追加しました。`, 'success');
  }

  // -----------------------------------------------------------------
  // XMLエクスポート (ダウンロード)
  // -----------------------------------------------------------------
  function exportXml() {
    if (!currentDoc) {
      showMessage('まずXMLをパースしてください。', 'error');
      return;
    }
    const xml  = formatXmlString(serializeXml(currentDoc));
    const blob = new Blob([xml], { type: 'application/xml' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'books_export.xml';
    a.click();
    URL.revokeObjectURL(url);
    showMessage('XMLをエクスポートしました。', 'success');
  }

  // -----------------------------------------------------------------
  // XML整形
  // -----------------------------------------------------------------
  function formatXml() {
    const raw = document.getElementById('xml-input').value.trim();
    if (!raw) return;

    const parser = new DOMParser();
    const doc    = parser.parseFromString(raw, 'application/xml');
    if (doc.querySelector('parsererror')) {
      showMessage('整形できません: XML構文エラーがあります。', 'error');
      return;
    }
    document.getElementById('xml-input').value = formatXmlString(serializeXml(doc));
    showMessage('XMLを整形しました。', 'success');
  }

  /**
   * インデント付きXML文字列を生成
   */
  function formatXmlString(xml) {
    let indent = 0;
    return xml
      .replace(/>\s*</g, '><')
      .replace(/(<[^/][^>]*[^/]>|<[^/][^>]*[^>]>)/g, (match) => {
        if (match.startsWith('</')) { indent--; }
        const result = '  '.repeat(Math.max(0, indent)) + match;
        if (!match.startsWith('</') && !match.endsWith('/>')) { indent++; }
        return result;
      })
      .split('<').join('\n<')
      .split('\n').filter(l => l.trim()).join('\n');
  }

  // -----------------------------------------------------------------
  // クリア
  // -----------------------------------------------------------------
  function clearAll() {
    document.getElementById('xml-input').value    = '';
    document.getElementById('xml-tree').innerHTML = 'XMLをパースするとここにツリーが表示されます。';
    document.getElementById('book-list').innerHTML = '書籍がありません。';
    document.getElementById('xpath-result').textContent = 'タグ名を入力して検索してください。';
    ['stat-total', 'stat-avg', 'stat-max'].forEach(id => document.getElementById(id).textContent = '0');
    currentDoc = null;
    allBooks   = [];
    hideMessage();
  }

  // -----------------------------------------------------------------
  // ユーティリティ
  // -----------------------------------------------------------------
  function serializeXml(doc) {
    return new XMLSerializer().serializeToString(doc);
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showMessage(msg, type) {
    const el = document.getElementById('message');
    el.textContent  = msg;
    el.className    = type === 'error' ? 'msg-error' : 'msg-success';
  }

  function hideMessage() {
    const el = document.getElementById('message');
    el.className = '';
    el.textContent = '';
    el.style.display = 'none';
  }

  // -----------------------------------------------------------------
  // 公開API
  // -----------------------------------------------------------------
  return {
    loadSample,
    parseAndRender,
    formatXml,
    filterBooks,
    xpathSearch,
    addBook,
    exportXml,
    clearAll,
  };

})();
