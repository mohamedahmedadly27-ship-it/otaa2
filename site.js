/* CORSET FASHION Plus — shared storefront helpers
   1) non-blocking toast instead of alert()
   2) cart link with item count in the header
   3) floating WhatsApp button */
(function () {
  var WA = '201108189880';

  /* ---- toast (replaces alert) ---- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'cf-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 4200);
  }
  window.alert = function (m) { toast(String(m)); };

  /* ---- cart count ---- */
  function cartCount() {
    try {
      var c = JSON.parse(localStorage.getItem('cart') || '[]');
      return c.reduce(function (n, i) { return n + (Number(i.qty) || 0); }, 0);
    } catch (e) { return 0; }
  }
  var badge;
  function updateCount() {
    if (!badge) return;
    var n = cartCount();
    badge.textContent = n;
    badge.hidden = n === 0;
  }
  function injectCart() {
    var inner = document.querySelector('.header-inner');
    if (!inner) return;
    var a = document.createElement('a');
    a.href = 'checkout.html';
    a.className = 'cart-link';
    a.setAttribute('aria-label', 'السلة');
    a.innerHTML = '<span aria-hidden="true">🛒</span><span class="cart-count" hidden></span>';
    inner.insertBefore(a, inner.querySelector('.menu-btn'));
    badge = a.querySelector('.cart-count');
    updateCount();
    document.addEventListener('click', function () { setTimeout(updateCount, 60); });
    window.addEventListener('storage', updateCount);
  }

  /* ---- floating WhatsApp ---- */
  function injectWhatsApp() {
    if (/checkout\.html$/.test(location.pathname)) return;
    var a = document.createElement('a');
    a.className = 'wa-float';
    a.target = '_blank';
    a.rel = 'noopener';
    a.href = 'https://wa.me/' + WA + '?text=' +
      encodeURIComponent('مرحباً، عندي استفسار عن منتجات CORSET FASHION Plus');
    a.setAttribute('aria-label', 'تواصلي معنا على واتساب');
    a.innerHTML = '<span aria-hidden="true">💬</span><span class="wa-float-txt">اسألينا على واتساب</span>';
    a.addEventListener('click', function () {
      try {
        if (window.gtag) window.gtag('event', 'whatsapp_click', {
          event_category: 'engagement', event_label: 'floating_button',
          page_url: location.pathname
        });
      } catch (e) {}
    });
    document.body.appendChild(a);
  }


  function initPremiumSlider() {
    var slider = document.getElementById('premiumSlider');
    if (!slider) return;
    var slides = Array.prototype.slice.call(slider.querySelectorAll('.premium-slide'));
    var dots = Array.prototype.slice.call(slider.querySelectorAll('.premium-dots button'));
    var current = 0, timer;
    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function(slide, i){ slide.classList.toggle('is-active', i === current); });
      dots.forEach(function(dot, i){ dot.classList.toggle('active', i === current); });
    }
    function start(){ timer = setInterval(function(){ show(current + 1); }, 5600); }
    dots.forEach(function(dot){ dot.addEventListener('click', function(){ clearInterval(timer); show(Number(dot.dataset.slide)); start(); }); });
    slider.addEventListener('mouseenter', function(){ clearInterval(timer); });
    slider.addEventListener('mouseleave', function(){ clearInterval(timer); start(); });
    start();
  }

  function injectThemes() {
    var inner = document.querySelector('.header-inner');
    if (!inner || document.querySelector('.theme-switcher')) return;
    var box = document.createElement('div');
    box.className = 'theme-switcher';
    box.setAttribute('aria-label', 'تغيير شكل الموقع');
    box.innerHTML = '<button type="button" data-theme="rose" aria-label="الثيم الوردي"></button>' +
      '<button type="button" data-theme="noir" aria-label="الثيم الداكن"></button>' +
      '<button type="button" data-theme="ocean" aria-label="الثيم البحري"></button>';
    var anchor = inner.querySelector('.menu-btn') || inner.lastElementChild;
    inner.insertBefore(box, anchor);
    var saved = localStorage.getItem('cf-theme') || 'rose';
    function apply(theme) {
      document.body.classList.remove('theme-rose','theme-noir','theme-ocean');
      document.body.classList.add('theme-' + theme);
      localStorage.setItem('cf-theme', theme);
      box.querySelectorAll('button').forEach(function(btn){btn.classList.toggle('active', btn.dataset.theme === theme);});
    }
    box.querySelectorAll('button').forEach(function(btn){btn.addEventListener('click', function(){apply(btn.dataset.theme);});});
    apply(saved);
  }
  /* ---- product navigation: one compact vertical menu on every storefront page ---- */
  function productLinks() {
    return [
      ['shorts.html', 'شورت عادي'],
      ['top.html', 'توب حريمي المتكامل'],
      ['belt.html', 'حزام بطن'],
      ['vest.html', 'مشد شورت بكورسيه'],
      ['sleeves.html', 'مشد كامل بكيني'],
      ['shorts-2.html', 'مشد كامل بكبش مفتوح'],
      ['belt-shorts.html', 'مشد كامل بكبش'],
      ['full-closed.html', 'مشد كامل مقفول'],
      ['curvy.html', 'مشد كيرفي كبش'],
      ['men-top.html', 'توب رجالي']
    ];
  }
  function buildProductsMenu() {
    var productPage = /(?:shorts|top|belt|vest|sleeves|shorts-2|belt-shorts|full-closed|curvy|men-top)\.html$/.test(location.pathname);
    if (!productPage || /checkout\.html$|\/checkout$/.test(location.pathname)) return;
    var menus = document.querySelectorAll('nav.links, #mobileMenu');
    if (!menus.length) return;
    var links = productLinks();
    menus.forEach(function(container) {
      if (container.querySelector('.products-menu')) return;
      var menu = document.createElement('div');
      menu.className = 'products-menu';
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'products-menu-toggle';
      button.setAttribute('aria-expanded', 'false');
      button.innerHTML = '<span>المنتجات الأخرى</span><span class="products-menu-chevron" aria-hidden="true">⌄</span>';
      var panel = document.createElement('div');
      panel.className = 'products-menu-panel';
      panel.setAttribute('aria-label', 'قائمة المنتجات الأخرى');
      links.forEach(function(item) {
        var a = document.createElement('a');
        a.href = item[0];
        a.textContent = item[1];
        panel.appendChild(a);
      });
      menu.appendChild(button);
      menu.appendChild(panel);
      // Remove the old repeated product links from this navigation container.
      Array.prototype.slice.call(container.querySelectorAll('a[href]')).forEach(function(a) {
        if (links.some(function(item) { return a.getAttribute('href') === item[0]; })) a.remove();
      });
      // Keep the menu beside the homepage link.
      var home = container.querySelector('a[href="index.html"]');
      if (home) home.insertAdjacentElement('afterend', menu);
      else container.appendChild(menu);
      button.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = menu.classList.toggle('open');
        button.setAttribute('aria-expanded', String(isOpen));
      });
    });
    document.addEventListener('click', function(e) {
      document.querySelectorAll('.products-menu.open').forEach(function(menu) {
        if (!menu.contains(e.target)) {
          menu.classList.remove('open');
          var toggle = menu.querySelector('.products-menu-toggle');
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }
      });
    });
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('.products-menu.open').forEach(function(menu) {
        menu.classList.remove('open');
        var toggle = menu.querySelector('.products-menu-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  function init() { injectCart(); buildProductsMenu(); initPremiumSlider(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
