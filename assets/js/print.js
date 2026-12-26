/* =========================================================
   인쇄용 페이지 (print.html) — 과학실 게시용
   - 과학소설 / 과학시 / 기타(일기·에세이·보고서·가사) 세 묶음으로 나눠요.
   - 묶음마다 표지 한 장, 작품마다 새 쪽에서 시작해요.
   - 쪽마다 분야 색 점무늬 테두리가 둘러지도록 글을 A4 쪽 크기에 맞춰 나눠 담아요.
   한 작품만 인쇄하려면 주소 끝에 ?id=w-2026-057 처럼 붙이세요.
   ========================================================= */
(function () {
  'use strict';

  // 분야 묶음과 작품 번호. 새 글 작품을 인쇄에 넣으려면 알맞은 ids 에 작품 번호를 더하세요.
  var CATS = [
    { id: 'novel', name: '과학소설', en: 'SCIENCE NOVEL', color: '#2F7FD8', icon: 'story',
      ids: ['w-2026-012', 'w-2026-057', 'w-2026-059', 'w-2026-063', 'w-2026-068', 'w-2026-069'] },
    { id: 'poem', name: '과학시', en: 'SCIENCE POEM', color: '#E8618C', icon: 'story', poem: true,
      ids: ['w-2026-007', 'w-2026-017', 'w-2026-022', 'w-2026-043', 'w-2026-053', 'w-2026-066'] },
    { id: 'etc', name: '기타', poemIds: ['w-2026-072'], en: 'DIARY · ESSAY · REPORT · LYRICS', color: '#2BA86A', icon: 'free',
      sub: '일기 · 에세이 · 보고서 · 가사',
      ids: ['w-2026-058', 'w-2026-061', 'w-2026-062', 'w-2026-031', 'w-2026-072'] }
  ];

  var onlyId = new URLSearchParams(location.search).get('id');
  var box = document.getElementById('works');

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function siteUrl() { return new URL('./', location.href).href; }
  function names(w) { return (w.creators || []).join(', ') + (w.team ? ' (팀)' : ''); }
  function qrSvg(url) {
    var qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
  }

  /* ---------- 쪽 만들기 ---------- */
  function newSheet(cat) {
    var sheet = el('section', 'sheet');
    sheet.style.setProperty('--c', cat.color);
    var tab = el('div', 'sheet__tab');
    var ic = el('img');
    ic.src = 'assets/img/fields/' + cat.icon + '.svg';
    ic.alt = '';
    tab.appendChild(ic);
    tab.appendChild(document.createTextNode(cat.name));
    sheet.appendChild(tab);
    var card = el('div', 'sheet__card');
    sheet.appendChild(card);
    box.appendChild(sheet);
    return { sheet: sheet, card: card };
  }

  function coverPage(cat, works) {
    var s = newSheet(cat);
    s.sheet.classList.add('sheet--cover');
    var c = s.card;
    c.appendChild(el('p', 'cover__event', '2026 부광고등학교 과학탐구 학술제'));
    c.appendChild(el('p', 'cover__en', cat.en));
    c.appendChild(el('h1', 'cover__title', cat.name));
    if (cat.sub) c.appendChild(el('p', 'cover__sub', cat.sub));
    c.appendChild(el('p', 'cover__count', works.length + '편'));
    var ol = el('ol', 'cover__list');
    works.forEach(function (w) {
      var li = el('li');
      li.appendChild(el('span', 'cover__wt', w.title));
      li.appendChild(el('span', 'cover__wn', names(w)));
      ol.appendChild(li);
    });
    c.appendChild(ol);
  }

  function workHead(card, w, cat) {
    var head = el('header', 'wk__head');
    var t = el('div', 'wk__ht');
    t.appendChild(el('p', 'wk__event', '2026 부광고등학교 과학탐구 학술제' + (w.format ? ' · ' + w.format : '')));
    t.appendChild(el('h1', 'wk__title', w.title));
    t.appendChild(el('p', 'wk__names', names(w)));
    head.appendChild(t);
    var q = el('div', 'wk__qr');
    q.innerHTML = qrSvg(siteUrl() + '#' + w.id);
    q.appendChild(el('span', null, '온라인 전시관'));
    head.appendChild(q);
    card.appendChild(head);

    var info = el('dl', 'wk__info');
    [['담은 과학 개념', w.concept], ['표현 의도', w.intent], ['생성형 AI·출처', w.aiAndSources]].forEach(function (r) {
      if (!r[1]) return;
      info.appendChild(el('dt', null, r[0]));
      info.appendChild(el('dd', null, r[1]));
    });
    card.appendChild(info);
  }

  function contHead(card, w) {
    card.appendChild(el('p', 'wk__cont', w.title + ' (이어서)'));
  }

  /* ---------- 작품 내용을 조각으로 ---------- */
  function pieces(w) {
    var list = [];
    function addText(text) {
      String(text).split(/\n\s*\n/).forEach(function (para) {
        if (para.trim()) list.push({ type: 'text', text: para.replace(/^\n+|\n+$/g, '') });
      });
    }
    var m = w.media || {};
    if (w.print && w.print.length) {
      w.print.forEach(function (b) {
        if (b.type === 'text') addText(b.text);
        else list.push(b);
      });
    } else if (m.type === 'text' && m.text) {
      addText(m.text);
    } else if (m.type === 'image') {
      (m.urls || (m.url ? [m.url] : [])).forEach(function (u, i) {
        list.push({ type: 'image', src: u, alt: w.title + ' ' + (i + 1) + '쪽', size: 'full' });
      });
    }
    return list;
  }

  function makeNode(p, w) {
    if (p.type === 'text') return el('div', 'wk__p', p.text);
    if (p.type === 'subtitle') return el('p', 'wk__sub', p.text);
    if (p.type === 'heading') return el('h2', 'wk__h2', p.text);
    if (p.type === 'image') {
      var img = el('img', 'wk__img wk__img--' + (p.size || 'wide'));
      img.src = p.src;
      img.alt = p.alt || '';
      return img;
    }
    return el('div');
  }

  function overflows(body) { return body.scrollHeight > body.clientHeight + 1; }

  // 너무 긴 문단은 줄(시) 또는 문장(산문) 단위로 반으로 나눠요
  function splitText(text) {
    var parts = text.indexOf('\n') !== -1 ? text.split('\n') : text.split(/(?<=[.!?”"’])\s+/);
    if (parts.length < 2) return null;
    var half = Math.ceil(parts.length / 2);
    var sep = text.indexOf('\n') !== -1 ? '\n' : ' ';
    return [parts.slice(0, half).join(sep), parts.slice(half).join(sep)];
  }

  // 문단을 줄(시) 또는 문장 단위로 잘라 지금 쪽에 들어가는 만큼만 남겨요. 남은 글을 돌려줘요.
  function units(text) {
    if (text.indexOf('\n') !== -1) return { u: text.split('\n'), sep: '\n' };
    return { u: text.split(/(?<=[.!?”"’])\s+/), sep: ' ' };
  }
  function fillRest(body, node, text) {
    var x = units(text);
    var lo = 0, hi = x.u.length - 1;      // 넣을 수 있는 단위 수 찾기 (1 ~ 전체-1)
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      node.textContent = x.u.slice(0, mid).join(x.sep);
      if (overflows(body)) hi = mid - 1; else lo = mid;
    }
    if (lo < 1) { node.textContent = text; return null; }
    node.textContent = x.u.slice(0, lo).join(x.sep);
    return x.u.slice(lo).join(x.sep);
  }

  function layoutWork(w, cat, level) {
    var made = [];
    var queue = pieces(w);
    function open(first) {
      var s = newSheet(cat);
      s.sheet.classList.add('lv' + level);
      if (cat.poem || (cat.poemIds && cat.poemIds.indexOf(w.id) !== -1)) s.sheet.classList.add('sheet--poem');
      if (first) workHead(s.card, w, cat); else contHead(s.card, w);
      var body = el('div', 'wk__body');
      s.card.appendChild(body);
      s.card.appendChild(el('p', 'wk__foot', '작품의 저작권은 제작한 학생에게 있습니다. 무단 복제·배포를 금합니다.'));
      made.push(s.sheet);
      return body;
    }
    var body = open(true);
    while (queue.length) {
      var p = queue.shift();
      var node = makeNode(p, w);
      body.appendChild(node);
      if (p.type === 'image') {
        var avail = body.clientHeight - (node.offsetTop - body.offsetTop) - 8;
        if (avail < body.clientHeight * 0.35 && body.children.length > 1) {
          body.removeChild(node);
          body = open(false);
          body.appendChild(node);
          avail = body.clientHeight - 8;
        }
        node.style.maxHeight = avail + 'px';
        continue;
      }
      if (!overflows(body)) continue;
      if (body.children.length > 1 && p.type === 'text') {
        // 남은 자리에 들어가는 만큼만 넣고, 나머지는 다음 쪽으로
        var rest = fillRest(body, node, p.text);
        if (rest !== null) {
          body = open(false);
          if (rest) queue.unshift({ type: 'text', text: rest });
          continue;
        }
      }
      body.removeChild(node);
      if (body.children.length) {          // 새 쪽에서 다시
        body = open(false);
        queue.unshift(p);
        continue;
      }
      var halves = p.type === 'text' ? splitText(p.text) : null;
      if (halves) { queue.unshift({ type: 'text', text: halves[1] }); queue.unshift({ type: 'text', text: halves[0] }); }
      else body.appendChild(node);         // 더 나눌 수 없으면 그냥 둬요
    }
    // 마지막 쪽이 얼마나 찼는지
    var lastFill = body.scrollHeight ? Math.min(1, contentHeight(body) / body.clientHeight) : 1;
    return { sheets: made, lastFill: lastFill };
  }
  function contentHeight(body) {
    var last = body.lastElementChild;
    if (!last) return 0;
    return last.offsetTop + last.offsetHeight - body.offsetTop;
  }

  function renderWork(w, cat) {
    // 여러 쪽이 되면 글자를 한 단계씩 줄여 보고, 쪽 수가 줄어드는 크기를 골라요
    var best = layoutWork(w, cat, 0);
    for (var lv = 1; lv <= 2 && best.sheets.length > 1; lv++) {
      var tryIt = layoutWork(w, cat, lv);
      if (tryIt.sheets.length < best.sheets.length) {
        best.sheets.forEach(function (s) { s.remove(); });
        best = tryIt;
      } else {
        tryIt.sheets.forEach(function (s) { s.remove(); });
      }
    }
  }

  function waitImages(urls) {
    return Promise.all(urls.map(function (u) {
      return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = ok; i.src = u; });
    }));
  }

  fetch('data/works.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var byId = {};
      (data.works || []).forEach(function (w) { if (w.published !== false) byId[w.id] = w; });
      var groups = CATS.map(function (cat) {
        var ws = cat.ids.map(function (id) { return byId[id]; }).filter(Boolean);
        if (onlyId) ws = ws.filter(function (w) { return w.id === onlyId; });
        return { cat: cat, works: ws };
      }).filter(function (g) { return g.works.length; });

      var urls = [];
      groups.forEach(function (g) { g.works.forEach(function (w) {
        pieces(w).forEach(function (p) { if (p.type === 'image') urls.push(p.src); });
      }); });
      var total = groups.reduce(function (n, g) { return n + g.works.length; }, 0);
      document.getElementById('count').textContent = '모두 ' + total + '작품';

      return Promise.all([waitImages(urls), document.fonts ? document.fonts.ready : null]).then(function () {
        box.textContent = '';
        groups.forEach(function (g) {
          if (!onlyId) coverPage(g.cat, g.works);
          g.works.forEach(function (w) { renderWork(w, g.cat); });
        });
        document.body.setAttribute('data-ready', '1');
      });
    })
    .catch(function () {
      box.innerHTML = '<p class="loading">작품 목록을 불러오지 못했어요. 새로고침해 주세요.</p>';
    });
})();
