/* =========================================================
   인쇄용 페이지 (print.html)
   - 과학소설·시·에세이(story) 분야 전체
   - 자유 분야 중 형식에 '보고서'가 들어간 작품
   한 작품만 인쇄하려면 주소 끝에 ?id=w-2026-057 처럼 붙이세요.
   ========================================================= */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var onlyId = params.get('id');

  // 마지막 쪽에 몇 줄만 넘어가는 글은 글자를 조금 줄여서 쪽 수를 맞춰요 (작품 번호를 여기에 적어요)
  var TIGHT = ['w-2026-068', 'w-2026-012'];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function pick(w) {
    if (w.published === false) return false;
    if (onlyId) return w.id === onlyId;
    return w.field === 'story' || (w.field === 'free' && /보고서/.test(w.format || ''));
  }
  function siteUrl() {
    return new URL('./', location.href).href;
  }

  function render(data) {
    var fields = {};
    (data.fields || []).forEach(function (f) { fields[f.id] = f; });
    var site = data.site || {};
    var works = (data.works || []).filter(pick);
    var box = document.getElementById('works');
    box.textContent = '';
    document.getElementById('count').textContent = '모두 ' + works.length + '작품';

    works.forEach(function (w) {
      var art = el('article', 'work');

      var head = el('header', 'work__head');
      var ht = el('div', 'work__headtext');
      ht.appendChild(el('p', 'work__event', (site.year || 2026) + ' 부광고등학교 과학탐구 학술제'));
      var f = fields[w.field];
      ht.appendChild(el('p', 'work__field', (f ? f.name : '') + (w.format ? ' · ' + w.format : '')));
      ht.appendChild(el('h1', 'work__title', w.title));
      ht.appendChild(el('p', 'work__names', (w.creators || []).join(', ') + (w.team ? ' (팀)' : '')));
      head.appendChild(ht);

      var qrBox = el('div', 'work__qr');
      var qr = qrcode(0, 'M');
      qr.addData(siteUrl() + '#' + w.id);
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
      qrBox.appendChild(el('span', null, '온라인 전시관'));
      head.appendChild(qrBox);
      art.appendChild(head);

      var info = el('section', 'work__info');
      var dl = el('dl');
      [['담은 과학 개념', w.concept], ['표현 의도', w.intent], ['생성형 AI·출처', w.aiAndSources]].forEach(function (row) {
        if (!row[1]) return;
        dl.appendChild(el('dt', null, row[0]));
        dl.appendChild(el('dd', null, row[1]));
      });
      info.appendChild(dl);
      art.appendChild(info);

      var m = w.media || {};
      if (w.print && w.print.length) {
        // 인쇄용으로 따로 정리한 글·그림 (works.json 의 "print")
        w.print.forEach(function (b) {
          if (b.type === 'text') art.appendChild(el('div', 'work__body' + (TIGHT.indexOf(w.id) !== -1 ? ' work__body--tight' : ''), b.text));
          else if (b.type === 'subtitle') art.appendChild(el('p', 'work__sub', b.text));
          else if (b.type === 'heading') art.appendChild(el('h2', 'work__h2', b.text));
          else if (b.type === 'image') {
            var fig = el('img', 'work__fig work__fig--' + (b.size || 'wide'));
            fig.src = b.src;
            fig.alt = b.alt || '';
            art.appendChild(fig);
          }
        });
      } else if (m.type === 'text' && m.text) {
        var body = el('div', 'work__body', m.text);
        if (m.text.length < 600) body.classList.add('work__body--short');
        if (TIGHT.indexOf(w.id) !== -1) body.classList.add('work__body--tight');
        art.appendChild(body);
      } else if (m.type === 'image') {
        // 그림 작품: 첫 장은 설명 아래에 줄여서 넣고, 둘째 장부터는 한 장씩 새 쪽에 크게 넣어요
        (m.urls || (m.url ? [m.url] : [])).forEach(function (u, i) {
          var img = el('img', 'work__img' + (i === 0 ? ' work__img--first' : ' work__img--page'));
          img.src = u;
          img.alt = w.title + ' ' + (i + 1) + '쪽';
          art.appendChild(img);
        });
      } else {
        art.appendChild(el('p', 'work__body', '작품 내용은 온라인 전시관에서 볼 수 있어요.'));
      }

      art.appendChild(el('p', 'work__foot', '작품의 저작권은 제작한 학생에게 있습니다. 무단 복제·배포를 금합니다.'));
      box.appendChild(art);
    });
  }

  fetch('data/works.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function () {
      document.getElementById('works').innerHTML = '<p class="loading">작품 목록을 불러오지 못했어요. 새로고침해 주세요.</p>';
    });
})();
