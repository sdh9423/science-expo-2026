/* =========================================================
   부광고 과학탐구 학술제 온라인 전시관
   작품 정보는 data/works.json 에서 읽어 옵니다.
   이 파일은 고치지 않아도 돼요.
   ========================================================= */
(function () {
  'use strict';

  var DATA_URL = 'data/works.json';
  var ICON_DIR = 'assets/img/fields/';

  var $ = function (id) { return document.getElementById(id); };
  var state = { site: {}, fields: [], works: [], byId: {}, filter: 'all', openedFromPage: false, current: null };

  /* ---------- 작은 도구들 ---------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'text') node.textContent = value;
        else if (key === 'className') node.className = value;
        else node.setAttribute(key, value === true ? '' : value);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  function svgIcon(path, size, fill) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', path); p.setAttribute('fill', fill || 'currentColor');
    svg.appendChild(p);
    return svg;
  }

  function toast(message) {
    var t = $('toast');
    t.textContent = message;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 4000);
  }

  function formatDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
    return m ? m[1] + '. ' + Number(m[2]) + '. ' + Number(m[3]) + '.' : '';
  }

  function todayString() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function isVisible(work) {
    if (!work || work.published === false) return false;
    if (work.expiresAt && todayString() > work.expiresAt) return false;
    return true;
  }

  /* 유튜브 주소에서 영상 ID 뽑기: youtu.be / watch?v= / shorts / embed / live 모두 지원 */
  function youtubeId(url) {
    if (!url) return '';
    var m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/.exec(url);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{11}$/.test(url.trim()) ? url.trim() : '';
  }

  /* 구글 드라이브 공유 주소에서 파일 ID 뽑기 */
  function driveId(url) {
    if (!url) return '';
    var m = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(url) || /[?&]id=([A-Za-z0-9_-]+)/.exec(url);
    return m ? m[1] : '';
  }

  function scratchId(url) {
    var m = /scratch\.mit\.edu\/projects\/(\d+)/.exec(url || '');
    return m ? m[1] : '';
  }

  function isYoutube(url) { return !!youtubeId(url) && /youtu/.test(url || ''); }

  function thumbnailOf(work) {
    if (work.thumbnail) return work.thumbnail;
    var media = work.media || {};
    if ((media.type === 'youtube' || media.type === 'audio') && isYoutube(media.url)) {
      return 'https://i.ytimg.com/vi/' + youtubeId(media.url) + '/hqdefault.jpg';
    }
    if (media.type === 'image') return (media.urls && media.urls[0]) || media.url || '';
    return '';
  }

  function creatorsText(work, short) {
    var names = (work.creators || []).filter(Boolean);
    if (!names.length) return '';
    if (short && names.length > 2) return names[0] + ' 외 ' + (names.length - 1) + '명';
    return names.join(', ');
  }

  function fieldOf(id) {
    for (var i = 0; i < state.fields.length; i++) if (state.fields[i].id === id) return state.fields[i];
    return { id: id, name: id, label: '', desc: '' };
  }

  function iconSrc(fieldId) { return ICON_DIR + fieldId + '.svg'; }

  function pageUrl() { return location.origin + location.pathname; }

  /* ---------- 불러오기 ---------- */
  function showLoadError(kind) {
    var status = $('status');
    status.className = 'status status--error';
    status.textContent = '';
    if (kind === 'file') {
      status.appendChild(el('strong', { text: '파일을 바로 열면 작품을 불러올 수 없어요.' }));
      status.appendChild(el('br'));
      status.appendChild(document.createTextNode('폴더에서 '));
      status.appendChild(el('code', { text: 'python -m http.server 8000' }));
      status.appendChild(document.createTextNode(' 을 실행한 뒤 브라우저에서 '));
      status.appendChild(el('code', { text: 'http://localhost:8000' }));
      status.appendChild(document.createTextNode(' 으로 열어 주세요. 자세한 방법은 README.md에 있어요.'));
    } else {
      status.appendChild(el('strong', { text: '작품 목록을 불러오지 못했어요.' }));
      status.appendChild(el('br'));
      status.appendChild(document.createTextNode('data/works.json 파일의 쉼표나 따옴표가 빠지지 않았는지 확인해 주세요. (' + kind + ')'));
    }
  }

  function load() {
    if (location.protocol === 'file:') { showLoadError('file'); return; }
    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(init)
      .catch(function (err) { console.warn(err); showLoadError(err && err.message ? err.message : '알 수 없는 오류'); });
  }

  function init(data) {
    state.site = data.site || {};
    state.fields = data.fields || [];
    var order = {};
    state.fields.forEach(function (f, i) { order[f.id] = i; });
    state.works = (data.works || []).filter(isVisible).filter(function (w) { return w.id && order[w.field] !== undefined; });
    state.works.sort(function (a, b) { return (order[a.field] - order[b.field]) || String(a.id).localeCompare(String(b.id)); });
    state.byId = {};
    state.works.forEach(function (w) { state.byId[w.id] = w; });

    renderHeader();
    renderTabs();
    renderSections();
    $('status').textContent = state.works.length ? '' : '아직 공개된 작품이 없어요. data/works.json 에 작품을 추가해 주세요.';
    route();
  }

  /* ---------- 화면 그리기 ---------- */
  function renderHeader() {
    var s = state.site;
    var event = [s.year, s.school, s.eventName].filter(Boolean).join(' ');
    if (event) $('footer-event').textContent = event;
    if (s.tag || event) $('hero-tag').textContent = s.tag || event;
    if (s.title) $('hero-title').textContent = s.title;
    if (s.description) $('hero-desc').textContent = s.description;

    var students = {};
    state.works.forEach(function (w) { (w.creators || []).forEach(function (n) { if (n) students[n] = true; }); });
    var fieldsUsed = {};
    state.works.forEach(function (w) { fieldsUsed[w.field] = true; });
    $('stat-works').textContent = state.works.length;
    $('stat-students').textContent = Object.keys(students).length;
    $('stat-fields').textContent = Object.keys(fieldsUsed).length;
  }

  function usedFields() {
    return state.fields.filter(function (f) { return state.works.some(function (w) { return w.field === f.id; }); });
  }

  function renderTabs() {
    var wrap = $('tabs');
    wrap.textContent = '';
    var all = el('button', { type: 'button', className: 'tab tab--all', 'data-filter': 'all', 'aria-pressed': 'true', text: '전체' });
    wrap.appendChild(all);
    usedFields().forEach(function (f) {
      wrap.appendChild(el('button', { type: 'button', className: 'tab', 'data-filter': f.id, 'aria-pressed': 'false' }, [
        el('img', { src: iconSrc(f.id), alt: '', width: 34, height: 34 }), f.name
      ]));
    });
    wrap.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-filter]');
      if (btn) setFilter(btn.getAttribute('data-filter'));
    });
  }

  function setFilter(id) {
    state.filter = id;
    Array.prototype.forEach.call($('tabs').querySelectorAll('[data-filter]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-filter') === id ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.field'), function (sec) {
      sec.hidden = !(id === 'all' || sec.getAttribute('data-field') === id);
    });
    var tabs = document.querySelector('.tabs');
    var top = $('main').getBoundingClientRect().top + window.pageYOffset - tabs.offsetHeight;
    if (window.pageYOffset > top) window.scrollTo({ top: top, behavior: 'smooth' });
  }

  function renderSections() {
    var wrap = $('sections');
    wrap.textContent = '';
    usedFields().forEach(function (f) {
      var list = el('ul', { className: 'grid' });
      state.works.filter(function (w) { return w.field === f.id; }).forEach(function (w) {
        list.appendChild(el('li', null, [renderCard(w)]));
      });
      var headingId = 'field-' + f.id + '-title';
      wrap.appendChild(el('section', { className: 'field', id: 'field-' + f.id, 'data-field': f.id, 'aria-labelledby': headingId }, [
        el('div', { className: 'field__head' }, [
          el('img', { className: 'field__icon', src: iconSrc(f.id), alt: '', width: 104, height: 104 }),
          el('div', { className: 'field__text' }, [
            f.label ? el('p', { className: 'field__label', text: f.label }) : null,
            el('h2', { className: 'field__title', id: headingId, text: f.title || ('학생들의 ' + f.name) }),
            f.desc ? el('p', { className: 'field__desc', text: f.desc }) : null
          ])
        ]),
        list
      ]));
    });
  }

  function renderCard(w) {
    var media = w.media || {};
    var thumbSrc = thumbnailOf(w);
    var thumb;
    if (thumbSrc) {
      var thumbImg = el('img', { src: thumbSrc, alt: '', loading: 'lazy', decoding: 'async', width: 640, height: 360 });
      thumb = el('div', { className: 'card__thumb' }, [thumbImg]);
      thumbImg.addEventListener('error', function () {   // 썸네일을 못 불러오면 분야 아이콘으로 대신 보여 줌
        thumb.classList.add('card__thumb--icon');
        thumbImg.src = iconSrc(w.field);
      }, { once: true });
    } else {
      thumb = el('div', { className: 'card__thumb card__thumb--icon' }, [el('img', { src: iconSrc(w.field), alt: '' })]);
    }
    var playable = media.type === 'youtube' || media.type === 'drive-video';
    if (playable) {
      var play = el('span', { className: 'card__play' });
      play.appendChild(svgIcon('M8 5v14l11-7z', 22, '#1D3266'));
      thumb.appendChild(play);
    }
    if (w.sample) thumb.appendChild(el('span', { className: 'card__chip', text: '샘플' }));
    if (state.site.showAward && w.award) thumb.appendChild(el('span', { className: 'card__award', text: w.award }));

    var link = el('a', { className: 'card', href: '#' + w.id, 'data-id': w.id }, [
      thumb,
      el('div', { className: 'card__body' }, [
        el('h3', { className: 'card__title', text: w.title }),
        w.format ? el('p', { className: 'card__format', text: w.format }) : null,
        el('p', { className: 'card__meta' }, [
          el('span', { text: creatorsText(w, true) }),
          el('span', { text: formatDate(w.date) })
        ]),
        w.concept ? el('div', null, [el('span', { className: 'tag', text: w.concept })]) : null
      ])
    ]);
    link.addEventListener('click', function () { state.openedFromPage = true; });
    return link;
  }

  /* ---------- 작품 상세 ---------- */
  function iframe(src, title, extra) {
    var attrs = {
      src: src, title: title, loading: 'lazy',
      allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
      referrerpolicy: 'strict-origin-when-cross-origin'
    };
    Object.keys(extra || {}).forEach(function (k) { attrs[k] = extra[k]; });
    return el('iframe', attrs);
  }

  function youtubeFrame(url, title) {
    return el('div', { className: 'media-frame' }, [
      iframe('https://www.youtube-nocookie.com/embed/' + youtubeId(url) + '?rel=0', title + ' 영상')
    ]);
  }

  function renderMedia(w) {
    var box = $('work-media');
    box.textContent = '';
    var media = w.media || {};
    var url = media.url || '';
    var title = w.title || '작품';
    var poster = thumbnailOf(w);

    switch (media.type) {
      case 'youtube':
        box.appendChild(youtubeFrame(url, title));
        break;
      case 'drive-video':
        box.appendChild(el('div', { className: 'media-frame' }, [
          iframe('https://drive.google.com/file/d/' + driveId(url) + '/preview', title + ' 영상')
        ]));
        box.appendChild(el('div', { className: 'media-panel' }, [
          el('p', { text: '재생이 안 되면 아래 버튼을 눌러 구글 드라이브에서 보세요.' }),
          el('a', { className: 'pill-button', href: 'https://drive.google.com/file/d/' + driveId(url) + '/view', target: '_blank', rel: 'noopener', text: '드라이브에서 보기' })
        ]));
        break;
      case 'image':
        // url 하나 또는 urls 여러 장 (카드뉴스·여러 쪽 작품)
        var urls = media.urls && media.urls.length ? media.urls : [url];
        urls.forEach(function (u, i) {
          var label = urls.length > 1 ? title + ' ' + (i + 1) + '/' + urls.length : title;
          var imgButton = el('button', { type: 'button', className: 'media-image', 'aria-label': label + ' 크게 보기' }, [
            el('img', { src: u, alt: label, loading: i ? 'lazy' : null })
          ]);
          imgButton.addEventListener('click', function () { openLightbox(u, label); });
          box.appendChild(imgButton);
        });
        if (urls.length > 1) box.appendChild(el('div', { className: 'media-panel' }, [el('p', { text: '모두 ' + urls.length + '장이에요. 아래로 내려 보고, 누르면 크게 볼 수 있어요.' })]));
        break;
      case 'text':
        // 시·글 작품: 줄바꿈을 그대로 보여 줌
        box.appendChild(el('div', { className: 'media-text' }, [el('p', { text: media.text || '' })]));
        break;
      case 'html':
        // 저장소에 넣어 둔 학생 웹 게임·가상실험
        box.appendChild(el('div', { className: 'media-frame media-frame--doc' }, [
          iframe(url, title + ' 게임', { sandbox: 'allow-scripts allow-same-origin allow-popups allow-forms allow-pointer-lock allow-modals' })
        ]));
        box.appendChild(el('div', { className: 'media-panel' }, [
          el('p', { text: '화면이 작으면 새 창에서 크게 해 보세요.' }),
          el('a', { className: 'pill-button pill-button--solid', href: url, target: '_blank', rel: 'noopener', text: '새 창에서 열기' })
        ]));
        break;
      case 'pdf':
        // 휴대폰은 페이지 안 PDF 보기가 잘 안 되므로 표지와 열기 버튼만 보여 줌
        var small = window.matchMedia('(max-width: 699px), (pointer: coarse)').matches;
        if (small) {
          if (poster) box.appendChild(el('img', { className: 'media-poster', src: poster, alt: '' }));
        } else {
          box.appendChild(el('div', { className: 'media-frame media-frame--doc' }, [iframe(url, title + ' PDF')]));
        }
        box.appendChild(el('div', { className: 'media-panel' }, [
          el('p', { text: small ? 'PDF는 새 창에서 읽을 수 있어요.' : 'PDF가 보이지 않으면 새 창에서 열어 보세요.' }),
          el('a', { className: small ? 'pill-button pill-button--solid' : 'pill-button', href: url, target: '_blank', rel: 'noopener', text: 'PDF 새 창에서 열기' })
        ]));
        break;
      case 'audio':
        if (isYoutube(url)) {
          box.appendChild(youtubeFrame(url, title));
        } else {
          if (poster) box.appendChild(el('img', { className: 'media-poster', src: poster, alt: '' }));
          box.appendChild(el('div', { className: 'media-panel' }, [
            el('audio', { controls: true, preload: 'none', src: url, 'aria-label': title + ' 음원' })
          ]));
        }
        break;
      case 'link':
        if (scratchId(url)) {
          box.appendChild(el('div', { className: 'media-frame' }, [
            iframe('https://scratch.mit.edu/projects/' + scratchId(url) + '/embed', title + ' 스크래치 작품')
          ]));
        } else if (poster) {
          box.appendChild(el('img', { className: 'media-poster', src: poster, alt: '' }));
        }
        box.appendChild(el('div', { className: 'media-panel' }, [
          el('p', { text: '작품이 새 창에서 열려요.' }),
          el('a', { className: 'pill-button pill-button--solid', href: url, target: '_blank', rel: 'noopener', text: '새 창에서 열기' })
        ]));
        break;
      default:
        if (poster) box.appendChild(el('img', { className: 'media-poster', src: poster, alt: '' }));
    }
    if (media.note) box.appendChild(el('div', { className: 'media-panel' }, [el('p', { text: media.note })]));
  }

  function openWork(w) {
    state.current = w;
    var f = fieldOf(w.field);
    var fieldBox = $('work-field');
    fieldBox.textContent = '';
    fieldBox.appendChild(el('img', { src: iconSrc(f.id), alt: '' }));
    fieldBox.appendChild(document.createTextNode(f.name));

    $('work-title').textContent = w.title || '';
    $('work-format').hidden = !w.format;
    $('work-format').textContent = w.format || '';
    var meta = [creatorsText(w, false), formatDate(w.date)];
    if (state.site.showAward && w.award) meta.push(w.award);
    $('work-meta').textContent = meta.filter(Boolean).join('  |  ');
    $('work-concept').textContent = w.concept || '';
    $('work-concept').parentNode.parentNode.hidden = !w.concept;
    $('work-intent').textContent = w.intent || '';
    $('work-intent').parentNode.hidden = !w.intent;
    var showSources = state.site.showAiAndSources !== false && w.aiAndSources;
    $('work-sources-wrap').hidden = !showSources;
    $('work-sources').textContent = w.aiAndSources || '';

    renderMedia(w);
    var dialog = $('work-dialog');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    document.title = w.title + ' | 부광고 과학탐구 학술제';
  }

  function onWorkClosed() {
    $('work-media').textContent = '';   // 영상 iframe을 지워서 소리가 계속 나지 않게 함
    closeLightbox();
    state.current = null;
    document.title = '부광고 과학탐구 학술제 온라인 전시관';
    if (/^#w-/.test(location.hash)) {
      if (state.openedFromPage) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    state.openedFromPage = false;
  }

  function route() {
    var hash = decodeURIComponent(location.hash.replace(/^#/, ''));
    var dialog = $('work-dialog');
    if (/^w-/.test(hash)) {
      var w = state.byId[hash];
      if (w) { openWork(w); return; }
      toast('찾는 작품이 없어요. 주소를 다시 확인해 주세요.');
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (dialog.open) { state.openedFromPage = false; dialog.close(); }
  }

  /* ---------- 크게 보기 ---------- */
  function openLightbox(src, alt) {
    $('lightbox-img').src = src;
    $('lightbox-img').alt = alt;
    $('lightbox').hidden = false;
    $('lightbox-close').focus();
  }
  function closeLightbox() {
    if ($('lightbox').hidden) return false;
    $('lightbox').hidden = true;
    $('lightbox-img').removeAttribute('src');
    return true;
  }

  /* ---------- QR 코드 ---------- */
  var qrState = { url: '', name: '' };

  function drawQr(url, caption) {
    var qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    var count = qr.getModuleCount();
    var cell = Math.max(8, Math.floor(720 / count));
    var margin = cell * 4;
    var size = count * cell + margin * 2;
    var captionHeight = caption ? Math.round(cell * 7) : 0;
    var canvas = $('qr-canvas');
    canvas.width = size;
    canvas.height = size + captionHeight;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1D3266';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(margin + c * cell, margin + r * cell, cell, cell);
      }
    }
    if (caption) {
      var fontSize = Math.round(cell * 2.6);
      ctx.font = '700 ' + fontSize + 'px "Pretendard Variable", "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var text = caption;
      while (ctx.measureText(text).width > size - margin && text.length > 4) text = text.slice(0, -2) + '…';
      ctx.fillText(text, size / 2, size + captionHeight / 2 - cell);
    }
  }

  function openQr(url, title, caption, fileName) {
    qrState.url = url;
    qrState.name = fileName;
    $('qr-title').textContent = title;
    $('qr-url').textContent = url;
    var host = location.hostname;
    $('qr-warning').hidden = !(location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '[::1]');
    try {
      drawQr(url, caption);
    } catch (err) {
      console.warn(err);
      toast('QR 코드를 만들지 못했어요. 주소가 너무 길지 않은지 확인해 주세요.');
      return;
    }
    $('qr-dialog').showModal();
  }

  function downloadQr() {
    var canvas = $('qr-canvas');
    var link = document.createElement('a');
    link.download = qrState.name + '.png';
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /* ---------- 이벤트 연결 ---------- */
  function wireDialogs() {
    Array.prototype.forEach.call(document.querySelectorAll('dialog'), function (dialog) {
      dialog.addEventListener('click', function (e) {
        if (e.target === dialog) dialog.close();            // 바깥 어두운 곳을 누르면 닫기
        if (e.target.closest('[data-close]')) dialog.close();
      });
    });

    var workDialog = $('work-dialog');
    workDialog.addEventListener('cancel', function (e) {     // Esc: 크게 보기가 열려 있으면 그것만 닫기
      if (closeLightbox()) e.preventDefault();
    });
    workDialog.addEventListener('close', onWorkClosed);

    $('lightbox').addEventListener('click', function () { closeLightbox(); });

    $('qr-button').addEventListener('click', function () {
      var s = state.site;
      openQr(pageUrl(), '이 페이지 QR 코드', [s.school, s.eventName].filter(Boolean).join(' ') || '과학탐구 학술제', 'qr-전시관');
    });
    $('work-qr').addEventListener('click', function () {
      var w = state.current;
      if (!w) return;
      openQr(pageUrl() + '#' + w.id, w.title + ' QR 코드', w.title, 'qr-' + w.id);
    });
    $('qr-download').addEventListener('click', downloadQr);

    window.addEventListener('hashchange', route);
  }

  wireDialogs();
  load();
})();
