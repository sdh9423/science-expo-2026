/* =========================================================
   전시 모드 (exhibit.html)
   - 과학미술 + 자유 분야 '과학 굿즈' 그림을 차례로 넘겨요.
   - 과학음악 노래(mp3 파일이 있는 것)를 배경음악으로 이어서 틀어요.
   - 이 컴퓨터에 넣어 둔 영상 파일을 그림 사이사이에 재생해요.
   작품 목록은 data/works.json 에서 자동으로 가져와요.
   ========================================================= */
(function () {
  'use strict';

  var AUTO_START_SEC = 30;   // 시작 화면에서 아무것도 안 누르면 이 시간 뒤 자동 시작
  var MUSIC_VOLUME = 0.6;    // 배경음악 크기 (0~1)

  var $ = function (id) { return document.getElementById(id); };
  var state = {
    fields: {}, works: [], images: [], music: [], videos: [],
    seq: [], index: -1, elapsed: 0, duration: 8000, paused: false,
    musicOn: true, musicIndex: 0, needGesture: false, running: false
  };
  var audio = new Audio();
  audio.volume = MUSIC_VOLUME;
  audio.preload = 'auto';
  var objectUrls = [];

  /* ---------- 데이터 ---------- */
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[\s_\-.,!?·:()'"「」~/]/g, '');
  }
  function names(w) {
    if (!w) return '';
    return (w.creators || []).join(', ') + (w.team ? ' (팀)' : '');
  }
  function matchWork(fileName) {
    var f = norm(fileName.replace(/\.[^.]+$/, ''));
    var best = null, bestLen = 0;
    state.works.forEach(function (w) {
      if (f.indexOf(norm(w.id)) !== -1) { best = w; bestLen = 999; return; }
      var t = norm(w.title);
      if (t.length >= 2 && f.indexOf(t) !== -1 && t.length > bestLen) { best = w; bestLen = t.length; }
    });
    return best;
  }

  function loadWorks() {
    return fetch('data/works.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        (data.fields || []).forEach(function (f) { state.fields[f.id] = f; });
        state.works = (data.works || []).filter(function (w) { return w.published !== false; });
        state.works.forEach(function (w) {
          var m = w.media || {};
          var isGoods = w.field === 'free' && /굿즈/.test(w.format || '');
          if ((w.field === 'art' || isGoods) && m.type === 'image') {
            var urls = m.urls || (m.url ? [m.url] : []);
            urls.forEach(function (u, i) {
              state.images.push({ kind: 'img', src: u, work: w, page: i + 1, pages: urls.length });
            });
          }
          if (w.field === 'music' && m.type === 'audio' && m.url && !/^https?:/.test(m.url)) {
            state.music.push({ src: m.url, work: w });
          }
        });
      });
  }

  /* ---------- 이 컴퓨터에 저장한 파일 (IndexedDB) ---------- */
  function db() {
    return new Promise(function (ok, fail) {
      if (!window.indexedDB) return fail(new Error('no idb'));
      var req = indexedDB.open('science-expo-exhibit', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('files', { keyPath: 'id', autoIncrement: true }); };
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { fail(req.error); };
    });
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, fail) {
        var tx = d.transaction('files', mode);
        var out = fn(tx.objectStore('files'));
        tx.oncomplete = function () { ok(out && out.result); };
        tx.onerror = function () { fail(tx.error); };
      });
    });
  }
  function loadStoredFiles() {
    objectUrls.forEach(URL.revokeObjectURL);
    objectUrls = [];
    state.videos = [];
    state.music = state.music.filter(function (m) { return !m.stored; });
    return idb('readonly', function (s) { return s.getAll(); }).then(function (files) {
      (files || []).forEach(function (f) {
        var url = URL.createObjectURL(f.blob);
        objectUrls.push(url);
        var w = matchWork(f.name);
        if (/^video\//.test(f.type)) state.videos.push({ kind: 'video', src: url, work: w, name: f.name });
        else if (/^audio\//.test(f.type)) state.music.push({ src: url, work: w, name: f.name, stored: true });
      });
    }).catch(function () { /* 저장 기능이 없는 브라우저면 그냥 넘어가요 */ });
  }

  function renderSetup() {
    $('n-img').textContent = state.images.length;
    $('n-music').textContent = state.music.length;
    $('n-video').textContent = state.videos.length;
    var list = $('file-list');
    list.textContent = '';
    state.videos.concat(state.music.filter(function (m) { return m.stored; })).forEach(function (it) {
      var li = document.createElement('li');
      var kind = it.kind === 'video' ? '영상' : '음악';
      li.textContent = kind + ' · ' + (it.work ? '「' + it.work.title + '」 ' + names(it.work) : it.name + ' (작품 이름을 못 찾았어요)');
      list.appendChild(li);
    });
    $('clear-files').hidden = !list.children.length;
  }

  /* ---------- 순서 만들기: 그림 사이사이에 영상을 고르게 끼워 넣어요 ---------- */
  function buildSequence() {
    var seq = state.images.slice();
    var v = state.videos.length;
    if (v) {
      var gap = Math.max(1, Math.floor(seq.length / v));
      for (var i = v - 1; i >= 0; i--) seq.splice(Math.min(seq.length, gap * (i + 1)), 0, state.videos[i]);
    }
    state.seq = seq;
  }

  /* ---------- 화면 ---------- */
  function workUrl(w) {
    return new URL('./', location.href).href + '#' + w.id;
  }
  function setCaption(item) {
    var w = item.work;
    var field = w ? state.fields[w.field] : null;
    var label = field ? field.name : (item.kind === 'video' ? '과학영상' : '');
    if (item.pages > 1) label += ' · ' + item.page + '/' + item.pages;
    $('cap-field').textContent = label;
    $('cap-title').textContent = w ? w.title : '과학영상';
    $('cap-names').textContent = names(w);
    $('cap-concept').textContent = w && w.concept ? '담은 과학 개념 · ' + w.concept.split('\n')[0] : '';
    var qrBox = $('cap-qr');
    qrBox.parentNode.hidden = !w;
    if (w) {
      var qr = qrcode(0, 'M');
      qr.addData(workUrl(w));
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    }
  }

  function swapIn(el) {
    var box = $('media');
    box.appendChild(el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    Array.prototype.forEach.call(box.children, function (old) {
      if (old === el) return;
      old.classList.remove('on');
      if (old.tagName === 'VIDEO') { old.pause(); old.removeAttribute('src'); old.load(); }
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 1000);
    });
  }

  function show(i) {
    if (!state.seq.length) return;
    state.index = (i + state.seq.length) % state.seq.length;
    state.elapsed = 0;
    var item = state.seq[state.index];
    setCaption(item);
    $('bar').style.width = '0%';

    if (item.kind === 'img') {
      var img = new Image();
      img.alt = item.work.title + (item.pages > 1 ? ' ' + item.page + '쪽' : '');
      img.onerror = function () { if (state.seq[state.index] === item) next(); };
      img.src = item.src;
      swapIn(img);
      $('bg').style.backgroundImage = 'url("' + item.src + '")';
      resumeMusic();
      preload(state.index + 1);
    } else {
      var v = document.createElement('video');
      v.src = item.src;
      v.playsInline = true;
      v.title = item.work ? item.work.title : '과학영상';
      v.addEventListener('ended', function () { if (state.seq[state.index] === item) next(); });
      v.addEventListener('error', function () { if (state.seq[state.index] === item) next(); });
      swapIn(v);
      $('bg').style.backgroundImage = item.work && item.work.thumbnail ? 'url("' + item.work.thumbnail + '")' : 'none';
      fadeOutMusic();
      if (!state.paused) playVideo(v);
    }
  }
  function playVideo(v) {
    v.muted = false;
    var p = v.play();
    if (p && p.catch) p.catch(function (err) {
      if (err && err.name === 'AbortError') return;
      v.muted = true;            // 소리 없이라도 재생하고, 화면을 누르면 소리를 켜요
      v.play().catch(function () {});
      needGesture();
    });
  }
  function preload(i) {
    var it = state.seq[(i + state.seq.length) % state.seq.length];
    if (it && it.kind === 'img') { var p = new Image(); p.src = it.src; }
  }
  function current() { return state.seq[state.index]; }
  function currentVideo() { var vs = $('media').getElementsByTagName('video'); return vs[vs.length - 1] || null; }
  function next() { show(state.index + 1); }
  function prev() { show(state.index - 1); }

  var last = 0;
  function tick(t) {
    var dt = last ? t - last : 0;
    last = t;
    var item = current();
    if (state.running && item && !state.paused) {
      if (item.kind === 'img') {
        state.elapsed += dt;
        $('bar').style.width = Math.min(100, state.elapsed / state.duration * 100) + '%';
        if (state.elapsed >= state.duration) next();
      } else {
        var v = currentVideo();
        if (v && v.duration) $('bar').style.width = (v.currentTime / v.duration * 100) + '%';
      }
    }
    requestAnimationFrame(tick);
  }

  /* ---------- 배경음악 ---------- */
  var fadeTimer = null;
  function playSong(i) {
    if (!state.music.length) return;
    state.musicIndex = (i + state.music.length) % state.music.length;
    var song = state.music[state.musicIndex];
    audio.src = song.src;
    var w = song.work;
    $('now-music').textContent = '♪ ' + (w ? w.title + ' · ' + names(w) : '과학음악');
    tryPlayMusic();
  }
  function tryPlayMusic() {
    if (!state.musicOn || !state.music.length || state.paused) return;
    var item = current();
    if (item && item.kind === 'video') return;
    clearInterval(fadeTimer);
    audio.volume = MUSIC_VOLUME;
    $('now-music').hidden = false;
    var p = audio.play();
    if (p && p.catch) p.catch(function (err) { if (!err || err.name !== 'AbortError') needGesture(); });
  }
  function resumeMusic() {
    if (!audio.src) playSong(0);
    else if (audio.paused) tryPlayMusic();
  }
  function fadeOutMusic() {
    clearInterval(fadeTimer);
    $('now-music').hidden = true;
    if (audio.paused) return;
    fadeTimer = setInterval(function () {
      audio.volume = Math.max(0, audio.volume - 0.06);
      if (audio.volume <= 0.01) { clearInterval(fadeTimer); audio.pause(); audio.volume = MUSIC_VOLUME; }
    }, 60);
  }
  audio.addEventListener('ended', function () { playSong(state.musicIndex + 1); });
  audio.addEventListener('error', function () { if (state.music.length > 1) playSong(state.musicIndex + 1); });

  function needGesture() {
    if (state.needGesture) return;
    state.needGesture = true;
    $('sound-hint').hidden = false;
  }
  function onGesture() {
    if (!state.needGesture || !state.running) return;
    state.needGesture = false;
    $('sound-hint').hidden = true;
    var v = currentVideo();
    if (current() && current().kind === 'video' && v) { v.muted = false; v.play().catch(function () {}); }
    else tryPlayMusic();
  }

  /* ---------- 조작 ---------- */
  function setPaused(p) {
    state.paused = p;
    $('btn-pause').textContent = p ? '▶ 계속' : '❚❚ 멈춤';
    var v = currentVideo();
    if (p) { audio.pause(); if (v) v.pause(); }
    else if (current() && current().kind === 'video' && v) playVideo(v);
    else tryPlayMusic();
  }
  function toggleMusic() {
    state.musicOn = !state.musicOn;
    $('btn-music').textContent = state.musicOn ? '♪ 음악 끄기' : '♪ 음악 켜기';
    $('now-music').hidden = !state.musicOn;
    if (state.musicOn) tryPlayMusic(); else audio.pause();
  }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  var wakeLock = null;
  function keepAwake() {
    if (navigator.wakeLock && document.visibilityState === 'visible') {
      navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; }).catch(function () {});
    }
  }
  document.addEventListener('visibilitychange', function () { if (state.running) keepAwake(); });

  function start(fromClick) {
    stopCountdown();
    state.duration = Number($('sec').value) * 1000;
    try { localStorage.setItem('exhibit-sec', $('sec').value); } catch (e) {}
    buildSequence();
    if (!state.seq.length) { $('auto-msg').textContent = '보여 줄 그림이 없어요.'; return; }
    $('setup').hidden = true;
    state.running = true;
    state.paused = false;
    if (fromClick) toggleFullIfNot();
    keepAwake();
    show(0);
    idleSoon();
  }
  function toggleFullIfNot() { if (!document.fullscreenElement) toggleFull(); }
  function home() {
    state.running = false;
    audio.pause();
    var v = currentVideo(); if (v) v.pause();
    $('media').textContent = '';
    $('sound-hint').hidden = true;
    state.needGesture = false;
    if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    $('setup').hidden = false;
    $('start').focus();
  }

  var idleTimer = null;
  function idleSoon() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { if (state.running) document.body.classList.add('idle'); }, 3000);
  }
  document.addEventListener('mousemove', idleSoon);
  document.addEventListener('pointerdown', function () { idleSoon(); onGesture(); });

  $('controls').addEventListener('click', function (e) {
    var act = e.target && e.target.getAttribute('data-act');
    if (act === 'prev') prev();
    else if (act === 'next') next();
    else if (act === 'pause') setPaused(!state.paused);
    else if (act === 'music') toggleMusic();
    else if (act === 'full') toggleFull();
    else if (act === 'home') home();
  });
  document.addEventListener('keydown', function (e) {
    if (!state.running) return;
    onGesture();
    idleSoon();
    var k = e.key;
    if (k === 'ArrowRight') next();
    else if (k === 'ArrowLeft') prev();
    else if (k === ' ') { e.preventDefault(); setPaused(!state.paused); }
    else if (k === 'm' || k === 'M' || k === 'ㅡ') toggleMusic();
    else if (k === 'f' || k === 'F' || k === 'ㄹ') toggleFull();
    else if (k === 'Escape' && !document.fullscreenElement) home();
  });

  /* ---------- 시작 화면 ---------- */
  var countdown = null;
  function startCountdown() {
    var left = AUTO_START_SEC;
    $('auto-msg').textContent = left + '초 뒤 자동으로 시작해요.';
    countdown = setInterval(function () {
      left -= 1;
      if (left <= 0) { start(false); return; }
      $('auto-msg').textContent = left + '초 뒤 자동으로 시작해요.';
    }, 1000);
  }
  function stopCountdown() {
    clearInterval(countdown);
    countdown = null;
    $('auto-msg').textContent = '';
  }
  $('start').addEventListener('click', function () { start(true); });
  $('sec').addEventListener('change', stopCountdown);
  document.querySelector('.setup__files').addEventListener('toggle', stopCountdown);

  $('files').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    if (!files.length) return;
    idb('readwrite', function (s) {
      files.forEach(function (f) { s.add({ name: f.name, type: f.type, blob: f }); });
    }).then(loadStoredFiles).then(renderSetup).catch(function () {
      alert('이 브라우저에는 파일을 저장할 수 없어요. 크롬이나 엣지에서 열어 주세요.');
    });
    e.target.value = '';
  });
  $('clear-files').addEventListener('click', function () {
    if (!confirm('이 컴퓨터에 저장한 영상·음악 파일을 모두 지울까요? (작품 원본은 지워지지 않아요)')) return;
    idb('readwrite', function (s) { s.clear(); }).then(loadStoredFiles).then(renderSetup);
  });

  try { var saved = localStorage.getItem('exhibit-sec'); if (saved) $('sec').value = saved; } catch (e) {}

  loadWorks()
    .then(loadStoredFiles)
    .then(function () {
      renderSetup();
      requestAnimationFrame(tick);
      if (/[?&]autostart/.test(location.search)) start(false);
      else startCountdown();
    })
    .catch(function () {
      $('auto-msg').textContent = '작품 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
    });
})();
