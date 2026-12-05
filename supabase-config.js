/* =====================================================================
   <cipher school/> — supabase-config.js
   إعدادات Supabase + بيانات الوسيط + الدوال المشتركة (window.CS)
   يُحمَّل بعد مكتبة Supabase CDN وقبل أي سكربت للصفحة:
     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
     <script src="./supabase-config.js"></script>
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1) إعدادات Supabase  ← عدّل هاتين القيمتين فقط
     (Project Settings → API → Project URL + anon public key)
     مفتاح anon آمن للنشر العلني لأن الحماية تتم عبر RLS.
     ------------------------------------------------------------------ */
  var SUPABASE_URL = 'https://pnniialdluwzkodlihkt.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_VyAN1EhgzcLo1RNNvec-cg_IxhsHQaa';

  /* ------------------------------------------------------------------
     2) الهوية والبيانات الرسمية الثابتة
     ------------------------------------------------------------------ */
  var BRAND = {
    platform: '<cipher school/>',
    student: '73 Cipher student',
    teacher: 'cipher 73 teacher'
  };

  var CONTACT = {
    whatsappUrl: 'https://wa.me/249917099844',
    whatsappNumber: '249917099844',
    telegramUrl: 'https://t.me/cipher_73',
    telegramHandle: '@cipher_73'
  };

  var STAGES = ['الابتدائية', 'المتوسطة', 'الثانوية'];
  var SUBJECTS = ['الرياضيات', 'الفيزياء', 'الكيمياء', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية',
    'الحاسوب والبرمجة', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا', 'العلوم', 'القرآن الكريم'];

  var LABELS = {
    bookingStatus: {
      pending: 'قيد المراجعة',
      in_progress: 'قيد الحجز',
      approved: 'تم الموافقة على الحجز',
      completed: 'مكتمل',
      cancelled: 'ملغي'
    },
    bookingOrder: ['pending', 'in_progress', 'approved', 'completed'],
    availability: { available: 'متاح الآن', busy: 'مشغول', unavailable: 'غير متاح' },
    sessionStatus: { open: 'مفتوحة', full: 'مكتملة', closed: 'مغلقة' },
    roles: { student: 'طالب / ولي أمر', teacher: 'أستاذ', admin: 'أدمن' },
    modes: { online: 'أونلاين', at_teacher: 'حضوري عند الأستاذ', at_student: 'حضوري عند الطالب' },
    apps: { telegram: 'تليجرام', meet: 'جوجل ميت' },
    genders: ['أستاذ', 'أستاذة', 'طالب', 'طالبة']
  };

  var DEFAULT_SETTINGS = {
    currency: 'ج.س',
    commission_type: 'percentage',
    commission_value: 0.05,
    commission_label: 'عمولة الوسيط',
    announcement_enabled: false,
    announcement_text: ''
  };

  /* ------------------------------------------------------------------
     3) أيقونات SVG مدمجة (بدون أي مكتبة خارجية)
     ------------------------------------------------------------------ */
  var ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3.5-5.5 7-5.5s7 2 7 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M22 20c0-3-2-4.8-5-5.3"/>',
    heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.8-8 11-8 11z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    book: '<path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4z"/><path d="M20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 13A9 9 0 1111 3a7 7 0 0010 10z"/>',
    logout: '<path d="M9 4H5a2 2 0 00-2 2v12a2 2 0 002 2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    login: '<path d="M15 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4"/><path d="M10 17l-5-5 5-5M5 12h12"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    verified: '<path d="M12 2l2.4 2 3.1-.3 1 3 2.7 1.7-1 3 1 3-2.7 1.7-1 3-3.1-.3L12 22l-2.4-2-3.1.3-1-3-2.7-1.7 1-3-1-3 2.7-1.7 1-3 3.1.3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
    whatsapp: '<path d="M3 21l1.6-5A8.5 8.5 0 1112 20.5a8.5 8.5 0 01-4.1-1z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-1-.4-1.8-1.2-2.2-2.2l.8-.8-1-2z"/>',
    telegram: '<path d="M21 4L3 11l6 2 2 6 3-4 5 3z"/><path d="M9 13l8-6"/>',
    pin: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>',
    graduation: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M3 7a2 2 0 012-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16.5" cy="13.5" r="1.2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>',
    dashboard: '<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    refresh: '<path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>'
  };

  function icon(name, cls) {
    var p = ICONS[name] || ICONS.info;
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  }

  /* ------------------------------------------------------------------
     4) أدوات عامة
     ------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* نص إنجليزي داخل عنصر dir="ltr" (آمن ضد XSS) */
  function ltr(text, cls) {
    return '<span dir="ltr" class="ltr ' + (cls || '') + '">' + esc(text) + '</span>';
  }
  function brandHTML() { return ltr(BRAND.platform, 'brand-name'); }
  function studentPortalHTML() { return ltr(BRAND.student, 'brand-name'); }
  function teacherPortalHTML() { return ltr(BRAND.teacher, 'brand-name'); }

  function initials(name) {
    var s = String(name || '').trim();
    if (!s) return '؟';
    var parts = s.split(/\s+/);
    return (parts[0].charAt(0) + (parts[1] ? parts[1].charAt(0) : '')).toUpperCase();
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, c = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(c, a); }, ms || 250);
    };
  }

  function fmtNumber(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function fmtMoney(n, currency) {
    return fmtNumber(n) + ' ' + (currency || (CS.settings && CS.settings.currency) || DEFAULT_SETTINGS.currency);
  }
  function fmtDate(iso, withTime) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      var opts = { year: 'numeric', month: 'short', day: 'numeric' };
      if (withTime) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
      return d.toLocaleString('ar-u-nu-latn', opts);
    } catch (e) { return String(iso); }
  }
  /* تحويل ISO إلى قيمة input datetime-local والعكس */
  function toLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    var off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  }
  function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }

  function toast(msg, type, ms) {
    var box = document.getElementById('toast-container');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toast-container';
      box.className = 'toast-container';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      setTimeout(function () { el.remove(); }, 320);
    }, ms || 3500);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function share(opts) {
    opts = opts || {};
    if (navigator.share) {
      return navigator.share({ title: opts.title, text: opts.text, url: opts.url }).catch(function () { });
    }
    return copyText((opts.text ? opts.text + '\n' : '') + (opts.url || '')).then(function (ok) {
      toast(ok ? 'تم نسخ الرابط للمشاركة' : 'تعذّر النسخ، انسخ الرابط يدوياً', ok ? '' : 'warn');
    });
  }

  function errMsg(err) {
    var m = (err && (err.message || err.error_description || err.msg)) || String(err || '');
    var map = [
      ['Invalid login credentials', 'البريد الإلكتروني أو كلمة المرور غير صحيحة'],
      ['Email not confirmed', 'يرجى تأكيد بريدك الإلكتروني من الرسالة المرسلة إليك أولاً'],
      ['User already registered', 'هذا البريد مسجّل مسبقاً، جرّب تسجيل الدخول'],
      ['already been registered', 'هذا البريد مسجّل مسبقاً، جرّب تسجيل الدخول'],
      ['Password should be at least', 'كلمة المرور يجب ألا تقل عن 6 أحرف'],
      ['Unable to validate email', 'صيغة البريد الإلكتروني غير صحيحة'],
      ['Invalid email', 'صيغة البريد الإلكتروني غير صحيحة'],
      ['rate limit', 'محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة'],
      ['For security purposes', 'محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة'],
      ['Failed to fetch', 'تعذّر الاتصال بالإنترنت، تحقّق من الشبكة'],
      ['NetworkError', 'تعذّر الاتصال بالإنترنت، تحقّق من الشبكة'],
      ['row-level security', 'ليست لديك صلاحية لتنفيذ هذا الإجراء'],
      ['duplicate key', 'هذا السجل موجود مسبقاً'],
      ['JWT', 'انتهت الجلسة، سجّل الدخول من جديد'],
      ['schema cache', 'قاعدة البيانات لم تُجهَّز بعد: شغّل ملفات SQL في Supabase بالترتيب'],
      ['does not exist', 'قاعدة البيانات لم تُجهَّز بعد: شغّل ملفات SQL في Supabase بالترتيب'],
      ['Invalid API key', 'مفتاح Supabase غير صحيح، راجع supabase-config.js'],
      ['apikey', 'مفتاح Supabase غير صحيح، راجع supabase-config.js'],
      ['Database error', 'خطأ في قاعدة البيانات أثناء إنشاء الحساب: تأكد من تشغيل ملفات SQL كلها']
    ];
    for (var i = 0; i < map.length; i++) { if (m.indexOf(map[i][0]) !== -1) return map[i][1]; }
    if (/[\u0600-\u06FF]/.test(m)) return m.replace(/^.*?exception:?\s*/i, '');   // رسائل الخادم العربية
    return 'حدث خطأ غير متوقع: ' + m;
  }

  /* ------------------------------------------------------------------
     5) الثيم (ليلي افتراضي + نهاري محفوظ في localStorage)
     ------------------------------------------------------------------ */
  var THEME_KEY = 'cs-theme';
  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { return 'dark'; }
  }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#F3F4F6' : '#0B1120');
    $$('[data-theme-toggle]').forEach(function (b) { b.innerHTML = icon(t === 'light' ? 'moon' : 'sun'); b.setAttribute('aria-label', t === 'light' ? 'الوضع الليلي' : 'الوضع النهاري'); });
  }
  function setTheme(t) {
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { }
    applyTheme(t);
  }
  function toggleTheme() { setTheme(getTheme() === 'light' ? 'dark' : 'light'); }
  function initTheme() {
    document.documentElement.setAttribute('data-theme', getTheme());   // مبكراً لتفادي الوميض
    var run = function () {
      applyTheme(getTheme());
      document.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('[data-theme-toggle]')) toggleTheme();
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }

  /* ------------------------------------------------------------------
     6) عميل Supabase
     ------------------------------------------------------------------ */
  var client = null;
  var configured = SUPABASE_URL.indexOf('YOUR-PROJECT-REF') === -1 && SUPABASE_ANON_KEY.indexOf('YOUR-ANON') === -1;

  if (window.supabase && window.supabase.createClient && configured) {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'cipher-school-auth'
      }
    });
  }

  function db() {
    if (!client) {
      throw new Error(configured
        ? 'تعذّر تحميل مكتبة Supabase، تحقّق من اتصال الإنترنت'
        : 'لم يتم ضبط إعدادات Supabase في ملف supabase-config.js بعد');
    }
    return client;
  }
  function must(res) {
    if (res.error) throw res.error;
    return res.data;
  }

  /* ------------------------------------------------------------------
     7) المصادقة والملف الشخصي
     ------------------------------------------------------------------ */
  var state = { user: null, profile: null, teacher: null };

  async function getSession() {
    var r = await db().auth.getSession();
    return r.data ? r.data.session : null;
  }

  /* يحمّل المستخدم + ملفه (+ ملف الأستاذ إن وجد) ويخزّنها في CS.state */
  async function refreshAuth() {
    var session = await getSession();
    if (!session) { state.user = null; state.profile = null; state.teacher = null; return state; }
    state.user = session.user;
    var p = await db().from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    state.profile = p.data || null;
    state.teacher = null;
    if (state.profile && state.profile.role === 'teacher') {
      var t = await db().from('teacher_profiles').select('*').eq('user_id', session.user.id).maybeSingle();
      state.teacher = t.data || null;
    }
    return state;
  }

  async function signUp(o) {
    var role = o.role === 'teacher' ? 'teacher' : 'student';
    var gender = o.gender || (role === 'teacher' ? 'أستاذ' : 'طالب');
    var res = await db().auth.signUp({
      email: String(o.email || '').trim(),
      password: o.password,
      options: {
        data: {
          role: role,
          full_name: String(o.full_name || '').trim(),
          gender: gender,
          phone: String(o.phone || '').trim(),
          city: String(o.city || '').trim(),
          stage: o.stage || ''
        }
      }
    });
    if (res.error) throw res.error;
    // إن كان تأكيد البريد مفعّلاً في Supabase فلن تكون هناك جلسة فورية
    return { needsConfirm: !res.data.session, user: res.data.user };
  }

  async function signIn(email, password) {
    var res = await db().auth.signInWithPassword({ email: String(email || '').trim(), password: password });
    if (res.error) throw res.error;
    await refreshAuth();
    return state;
  }

  async function signOut() {
    try { await db().auth.signOut(); } catch (e) { }
    state.user = null; state.profile = null; state.teacher = null;
  }

  function resetPassword(email) {
    var redirect = location.origin + location.pathname;
    return db().auth.resetPasswordForEmail(String(email || '').trim(), { redirectTo: redirect }).then(must);
  }
  function updatePassword(newPassword) {
    return db().auth.updateUser({ password: newPassword }).then(must);
  }

  /* يستمع لتغيّر حالة الدخول (callback خارج سياق Supabase لتفادي الـ deadlock) */
  function onAuth(cb) {
    return db().auth.onAuthStateChange(function (event, session) {
      setTimeout(function () { cb(event, session); }, 0);
    });
  }

  /* حماية صفحة الأدمن: يرجع {ok, profile, reason} */
  async function checkAdmin() {
    var s = await refreshAuth();
    if (!s.user) return { ok: false, reason: 'login' };
    if (!s.profile || s.profile.role !== 'admin') return { ok: false, reason: 'denied', user: s.user };
    return { ok: true, profile: s.profile };
  }

  async function saveProfile(fields) {
    var uid = state.user && state.user.id;
    if (!uid) throw new Error('يجب تسجيل الدخول أولاً');
    var allowed = ['full_name', 'gender', 'headline', 'city', 'neighborhood', 'stage', 'phone'];
    var patch = {};
    allowed.forEach(function (k) { if (k in fields) patch[k] = typeof fields[k] === 'string' ? fields[k].trim() : fields[k]; });
    var data = must(await db().from('profiles').update(patch).eq('id', uid).select().single());
    state.profile = data;
    return data;
  }

  async function saveTeacherProfile(fields) {
    var uid = state.user && state.user.id;
    if (!uid) throw new Error('يجب تسجيل الدخول أولاً');
    var allowed = ['workplace', 'experience', 'qualification', 'cv', 'stages', 'subjects', 'availability_text', 'availability_status', 'pricing'];
    var patch = {};
    allowed.forEach(function (k) { if (k in fields) patch[k] = fields[k]; });
    var res = await db().from('teacher_profiles').update(patch).eq('user_id', uid).select();
    if (res.error) throw res.error;
    if (!res.data || !res.data.length) {
      patch.user_id = uid;
      var ins = must(await db().from('teacher_profiles').insert(patch).select().single());
      state.teacher = ins;
      return ins;
    }
    state.teacher = res.data[0];
    return res.data[0];
  }

  /* ------------------------------------------------------------------
     8) إعدادات المنصة (العمولة + شريط الإعلانات)
     ------------------------------------------------------------------ */
  var CS; // مرجع الكائن العام

  async function loadSettings() {
    try {
      var data = must(await db().from('app_settings').select('*').eq('id', 1).maybeSingle());
      CS.settings = Object.assign({}, DEFAULT_SETTINGS, data || {});
    } catch (e) {
      CS.settings = Object.assign({}, DEFAULT_SETTINGS);
    }
    return CS.settings;
  }

  function computeCommission(total, settings) {
    var s = settings || CS.settings || DEFAULT_SETTINGS;
    var c = s.commission_type === 'fixed'
      ? Math.min(Number(s.commission_value) || 0, total)
      : Math.round(total * (Number(s.commission_value) || 0) * 100) / 100;
    return { commission: c, teacher: Math.round((total - c) * 100) / 100 };
  }

  /* ------------------------------------------------------------------
     9) الأسعار (pricing JSONB)
     {
       online:    { apps: { telegram:{individual,group}, meet:{individual,group} } },
       atTeacher: { individual, group },
       atStudent: { individual, group }
     }
     ------------------------------------------------------------------ */
  function emptyPricing() {
    return {
      online: { apps: { telegram: { individual: 0, group: 0 }, meet: { individual: 0, group: 0 } } },
      atTeacher: { individual: 0, group: 0 },
      atStudent: { individual: 0, group: 0 }
    };
  }

  /* o = { mode: 'online'|'at_teacher'|'at_student', app: 'telegram'|'meet', group: bool } */
  function priceFor(pricing, o) {
    var p = pricing || {};
    var kind = o.group ? 'group' : 'individual';
    var node;
    if (o.mode === 'online') {
      node = p.online && p.online.apps && p.online.apps[o.app || 'telegram'];
    } else if (o.mode === 'at_teacher') {
      node = p.atTeacher;
    } else {
      node = p.atStudent;
    }
    return Number(node && node[kind]) || 0;
  }

  /* أقل سعر معرّف (للبطاقات) */
  function minPrice(pricing) {
    var vals = [];
    var p = pricing || {};
    var apps = (p.online && p.online.apps) || {};
    Object.keys(apps).forEach(function (a) { vals.push(apps[a].individual, apps[a].group); });
    [p.atTeacher, p.atStudent].forEach(function (n) { if (n) vals.push(n.individual, n.group); });
    vals = vals.map(Number).filter(function (v) { return v > 0; });
    return vals.length ? Math.min.apply(null, vals) : 0;
  }

  function supportsMode(pricing, mode) {
    var p = pricing || {};
    if (mode === 'online') {
      var apps = (p.online && p.online.apps) || {};
      return Object.keys(apps).some(function (a) { return Number(apps[a].individual) > 0 || Number(apps[a].group) > 0; });
    }
    var n = mode === 'at_teacher' ? p.atTeacher : p.atStudent;
    return !!n && (Number(n.individual) > 0 || Number(n.group) > 0);
  }

  function lessonLabel(o) {
    var base = LABELS.modes[o.mode] || '';
    if (o.mode === 'online' && o.app) base += ' (' + (LABELS.apps[o.app] || o.app) + ')';
    return base + ' — ' + (o.group ? 'مجموعة' : 'فردي');
  }

  function calcCost(unit, sessions) {
    var total = Math.round(Number(unit || 0) * Number(sessions || 1) * 100) / 100;
    var c = computeCommission(total);
    return { unit: Number(unit || 0), sessions: Number(sessions || 1), total: total, commission: c.commission, teacher: c.teacher };
  }

  /* ------------------------------------------------------------------
     10) الأساتذة (عرض عام بدون phone)
     ------------------------------------------------------------------ */
  async function fetchTeachers() {
    return must(await db().from('public_teachers').select('*')
      .order('verified', { ascending: false })
      .order('rating', { ascending: false })
      .order('completed_sessions', { ascending: false })) || [];
  }
  async function fetchTeacher(id) {
    return must(await db().from('public_teachers').select('*').eq('user_id', id).maybeSingle());
  }

  /* فلترة محلية فورية */
  function filterTeachers(list, f) {
    f = f || {};
    var q = String(f.q || '').trim().toLowerCase();
    return list.filter(function (t) {
      if (q) {
        var hay = [t.full_name, t.headline, t.city, t.neighborhood, (t.subjects || []).join(' '), t.workplace].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      if (f.stage && (t.stages || []).indexOf(f.stage) === -1) return false;
      if (f.city && String(t.city || '').trim() !== f.city) return false;
      if (f.gender && t.gender !== f.gender) return false;
      if (f.mode === 'online' && !supportsMode(t.pricing, 'online')) return false;
      if (f.mode === 'onsite' && !(supportsMode(t.pricing, 'at_teacher') || supportsMode(t.pricing, 'at_student'))) return false;
      if (f.availableOnly && t.availability_status !== 'available') return false;
      return true;
    });
  }

  /* ------------------------------------------------------------------
     11) الحجوزات
     ------------------------------------------------------------------ */
  /* o = { teacher:{user_id}, subject, mode, app, group, sessions, total, details } */
  async function createBooking(o) {
    var uid = state.user && state.user.id;
    if (!uid) throw new Error('يجب تسجيل الدخول أولاً');
    var row = {
      student_id: uid,
      teacher_id: o.teacher.user_id,
      subject: o.subject || '',
      lesson_type: lessonLabel(o),
      sessions_count: Number(o.sessions) || 1,
      total_price: Number(o.total) || 0,
      details: Object.assign({ mode: o.mode, app: o.app || null, group: !!o.group }, o.details || {})
    };
    return must(await db().from('bookings').insert(row).select().single());
  }

  async function fetchMyBookings() {
    var uid = state.user && state.user.id;
    if (!uid) return [];
    return must(await db().from('bookings').select('*').eq('student_id', uid).order('created_at', { ascending: false })) || [];
  }

  async function cancelMyBooking(id) {
    return must(await db().from('bookings').update({ status: 'cancelled' }).eq('id', id).select().single());
  }

  /* تحديث لحظي لحجوزات الطالب. يرجع دالة لإلغاء الاشتراك */
  function subscribeMyBookings(cb) {
    var uid = state.user && state.user.id;
    if (!uid) return function () { };
    var ch = db().channel('my-bookings-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: 'student_id=eq.' + uid }, function (payload) { cb(payload); })
      .subscribe();
    return function () { try { db().removeChannel(ch); } catch (e) { } };
  }

  /* ------------------------------------------------------------------
     12) المفضلة
     ------------------------------------------------------------------ */
  async function fetchFavoriteIds() {
    var uid = state.user && state.user.id;
    if (!uid) return [];
    var rows = must(await db().from('favorites').select('teacher_id').eq('student_id', uid)) || [];
    return rows.map(function (r) { return r.teacher_id; });
  }
  async function addFavorite(teacherId) {
    must(await db().from('favorites').insert({ student_id: state.user.id, teacher_id: teacherId }));
  }
  async function removeFavorite(teacherId) {
    must(await db().from('favorites').delete().eq('student_id', state.user.id).eq('teacher_id', teacherId));
  }

  /* ------------------------------------------------------------------
     13) الحصص الجماعية
     ------------------------------------------------------------------ */
  async function fetchGroupSessions() {
    return must(await db().from('group_sessions').select('*').in('status', ['open', 'full'])
      .order('date_time', { ascending: true, nullsFirst: false })) || [];
  }

  /* حجز مقعد: ينشئ سجل حجز (إن وُجد أستاذ ظاهر) ثم يحجز المقعد ذرّياً؛ وإن فشل المقعد يلغي الحجز */
  async function reserveSeat(session) {
    var uid = state.user && state.user.id;
    if (!uid) throw new Error('يجب تسجيل الدخول أولاً');
    var booking = null;
    if (session.teacher_id) {
      booking = await createBooking({
        teacher: { user_id: session.teacher_id },
        subject: session.subject,
        mode: session.mode === 'online' ? 'online' : (session.mode === 'at_student' ? 'at_student' : 'at_teacher'),
        app: session.mode === 'online' ? (/meet|ميت/i.test(session.location_or_app || '') ? 'meet' : 'telegram') : null,
        group: true,
        sessions: 1,
        total: Number(session.price_per_seat) || 0,
        details: { group_session_id: session.id, session_title: session.title }
      });
    }
    try {
      must(await db().rpc('book_group_seat', { p_session_id: session.id }));
    } catch (e) {
      if (booking) { try { await cancelMyBooking(booking.id); } catch (x) { } }
      throw e;
    }
    return booking;
  }

  function subscribeGroupSessions(cb) {
    var ch = db().channel('group-sessions-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_sessions' }, function (p) { cb(p); })
      .subscribe();
    return function () { try { db().removeChannel(ch); } catch (e) { } };
  }
  function subscribeSettings(cb) {
    var ch = db().channel('settings-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, function (p) {
        if (p.new) CS.settings = Object.assign({}, DEFAULT_SETTINGS, p.new);
        cb(CS.settings);
      }).subscribe();
    return function () { try { db().removeChannel(ch); } catch (e) { } };
  }

  /* ------------------------------------------------------------------
     14) واتساب / تليجرام (الوسيط والمطور)
     ------------------------------------------------------------------ */
  function waUrl(text) { return CONTACT.whatsappUrl + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function tgUrl(text) { return CONTACT.telegramUrl + (text ? '?text=' + encodeURIComponent(text) : ''); }

  /* تطبيع رقم هاتف (افتراضي السودان 249) */
  function normalizePhone(p) {
    var d = String(p || '').replace(/[^\d]/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '249' + d.slice(1);
    return d;
  }
  function waUrlTo(phone, text) {
    var n = normalizePhone(phone);
    return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  function openChannel(channel, text) {
    var url = channel === 'telegram' ? tgUrl(text) : waUrl(text);
    var w = window.open(url, '_blank', 'noopener');
    if (!w) location.href = url;
  }

  /* رسائل منسقة جاهزة (كلها عربية مع الأسماء الرسمية) */
  var MSG = {
    booking: function (b, teacher) {
      var d = b.details || {};
      var lines = [
        'طلب حجز جديد — ' + BRAND.platform,
        '━━━━━━━━━━━━',
        'كود الحجز: ' + b.code,
        'الطالب: ' + (b.student_name || (state.profile && state.profile.full_name) || ''),
        'الأستاذ: ' + (b.teacher_name || (teacher && teacher.full_name) || ''),
        'المادة: ' + (b.subject || '—'),
        'نوع الدرس: ' + b.lesson_type,
        'عدد الحصص: ' + b.sessions_count,
        'الإجمالي: ' + fmtMoney(b.total_price)
      ];
      if (d.studentLocation) lines.push('موقع الطالب: ' + d.studentLocation);
      if (d.notes) lines.push('ملاحظات: ' + d.notes);
      lines.push('━━━━━━━━━━━━', 'أرجو تأكيد الحجز. شكراً');
      return lines.join('\n');
    },
    seat: function (b, s) {
      return [
        'حجز مقعد في حصة جماعية — ' + BRAND.platform,
        'الحصة: ' + s.title,
        'المادة: ' + s.subject + ' — ' + s.stage,
        'الأستاذ: ' + s.teacher_name,
        'السعر: ' + fmtMoney(s.price_per_seat),
        b && b.code ? 'كود الحجز: ' + b.code : '',
        'أرجو تأكيد المقعد. شكراً'
      ].filter(Boolean).join('\n');
    },
    customTeacher: function (f) {
      return [
        'طلب أستاذ مخصص — ' + BRAND.platform,
        '━━━━━━━━━━━━',
        'الاسم: ' + (f.name || ''),
        'المرحلة: ' + (f.stage || ''),
        'المادة: ' + (f.subject || ''),
        'المدينة: ' + (f.city || ''),
        'نوع الدرس: ' + (f.mode || ''),
        f.notes ? 'ملاحظات: ' + f.notes : '',
        '━━━━━━━━━━━━',
        'أرجو ترشيح أستاذ مناسب. شكراً'
      ].filter(Boolean).join('\n');
    },
    verification: function (profile, teacher) {
      return [
        'طلب توثيق حساب أستاذ — ' + BRAND.teacher,
        '━━━━━━━━━━━━',
        'الاسم: ' + (profile.full_name || ''),
        'البريد: ' + ((state.user && state.user.email) || ''),
        'المدينة: ' + (profile.city || ''),
        'المواد: ' + ((teacher && teacher.subjects || []).join('، ') || '—'),
        'المراحل: ' + ((teacher && teacher.stages || []).join('، ') || '—'),
        'مكان العمل: ' + ((teacher && teacher.workplace) || '—'),
        '━━━━━━━━━━━━',
        'أرجو مراجعة ملفي وتوثيقه وإظهاره في المنصة. شكراً'
      ].join('\n');
    },
    adminToStudent: function (b) {
      return [
        'مرحباً ' + (b.student_name || '') + '،',
        'تحديث بخصوص حجزك رقم ' + b.code + ' في ' + BRAND.platform + ':',
        'الحالة: ' + (LABELS.bookingStatus[b.status] || b.status),
        b.admin_note ? 'ملاحظة الوسيط: ' + b.admin_note : '',
        'شكراً لثقتك بنا.'
      ].filter(Boolean).join('\n');
    }
  };

  /* ------------------------------------------------------------------
     15) روابط المشاركة (مسارات نسبية تعمل على GitHub Pages)
     ------------------------------------------------------------------ */
  function baseUrl() {
    return new URL('./index.html', location.href).href.split('#')[0];
  }
  function teacherUrl(id) { return baseUrl() + '#teacher=' + encodeURIComponent(id); }
  function sessionUrl(id) { return baseUrl() + '#session=' + encodeURIComponent(id); }
  function parseHash() {
    var h = location.hash.replace(/^#/, '');
    var out = {};
    h.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      if (i === -1) { out[kv] = true; return; }
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return out;
  }

  /* ------------------------------------------------------------------
     16) الكائن العام
     ------------------------------------------------------------------ */
  CS = {
    // بيانات ثابتة
    BRAND: BRAND, CONTACT: CONTACT, STAGES: STAGES, SUBJECTS: SUBJECTS, L: LABELS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, settings: Object.assign({}, DEFAULT_SETTINGS),
    state: state,
    configured: configured,
    // عميل وأدوات
    db: db, must: must, icon: icon, $: $, $$: $$, esc: esc, ltr: ltr,
    brandHTML: brandHTML, studentPortalHTML: studentPortalHTML, teacherPortalHTML: teacherPortalHTML,
    initials: initials, debounce: debounce, fmtNumber: fmtNumber, fmtMoney: fmtMoney, fmtDate: fmtDate,
    toLocalInput: toLocalInput, fromLocalInput: fromLocalInput,
    toast: toast, copyText: copyText, share: share, errMsg: errMsg,
    // ثيم
    getTheme: getTheme, setTheme: setTheme, toggleTheme: toggleTheme, initTheme: initTheme,
    // مصادقة
    getSession: getSession, refreshAuth: refreshAuth, signUp: signUp, signIn: signIn, signOut: signOut,
    resetPassword: resetPassword, updatePassword: updatePassword, onAuth: onAuth, checkAdmin: checkAdmin,
    saveProfile: saveProfile, saveTeacherProfile: saveTeacherProfile,
    // إعدادات وأسعار
    loadSettings: loadSettings, computeCommission: computeCommission,
    emptyPricing: emptyPricing, priceFor: priceFor, minPrice: minPrice, supportsMode: supportsMode,
    lessonLabel: lessonLabel, calcCost: calcCost,
    // بيانات
    fetchTeachers: fetchTeachers, fetchTeacher: fetchTeacher, filterTeachers: filterTeachers,
    createBooking: createBooking, fetchMyBookings: fetchMyBookings, cancelMyBooking: cancelMyBooking,
    subscribeMyBookings: subscribeMyBookings,
    fetchFavoriteIds: fetchFavoriteIds, addFavorite: addFavorite, removeFavorite: removeFavorite,
    fetchGroupSessions: fetchGroupSessions, reserveSeat: reserveSeat,
    subscribeGroupSessions: subscribeGroupSessions, subscribeSettings: subscribeSettings,
    // تواصل
    waUrl: waUrl, tgUrl: tgUrl, waUrlTo: waUrlTo, normalizePhone: normalizePhone, openChannel: openChannel, MSG: MSG,
    // روابط
    teacherUrl: teacherUrl, sessionUrl: sessionUrl, parseHash: parseHash
  };

  window.CS = CS;
  CS.initTheme();
})();
