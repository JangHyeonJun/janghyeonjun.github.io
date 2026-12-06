/*
 * PDF 슬라이드 뷰어 — _includes/embed/pdf.html 과 함께 사용
 * PDF.js 를 CDN 에서 필요할 때만(뷰어가 화면에 가까워질 때) 불러온다.
 */
(function () {
  'use strict';

  if (window.__pdfViewerInit) return;
  window.__pdfViewerInit = true;

  var PDFJS_VERSION = '4.10.38';
  var PDFJS_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VERSION;
  var pdfjsPromise = null;

  function loadPdfjs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_BASE + '/build/pdf.min.mjs').then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + '/build/pdf.worker.min.mjs';
        return lib;
      });
    }
    return pdfjsPromise;
  }

  function PdfViewer(root) {
    this.root = root;
    this.src = root.getAttribute('data-src');
    this.stage = root.querySelector('.pdf-stage');
    this.canvas = root.querySelector('.pdf-canvas');
    this.status = root.querySelector('.pdf-status');
    this.input = root.querySelector('.pdf-page-input');
    this.total = root.querySelector('.pdf-total');
    this.bar = root.querySelector('.pdf-progress-bar');
    this.fsIcon = root.querySelector('[data-action="fullscreen"] i');
    this.doc = null;
    this.page = 1;
    this.renderTask = null;
    this.renderToken = 0;
    this.pageCache = {};
    this.bindEvents();
  }

  PdfViewer.prototype.load = function () {
    var self = this;
    if (this.loading) return;
    this.loading = true;
    loadPdfjs()
      .then(function (lib) {
        return lib.getDocument({
          url: self.src,
          cMapUrl: PDFJS_BASE + '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: PDFJS_BASE + '/standard_fonts/'
        }).promise;
      })
      .then(function (doc) {
        self.doc = doc;
        self.total.textContent = doc.numPages;
        self.input.max = doc.numPages;
        self.root.classList.add('is-ready');
        self.go(self.page);
      })
      .catch(function (err) {
        console.error('[pdf-viewer]', err);
        self.status.innerHTML = '슬라이드를 불러오지 못했습니다. <a href="' + self.src + '" target="_blank" rel="noopener">PDF 직접 열기</a>';
        self.root.classList.add('is-error');
      });
  };

  PdfViewer.prototype.getPage = function (n) {
    if (!this.pageCache[n]) this.pageCache[n] = this.doc.getPage(n);
    return this.pageCache[n];
  };

  PdfViewer.prototype.isFullscreen = function () {
    return document.fullscreenElement === this.root || this.root.classList.contains('is-pseudo-fullscreen');
  };

  PdfViewer.prototype.render = function () {
    var self = this;
    if (!this.doc) return;
    var n = this.page;
    var token = ++this.renderToken;

    this.getPage(n).then(function (page) {
      if (token !== self.renderToken) return;
      if (self.renderTask) self.renderTask.cancel();

      var base = page.getViewport({ scale: 1 });
      var stageW = self.stage.clientWidth;
      var scale = stageW / base.width;
      if (self.isFullscreen()) {
        scale = Math.min(stageW / base.width, self.stage.clientHeight / base.height);
      } else {
        // 첫 페이지 비율로 자리 확보 → 넘길 때 레이아웃이 흔들리지 않음
        self.stage.style.aspectRatio = base.width + ' / ' + base.height;
      }

      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      var viewport = page.getViewport({ scale: scale * dpr });

      // 오프스크린에 그린 뒤 한 번에 교체 → 깜빡임 방지
      var off = document.createElement('canvas');
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);

      self.renderTask = page.render({ canvasContext: off.getContext('2d'), viewport: viewport });
      return self.renderTask.promise.then(function () {
        if (token !== self.renderToken) return;
        var c = self.canvas;
        c.width = off.width;
        c.height = off.height;
        c.style.width = Math.floor(viewport.width / dpr) + 'px';
        c.style.height = Math.floor(viewport.height / dpr) + 'px';
        c.getContext('2d').drawImage(off, 0, 0);
        self.root.classList.add('is-rendered');
        // 다음 슬라이드 미리 준비
        if (n < self.doc.numPages) self.getPage(n + 1);
      });
    }).catch(function (err) {
      if (err && err.name === 'RenderingCancelledException') return;
      console.error('[pdf-viewer]', err);
    });
  };

  PdfViewer.prototype.go = function (n) {
    if (!this.doc) return;
    n = Math.max(1, Math.min(this.doc.numPages, n | 0));
    this.page = n;
    this.input.value = n;
    this.bar.style.width = (n / this.doc.numPages) * 100 + '%';
    this.root.classList.toggle('is-first', n === 1);
    this.root.classList.toggle('is-last', n === this.doc.numPages);
    this.render();
  };

  PdfViewer.prototype.toggleFullscreen = function () {
    var root = this.root;
    if (document.fullscreenElement === root) {
      document.exitFullscreen();
    } else if (root.classList.contains('is-pseudo-fullscreen')) {
      this.setPseudoFullscreen(false);
    } else if (root.requestFullscreen && document.fullscreenEnabled) {
      root.requestFullscreen().catch(this.setPseudoFullscreen.bind(this, true));
    } else {
      // iPhone Safari 등 Fullscreen API 미지원 환경
      this.setPseudoFullscreen(true);
    }
  };

  PdfViewer.prototype.setPseudoFullscreen = function (on) {
    this.root.classList.toggle('is-pseudo-fullscreen', on);
    document.documentElement.classList.toggle('pdf-viewer-lock', on);
    this.onFullscreenChange();
  };

  PdfViewer.prototype.onFullscreenChange = function () {
    var fs = this.isFullscreen();
    if (this.fsIcon) this.fsIcon.className = fs ? 'fas fa-compress' : 'fas fa-expand';
    if (fs) {
      this.stage.style.aspectRatio = '';
      this.root.focus({ preventScroll: true });
    }
    this.render();
  };

  PdfViewer.prototype.bindEvents = function () {
    var self = this;
    var root = this.root;

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn || !root.contains(btn)) return;
      var a = btn.getAttribute('data-action');
      if (a === 'prev') self.go(self.page - 1);
      else if (a === 'next') self.go(self.page + 1);
      else if (a === 'first') self.go(1);
      else if (a === 'last') self.go(self.doc ? self.doc.numPages : 1);
      else if (a === 'fullscreen') self.toggleFullscreen();
    });

    // 뷰어 안을 클릭하면 바로 방향키로 넘길 수 있게 포커스를 가져온다
    root.addEventListener('pointerup', function (e) {
      if (e.target === self.input || e.target.closest('a')) return;
      root.focus({ preventScroll: true });
    });

    this.input.addEventListener('change', function () {
      self.go(parseInt(self.input.value, 10) || 1);
    });

    root.addEventListener('keydown', function (e) {
      if (e.target === self.input && e.key !== 'Escape') return;
      var k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && self.isFullscreen())) self.go(self.page + 1);
      else if (k === 'ArrowLeft' || k === 'PageUp') self.go(self.page - 1);
      else if (k === 'Home') self.go(1);
      else if (k === 'End') self.go(self.doc ? self.doc.numPages : 1);
      else if (k === 'f' || k === 'F') self.toggleFullscreen();
      else if (k === 'Escape' && root.classList.contains('is-pseudo-fullscreen')) self.setPseudoFullscreen(false);
      else return;
      e.preventDefault();
    });

    // 모바일 스와이프
    var sx = 0, sy = 0;
    this.stage.addEventListener('touchstart', function (e) {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    this.stage.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) self.go(self.page + (dx < 0 ? 1 : -1));
    }, { passive: true });

    document.addEventListener('fullscreenchange', function () {
      self.onFullscreenChange();
    });

    // 컨테이너 크기가 바뀌면(창 크기, 사이드바 토글 등) 다시 그림
    var lastW = 0;
    var resizeTimer = null;
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        var w = self.stage.clientWidth;
        if (w === lastW) return;
        lastW = w;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () { self.render(); }, 120);
      }).observe(this.stage);
    }
  };

  function init() {
    var nodes = document.querySelectorAll('.pdf-viewer');
    if (!nodes.length) return;
    var viewers = Array.prototype.map.call(nodes, function (el) { return new PdfViewer(el); });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          viewers.forEach(function (v) { if (v.root === entry.target) v.load(); });
        });
      }, { rootMargin: '400px 0px' });
      viewers.forEach(function (v) { io.observe(v.root); });
    } else {
      viewers.forEach(function (v) { v.load(); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
