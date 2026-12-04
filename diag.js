/* diag.js — يعرض أي خطأ JavaScript كشريط أحمر أعلى الصفحة (مفيد على الهاتف بدون كونسل) */
(function () {
  'use strict';
  var shown = {};
  function banner(msg) {
    if (shown[msg]) return;
    shown[msg] = true;
    function add() {
      var d = document.createElement('div');
      d.setAttribute('dir', 'rtl');
      d.style.cssText = 'position:fixed;z-index:99999;top:0;left:0;right:0;background:#7f1d1d;color:#fff;padding:10px 40px 10px 14px;font:13px/1.7 Tahoma,system-ui,sans-serif;white-space:pre-wrap;word-break:break-word;max-height:45vh;overflow:auto';
      d.textContent = msg;
      var x = document.createElement('button');
      x.textContent = '×';
      x.setAttribute('aria-label', 'إغلاق');
      x.style.cssText = 'position:absolute;top:6px;right:10px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer';
      x.onclick = function () { d.remove(); };
      d.appendChild(x);
      document.body.appendChild(d);
    }
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      banner('تعذّر تحميل الملف:\n' + (t.src || t.href));
    } else {
      banner('خطأ JavaScript: ' + e.message + (e.filename ? '\n' + String(e.filename).split('/').pop() + ' : سطر ' + e.lineno : ''));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    banner('خطأ غير معالَج: ' + ((r && r.message) || r));
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (!window.__CS_APP_STARTED) {
        banner('لم يبدأ ملف التطبيق.\nCS: ' + (window.CS ? 'موجود' : 'غير موجود') + ' | supabase: ' + (window.supabase ? 'موجود' : 'غير موجود') + '\nتأكد من رفع app.js / admin.js بجانب الصفحة، ومن عدم حجب المتصفح للسكربتات.');
      }
    }, 1500);
  });
})();
