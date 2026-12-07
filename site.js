/* CORSET FASHION Plus — shared storefront helpers
   1) non-blocking toast instead of alert()
   2) cart link with item count in the header
   3) floating WhatsApp button */
(function () {
  var WA = '201055365258';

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

  function init() { injectCart(); injectWhatsApp(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
