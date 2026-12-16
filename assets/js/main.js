/* MIRAI TECH docs — interactions + anime.js effects (anime.js v3) */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fx = typeof anime !== 'undefined' && !reduce && 'IntersectionObserver' in window;
  if (!fx) document.documentElement.classList.remove('anim');

  // icons start undrawn, then become visible and draw in
  if (fx) {
    anime.set('.gicon *', { strokeDashoffset: anime.setDashoffset });
    $$('.gicon').forEach(function (svg) { svg.style.visibility = 'visible'; });
  }

  /* ---------- theme ---------- */
  var themeBtn = $('#theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('mt-theme', next); } catch (e) {}
    });
  }

  // follow the system theme until the visitor picks one
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      if (!localStorage.getItem('mt-theme')) document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    });
  } catch (e) {}

  /* ---------- mobile drawer ---------- */
  var menuBtn = $('#menu-toggle');
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
  }
  if (menuBtn) menuBtn.addEventListener('click', function () { setNav(!document.body.classList.contains('nav-open')); });
  var scrim = $('.scrim');
  if (scrim) scrim.addEventListener('click', function () { setNav(false); });
  $$('.sidebar a').forEach(function (a) { a.addEventListener('click', function () { setNav(false); }); });

  /* ---------- keep the active sidebar item in view ---------- */
  var sidebar = $('.sidebar');
  var activeLink = $('.sidebar .nav-link.active');
  if (sidebar && activeLink) {
    sidebar.scrollTop += activeLink.getBoundingClientRect().top - sidebar.getBoundingClientRect().top - sidebar.clientHeight / 3;
  }

  /* ---------- page-load sequence ---------- */
  (function intro() {
    if (!fx) return;
    var navItems = '.sidebar .nav-title, .sidebar .nav-link, .sidebar .nav-soon, .sidebar .nav-sublabel';
    var tl = anime.timeline({ easing: 'easeOutCubic' });
    tl.add({ targets: navItems, translateX: [-14, 0], opacity: [0, 1], delay: anime.stagger(20), duration: 420 });

    var h1 = $('.hero h1');
    if (h1) {
      var text = h1.textContent;
      h1.setAttribute('aria-label', text);
      h1.innerHTML = text.split('').map(function (c) {
        return '<span class="ch" aria-hidden="true">' + (c === ' ' ? '&nbsp;' : c) + '</span>';
      }).join('');
      anime.set(['.hero .ch', '.hero .lead', '.hero .actions'], { opacity: 0 });
      anime.set(h1, { opacity: 1 });
      tl.add({ targets: '.hero .ch', translateY: ['0.7em', 0], opacity: [0, 1], delay: anime.stagger(45), duration: 650, easing: 'easeOutExpo' }, '-=250');
      tl.add({ targets: '.hero .lead, .hero .actions', translateY: [16, 0], opacity: [0, 1], delay: anime.stagger(100), duration: 500 }, '-=400');
    } else {
      anime.set('.doc-head .crumbs, .doc-head h1, .doc-head .meta', { opacity: 0 });
      tl.add({ targets: '.doc-head .crumbs, .doc-head h1, .doc-head .meta', translateY: [12, 0], opacity: [0, 1], delay: anime.stagger(70), duration: 500 }, '-=300');
      drawIcons('.doc-head .gicon *', 200);
    }
  })();

  /* ---------- geometric icons: line-draw, hero shapes, hover ---------- */
  function drawIcons(sel, delay) {
    if (!fx) return;
    anime({
      targets: sel,
      strokeDashoffset: [anime.setDashoffset, 0],
      duration: 1100,
      delay: function (el, i) { return (delay || 0) + i * 120; },
      easing: 'easeInOutSine'
    });
  }

  var rowIcons = $$('.row .gicon');
  if (fx && rowIcons.length && 'IntersectionObserver' in window) {
    var iconIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        iconIO.unobserve(en.target);
        drawIcons($$('*', en.target), 0);
      });
    }, { rootMargin: '0px 0px -5% 0px' });
    rowIcons.forEach(function (svg) { iconIO.observe(svg); });
  }

  $$('a.row').forEach(function (row) {
    row.addEventListener('mouseenter', function () {
      if (!fx) return;
      anime.remove($('.tile', row));
      anime({ targets: $('.tile', row), rotate: [0, 90], scale: [1, 1.08, 1], duration: 550, easing: 'easeOutBack' });
    });
  });

  if (fx && $('.geo')) {
    // two squares turn a quarter-turn in opposite directions, pause, repeat
    var turn = { duration: 1800, endDelay: 2200, easing: 'easeInOutQuart', loop: true };
    anime(Object.assign({ targets: '.g-sq1', rotate: 90 }, turn));
    anime(Object.assign({ targets: '.g-sq2', rotate: -90 }, turn));
  }

  /* ---------- heading rules draw in when reached ---------- */
  var heads = $$('.page h2');
  heads.forEach(function (h) {
    var r = document.createElement('i');
    r.className = 'rule';
    r.setAttribute('aria-hidden', 'true');
    h.insertBefore(r, h.firstChild);
  });
  var rules = $$('.page h2 .rule');
  if (fx && 'IntersectionObserver' in window && rules.length) {
    anime.set(rules, { scaleX: 0 });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        anime({ targets: en.target, scaleX: [0, 1], duration: 600, easing: 'easeOutExpo' });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    rules.forEach(function (r) { io.observe(r); });
  }

  /* ---------- scroll progress + scrollspy with sliding indicator ---------- */
  var bar = $('.progress');
  var toc = $('.toc');
  var ind = null, tocLinks = [];
  if (toc) {
    ind = document.createElement('div');
    ind.className = 'toc-ind';
    toc.insertBefore(ind, toc.firstChild);
    tocLinks = $$('a', toc);
  }
  var current = null;

  function setActive(id) {
    if (id === current) return;
    current = id;
    var target = null;
    tocLinks.forEach(function (a) {
      var on = id && a.getAttribute('href') === '#' + id;
      a.classList.toggle('on', !!on);
      if (on) target = a;
    });
    if (!ind) return;
    if (!target) {
      if (fx) anime({ targets: ind, height: 0, duration: 200, easing: 'easeOutCubic' });
      else ind.style.height = '0px';
      return;
    }
    if (fx) {
      anime.remove(ind);
      anime({ targets: ind, translateY: target.offsetTop, height: target.offsetHeight, duration: 350, easing: 'easeOutCubic' });
    } else {
      ind.style.transform = 'translateY(' + target.offsetTop + 'px)';
      ind.style.height = target.offsetHeight + 'px';
    }
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
      if (!heads.length) return;
      var cur = null;
      heads.forEach(function (h) { if (h.getBoundingClientRect().top <= 120) cur = h; });
      if (max > 0 && window.scrollY >= max - 4) cur = heads[heads.length - 1];
      setActive(cur ? cur.id : null);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- toast + copy heading links ---------- */
  function toast(msg) {
    var wrap = document.createElement('div');
    wrap.className = 'toast';
    wrap.setAttribute('role', 'status');
    wrap.innerHTML = '<span></span>';
    wrap.firstChild.textContent = msg;
    document.body.appendChild(wrap);
    if (!fx) { setTimeout(function () { wrap.remove(); }, 1600); return; }
    anime.timeline({ targets: wrap.firstChild, easing: 'easeOutCubic' })
      .add({ translateY: [20, 0], opacity: [0, 1], duration: 250 })
      .add({ opacity: 0, translateY: 10, duration: 300, delay: 1100, complete: function () { wrap.remove(); } });
  }

  $$('.anchor').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var url = location.href.split('#')[0] + a.getAttribute('href');
      try { navigator.clipboard.writeText(url).then(function () { toast('Link copied'); }); } catch (err) {}
      if (fx) anime({ targets: a, scale: [1, 1.6, 1], duration: 400, easing: 'easeOutBack' });
    });
  });

  /* ---------- images: fallback + lightbox ---------- */
  $$('figure img').forEach(function (img) {
    function miss() {
      var f = img.closest('figure');
      f.classList.add('missing');
      f.dataset.alt = 'Image not found: ' + decodeURIComponent(img.getAttribute('src').split('/').pop());
    }
    if (img.complete && img.naturalWidth === 0) miss();
    img.addEventListener('error', miss);
    img.addEventListener('click', function () { openLightbox(img); });
  });

  function openLightbox(src) {
    var lb = document.createElement('div');
    lb.className = 'lb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-label', src.alt || 'Image preview');
    var big = document.createElement('img');
    big.src = src.currentSrc || src.src;
    big.alt = src.alt;
    lb.appendChild(big);
    document.body.appendChild(lb);

    var closing = false;
    function close() {
      if (closing) return;
      closing = true;
      document.removeEventListener('keydown', onKey);
      if (!fx) { lb.remove(); return; }
      anime({ targets: lb, opacity: 0, duration: 180, easing: 'linear', complete: function () { lb.remove(); } });
      anime({ targets: big, scale: 0.94, duration: 180, easing: 'easeInCubic' });
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    lb.addEventListener('click', close);
    document.addEventListener('keydown', onKey);

    if (fx) {
      anime({ targets: lb, opacity: [0, 1], duration: 200, easing: 'linear' });
      anime({ targets: big, scale: [0.9, 1], duration: 450, easing: 'easeOutExpo' });
    }
  }
})();
