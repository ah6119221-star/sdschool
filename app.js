/* app.js */
(function () {
  'use strict';
  window.__CS_APP_STARTED = true;

  var $ = CS.$, $$ = CS.$$, esc = CS.esc, icon = CS.icon, L = CS.L;

  /* =================================================================
     الحالة العامة
     ================================================================= */
  var S = {
    view: 'home', profileId: null,
    teachers: [], teachersLoaded: false, teachersError: '',
    sessions: [], sessionsLoaded: false,
    favs: new Set(), bookings: [], bookingsLoaded: false,
    filters: { q: '', stage: '', city: '', gender: '', mode: '', availableOnly: false },
    authMode: 'login', authRole: 'student', pending: null, recovery: false,
    tab: { student: 'data', teacher: 'profile' },
    unsubBookings: null, unsubSessions: null, unsubSettings: null,
    lastBooking: null, lastSeat: null
  };

  /* =================================================================
     أدوات مساعدة
     ================================================================= */
  function loader() { return '<div class="loader"><span class="spinner"></span></div>'; }
  function emptyBox(msg, ic) { return '<div class="empty">' + icon(ic || 'inbox') + '<div>' + esc(msg) + '</div></div>'; }
  function avatar(name, cls) { return '<div class="avatar ' + (cls || '') + '" aria-hidden="true">' + esc(CS.initials(name)) + '</div>'; }
  function tick() { return '<span class="verified-tick" title="موثّق">' + icon('verified') + '</span>'; }
  function availBadge(st) { st = st || 'available'; return '<span class="avail ' + st + '"><span class="dot"></span>' + esc(L.availability[st] || st) + '</span>'; }
  function stars(r) { return '<span class="stars">' + icon('star', 'fill') + '<span class="num">' + Number(r || 0).toFixed(1) + '</span></span>'; }
  function pills(arr, cls, max) {
    arr = arr || [];
    var shown = max ? arr.slice(0, max) : arr;
    var html = shown.map(function (x) { return '<span class="pill ' + (cls || '') + '">' + esc(x) + '</span>'; }).join('');
    if (max && arr.length > max) html += '<span class="pill neutral">+' + (arr.length - max) + '</span>';
    return '<div class="pill-list">' + html + '</div>';
  }
  function me() { return CS.state.profile; }
  function myRole() { return CS.state.profile ? CS.state.profile.role : null; }
  function loggedIn() { return !!CS.state.user; }
  function canFav() { return loggedIn() && myRole() !== 'teacher'; }
  function findTeacher(id) { return S.teachers.find(function (t) { return t.user_id === id; }); }
  function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  function checkedVal(form, name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  function checkedVals(form, name) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.value; }); }
  function num(v) { return Math.max(0, Number(v) || 0); }
  function field(label, inner, hint) { return '<div class="field"><label>' + label + '</label>' + inner + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>'; }
  function inp(id, v, type, attrs) { return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(v == null ? '' : v) + '" ' + (attrs || '') + '>'; }
  function sel(id, options, value, attrs) {
    return '<select id="' + id + '" ' + (attrs || '') + '>' + options.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('') + '</select>';
  }
  /* items: [value, label, small, disabled, iconHtml] */
  function optRadios(name, items, value, cols) {
    return '<div class="opt-grid ' + (cols || '') + '">' + items.map(function (i) {
      return '<label class="opt"><input type="radio" name="' + name + '" value="' + esc(i[0]) + '"' + (String(i[0]) === String(value) ? ' checked' : '') + (i[3] ? ' disabled' : '') + '><span class="opt-body">' + (i[4] || '') + esc(i[1]) + (i[2] ? '<small>' + esc(i[2]) + '</small>' : '') + '</span></label>';
    }).join('') + '</div>';
  }
  function optChecks(name, items, selected, cols) {
    return '<div class="opt-grid ' + (cols || '') + '">' + items.map(function (i) {
      return '<label class="opt"><input type="checkbox" name="' + name + '" value="' + esc(i) + '"' + (selected.indexOf(i) > -1 ? ' checked' : '') + '><span class="opt-body">' + esc(i) + '</span></label>';
    }).join('') + '</div>';
  }

  /* تشغيل إجراء غير متزامن مع حالة تحميل على الزر */
  async function run(btn, fn) {
    var label;
    if (btn) { label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
    try { return await fn(); }
    catch (e) { console.error(e); CS.toast(CS.errMsg(e), 'error', 4500); }
    finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = label; } }
  }

  /* =================================================================
     النافذة المنبثقة (Modal)
     ================================================================= */
  function openModal(titleHtml, body) {
    var m = $('#modal');
    m.innerHTML = '<div class="modal-header"><h2>' + titleHtml + '</h2><button class="icon-btn" data-action="close-modal" type="button" aria-label="إغلاق">' + icon('close') + '</button></div>' + body;
    $('#modal-backdrop').classList.add('open');
    document.body.style.overflow = 'hidden';
    m.scrollTop = 0;
  }
  function closeModal() {
    $('#modal-backdrop').classList.remove('open');
    $('#modal').innerHTML = '';
    document.body.style.overflow = '';
  }

  /* =================================================================
     الشريط العلوي: الإعلان + قائمة المستخدم
     ================================================================= */
  function renderAnnounce() {
    var s = CS.settings, el = $('#announce');
    if (s && s.announcement_enabled && s.announcement_text) { el.textContent = s.announcement_text; el.classList.remove('hidden'); }
    else { el.classList.add('hidden'); el.textContent = ''; }
  }

  function renderUserArea() {
    var el = $('#user-area'), p = me();
    if (!loggedIn()) {
      el.innerHTML = '<button class="btn btn-primary btn-sm" data-action="go-auth" type="button">' + icon('login') + ' دخول</button>';
      return;
    }
    var name = (p && p.full_name) || 'حسابي';
    el.innerHTML =
      '<div class="user-menu">' +
        '<button class="user-trigger" data-action="toggle-user-menu" type="button" aria-haspopup="true">' + avatar(name) + '<span class="uname truncate">' + esc(name.split(' ')[0]) + '</span></button>' +
        '<div class="user-dropdown" id="user-dd">' +
          '<div class="dd-head"><b>' + esc(name) + '</b><div class="muted xs" dir="ltr" style="text-align:right">' + esc(CS.state.user.email || '') + '</div></div>' +
          '<button data-action="go" data-view="me" type="button">' + icon('user') + ' ملفي الشخصي</button>' +
          '<button class="danger" data-action="logout" type="button">' + icon('logout') + ' تسجيل الخروج</button>' +
        '</div>' +
      '</div>';
  }

  /* =================================================================
     بطاقات مشتركة
     ================================================================= */
  function ctaCard() {
    return '<div class="card cta-card mt-16">' +
      '<h3>' + icon('search') + ' لم تجد أستاذك؟</h3>' +
      '<p class="muted" style="margin:0">اطلب أستاذاً مخصصاً حسب مادتك ومرحلتك ومدينتك، وسيرشّح لك الوسيط الأنسب بسرعة.</p>' +
      '<button class="btn btn-primary" data-action="custom-request" type="button">' + icon('whatsapp') + ' اطلب أستاذاً مخصصاً</button>' +
    '</div>';
  }

  function channelPicker() {
    return '<div class="field" style="margin:0 0 12px"><label>إرسال الطلب للوسيط عبر</label>' +
      optRadios('channel', [['whatsapp', 'واتساب', '', false, icon('whatsapp')], ['telegram', 'تليجرام', '', false, icon('telegram')]], 'whatsapp') + '</div>';
  }
  function pickedChannel() { var r = $('#modal input[name="channel"]:checked'); return r ? r.value : 'whatsapp'; }

  function teacherCard(t) {
    var price = CS.minPrice(t.pricing);
    var fav = canFav() ? '<button class="icon-btn fav-btn ' + (S.favs.has(t.user_id) ? 'active' : '') + '" data-action="fav" data-id="' + t.user_id + '" type="button" aria-label="المفضلة">' + icon('heart') + '</button>' : '';
    var unavailable = t.availability_status === 'unavailable';
    return '<article class="card hover t-card">' + fav +
      '<div class="t-head" data-action="open-teacher" data-id="' + t.user_id + '" style="cursor:pointer">' + avatar(t.full_name) +
        '<div class="grow"><div class="t-name">' + esc(t.full_name) + (t.verified ? ' ' + tick() : '') + '</div>' +
        '<div class="t-headline">' + esc(t.headline || '') + '</div>' +
        '<div class="mt-8">' + availBadge(t.availability_status) + '</div></div></div>' +
      '<div class="t-meta">' +
        (t.city ? '<span>' + icon('pin') + esc(t.city) + '</span>' : '') +
        '<span>' + stars(t.rating) + '</span>' +
        '<span>' + icon('check') + (t.completed_sessions || 0) + ' حصة</span>' +
        (t.gender ? '<span>' + esc(t.gender) + '</span>' : '') +
      '</div>' +
      pills(t.subjects, '', 4) +
      '<div class="t-foot">' +
        '<div class="t-price">ابتداءً من<b>' + (price ? CS.fmtMoney(price) : 'حسب الاتفاق') + '</b></div>' +
        '<div class="flex gap-8">' +
          '<button class="btn btn-primary btn-sm" data-action="book" data-id="' + t.user_id + '" type="button"' + (unavailable ? ' disabled' : '') + '>' + (unavailable ? 'غير متاح' : 'احجز') + '</button>' +
        '</div>' +
      '</div></article>';
  }

  function sessionCard(s) {
    var total = Math.max(0, Number(s.total_seats) || 0), booked = Math.min(total, Number(s.booked_seats) || 0), left = total - booked;
    var pct = total ? Math.round(booked / total * 100) : 100;
    var isFull = s.status === 'full' || left <= 0;
    var cls = isFull ? 'full' : (total && left / total <= 0.25 ? 'low' : '');
    var modeLabel = L.modes[s.mode] || s.mode || '';
    return '<article class="card session-card" id="session-' + s.id + '">' +
      '<div class="s-top"><div><div class="s-title">' + esc(s.title) + '</div><div class="muted small">' + esc(s.subject) + (s.stage ? ' — ' + esc(s.stage) : '') + '</div></div>' +
        '<span class="status-pill s-' + (isFull ? 'full' : 'open') + '">' + (isFull ? 'اكتملت' : 'مفتوحة') + '</span></div>' +
      '<div class="s-meta">' +
        (s.teacher_name ? '<span>' + icon('user') + esc(s.teacher_name) + '</span>' : '') +
        '<span>' + icon('calendar') + (s.date_time ? CS.fmtDate(s.date_time, true) : 'يُحدد لاحقاً') + '</span>' +
        '<span>' + icon(s.mode === 'online' ? 'video' : 'pin') + esc(modeLabel) + (s.location_or_app ? ' — ' + esc(s.location_or_app) : '') + '</span>' +
        '<span>' + icon('wallet') + CS.fmtMoney(s.price_per_seat) + ' / مقعد</span>' +
      '</div>' +
      '<div class="progress ' + cls + '" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + booked + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="seats-text"><span>' + (isFull ? 'اكتملت جميع المقاعد' : 'المقاعد المتبقية: <b>' + left + '</b> من ' + total) + '</span><span>' + pct + '%</span></div>' +
      '<div class="s-actions">' +
        '<button class="btn ' + (isFull ? 'btn-outline' : 'btn-primary') + '" data-action="reserve" data-id="' + s.id + '" type="button"' + (isFull ? ' disabled' : '') + '>' + (isFull ? 'اكتملت المقاعد' : icon('check') + ' احجز مقعدك') + '</button>' +
        '<button class="icon-btn" style="width:46px;height:46px" data-action="share-session" data-id="' + s.id + '" type="button" aria-label="مشاركة الحصة" title="مشاركة">' + icon('share') + '</button>' +
      '</div></article>';
  }

  function pv(v) { v = Number(v) || 0; return v > 0 ? CS.fmtMoney(v) : '<span class="muted">—</span>'; }
  function priceTable(pr) {
    pr = pr || {};
    var ap = (pr.online && pr.online.apps) || {};
    var rows = [['أونلاين — تليجرام', ap.telegram], ['أونلاين — جوجل ميت', ap.meet], ['حضوري — عند الأستاذ', pr.atTeacher], ['حضوري — عند الطالب', pr.atStudent]];
    return '<div style="overflow-x:auto"><table class="price-table"><thead><tr><th>نوع الدرس</th><th>فردي</th><th>مجموعة</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="price">' + pv(r[1] && r[1].individual) + '</td><td class="price">' + pv(r[1] && r[1].group) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="hint xs muted mt-8">الأسعار للحصة الواحدة.</div>';
  }

  /* =================================================================
     الصفحة الرئيسية
     ================================================================= */
  function renderHome() {
    var el = $('#view-home');
    var tCount = S.teachers.length;
    var vCount = S.teachers.filter(function (t) { return t.verified; }).length;
    var sOpen = S.sessions.filter(function (s) { return s.status === 'open'; }).length;
    var featured = S.teachers.slice(0, 3);
    var upcoming = S.sessions.filter(function (s) { return s.status === 'open'; }).slice(0, 2);

    el.innerHTML =
      '<section class="hero">' +
        '<span class="badge badge-verified">' + icon('shield') + ' وسيط موثوق بين الطالب والأستاذ</span>' +
        '<h1 class="mt-8">' + CS.brandHTML() + '<br>دروس خصوصية موثّقة تصلك أينما كنت</h1>' +
        '<p>أساتذة للمراحل الابتدائية والمتوسطة والثانوية — أونلاين أو حضوري، فردي أو في مجموعات. احجز بضغطة وسيتابع الوسيط حجزك حتى بدء الدرس.</p>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-primary btn-lg" data-action="go" data-view="market" type="button">' + icon('search') + ' تصفّح الأساتذة</button>' +
          '<button class="link-btn" data-action="go" data-view="sessions" type="button">أو تصفّح الحصص الجماعية ' + icon('back') + '</button>' +
        '</div>' +
        '<div class="hero-stats">' +
          '<div><b>' + tCount + '</b><span>أستاذ</span></div>' +
          '<div><b>' + vCount + '</b><span>موثّق</span></div>' +
          '<div><b>' + sOpen + '</b><span>حصة مفتوحة</span></div>' +
        '</div>' +
      '</section>' +

      '<div class="section"><div class="portals">' +
        '<div class="card hover portal" data-action="go" data-view="student"><div class="p-ic">' + icon('graduation') + '</div><div class="grow"><h3 style="margin:0"><span dir="ltr" class="ltr">73 Cipher student</span></h3><div class="muted small">بوابة الطلاب: حجوزاتك المباشرة وأساتذتك المفضلون</div></div>' + icon('back') + '</div>' +
        '<div class="card hover portal" data-action="go" data-view="teacher"><div class="p-ic">' + icon('briefcase') + '</div><div class="grow"><h3 style="margin:0"><span dir="ltr" class="ltr">cipher 73 teacher</span></h3><div class="muted small">بوابة الأساتذة: ملفك وأسعارك وتوفرك وتوثيقك</div></div>' + icon('back') + '</div>' +
      '</div></div>' +

      '<div class="section"><div class="section-title"><h2>' + icon('star') + ' أساتذة مميزون</h2><button class="link-btn" data-action="go" data-view="market" type="button">عرض الكل</button></div>' +
        (S.teachersLoaded
          ? (featured.length ? '<div class="grid">' + featured.map(teacherCard).join('') + '</div>' : emptyBox(S.teachersError || 'لا يوجد أساتذة ظاهرون حالياً، عُد قريباً.', 'users'))
          : '<div class="grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>') +
      '</div>' +

      (upcoming.length ? '<div class="section"><div class="section-title"><h2>' + icon('calendar') + ' حصص جماعية قريبة</h2><button class="link-btn" data-action="go" data-view="sessions" type="button">عرض الكل</button></div><div class="grid">' + upcoming.map(sessionCard).join('') + '</div></div>' : '') +
      ctaCard();
  }

  /* =================================================================
     سوق الأساتذة + الفلاتر الفورية
     ================================================================= */
  function renderMarket() {
    var el = $('#view-market'), f = S.filters;
    var cities = Array.from(new Set(S.teachers.map(function (t) { return String(t.city || '').trim(); }).filter(Boolean))).sort();
    el.innerHTML =
      '<div class="section-title mt-16"><h2>' + icon('users') + ' سوق الأساتذة</h2></div>' +
      '<div class="card filters" id="filters">' +
        '<div class="input-icon search">' + icon('search') + '<input type="search" id="f-q" placeholder="ابحث بالاسم أو المادة أو المدينة" value="' + esc(f.q) + '"></div>' +
        '<div class="filters-row">' +
          sel('f-stage', [['', 'كل المراحل']].concat(CS.STAGES), f.stage) +
          sel('f-city', [['', 'كل المدن']].concat(cities), f.city) +
          sel('f-gender', [['', 'أستاذ / أستاذة'], ['أستاذ', 'أستاذ'], ['أستاذة', 'أستاذة']], f.gender) +
          sel('f-mode', [['', 'أونلاين / حضوري'], ['online', 'أونلاين'], ['onsite', 'حضوري']], f.mode) +
        '</div>' +
        '<label class="switch"><input type="checkbox" id="f-avail"' + (f.availableOnly ? ' checked' : '') + '><span class="track"></span><span>المتاحون الآن فقط</span></label>' +
      '</div>' +
      '<div class="results-meta"><span id="f-count"></span><button class="link-btn" data-action="reset-filters" type="button">مسح الفلاتر</button></div>' +
      '<div class="grid" id="t-grid"></div>' + ctaCard();
    renderTeacherGrid();
  }

  function renderTeacherGrid() {
    var grid = $('#t-grid'); if (!grid) return;
    if (!S.teachersLoaded) { grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>'; return; }
    var list = CS.filterTeachers(S.teachers, S.filters);
    $('#f-count').textContent = list.length + ' أستاذ';
    grid.innerHTML = list.length ? list.map(teacherCard).join('') : '<div style="grid-column:1/-1">' + emptyBox(S.teachersError || 'لا توجد نتائج مطابقة، جرّب تغيير الفلاتر.', 'search') + '</div>';
  }

  function readFilters() {
    S.filters = {
      q: val('f-q'), stage: val('f-stage'), city: val('f-city'), gender: val('f-gender'), mode: val('f-mode'),
      availableOnly: !!($('#f-avail') && $('#f-avail').checked)
    };
    renderTeacherGrid();
  }

  /* =================================================================
     الملف الشخصي العام للأستاذ (بأسلوب LinkedIn)
     ================================================================= */
  async function renderProfile(id) {
    var el = $('#view-profile');
    el.innerHTML = loader();
    var t = findTeacher(id);
    if (!t) { try { t = await CS.fetchTeacher(id); } catch (e) { } }
    if (S.view !== 'profile' || S.profileId !== id) return;
    var back = '<button class="btn btn-ghost btn-sm mt-16 mb-8" data-action="back" type="button">' + icon('back') + ' رجوع</button>';
    if (!t) { el.innerHTML = back + emptyBox('هذا الملف غير متاح أو غير ظاهر حالياً.', 'user'); return; }
    document.title = t.full_name + ' — cipher school';
    var unavailable = t.availability_status === 'unavailable';
    var fav = canFav() ? '<button class="icon-btn fav-btn ' + (S.favs.has(t.user_id) ? 'active' : '') + '" style="position:static" data-action="fav" data-id="' + t.user_id + '" type="button" aria-label="المفضلة">' + icon('heart') + '</button>' : '';
    var bookBtn = '<button class="btn btn-primary" data-action="book" data-id="' + t.user_id + '" type="button"' + (unavailable ? ' disabled' : '') + '>' + icon('calendar') + (unavailable ? ' غير متاح حالياً' : ' حجز حصة') + '</button>';

    el.innerHTML = back +
      '<div class="profile-layout"><div>' +
        '<div class="card profile">' +
          '<div class="profile-cover"></div>' +
          '<div class="profile-head">' +
            '<div class="p-top">' + avatar(t.full_name, 'avatar-xl') + fav + '</div>' +
            '<div class="profile-name">' + esc(t.full_name) + (t.verified ? ' ' + tick() + '<span class="badge badge-verified">موثّق</span>' : '') + '</div>' +
            '<div class="profile-headline">' + esc(t.headline || (t.gender || 'أستاذ')) + '</div>' +
            '<div class="profile-meta">' +
              ((t.city || t.neighborhood) ? '<span>' + icon('pin') + esc([t.neighborhood, t.city].filter(Boolean).join('، ')) + '</span>' : '') +
              (t.workplace ? '<span>' + icon('briefcase') + esc(t.workplace) + '</span>' : '') +
              '<span>' + availBadge(t.availability_status) + '</span>' +
            '</div>' +
            '<div class="profile-actions">' + bookBtn +
              '<button class="icon-btn" style="width:44px;height:44px" data-action="share-teacher" data-id="' + t.user_id + '" type="button" aria-label="مشاركة رابط الملف" title="مشاركة رابط الملف">' + icon('share') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="profile-stats">' +
            '<div><b>' + stars(t.rating) + '</b><span>التقييم</span></div>' +
            '<div><b>' + (t.completed_sessions || 0) + '</b><span>حصة مكتملة</span></div>' +
            '<div><b>' + (t.subjects || []).length + '</b><span>مادة</span></div>' +
          '</div>' +
        '</div>' +

        (t.cv ? '<div class="card profile-section mt-16"><h3>' + icon('book') + ' السيرة الذاتية</h3><div class="about">' + esc(t.cv) + '</div></div>' : '') +

        '<div class="card profile-section mt-16"><h3>' + icon('briefcase') + ' الخبرة والمؤهلات</h3><div class="info-list">' +
          (t.workplace ? '<div class="info-item"><div class="ii">' + icon('briefcase') + '</div><div><small>مكان العمل</small>' + esc(t.workplace) + '</div></div>' : '') +
          (t.experience ? '<div class="info-item"><div class="ii">' + icon('clock') + '</div><div><small>الخبرة</small>' + esc(t.experience) + '</div></div>' : '') +
          (t.qualification ? '<div class="info-item"><div class="ii">' + icon('graduation') + '</div><div><small>المؤهل</small>' + esc(t.qualification) + '</div></div>' : '') +
          (!t.workplace && !t.experience && !t.qualification ? '<div class="muted">لم تتم إضافة بيانات بعد.</div>' : '') +
        '</div></div>' +

        '<div class="card profile-section mt-16"><h3>' + icon('graduation') + ' المراحل والمواد</h3>' +
          '<div class="small muted mb-8">المراحل</div>' + pills(t.stages) +
          '<div class="small muted mt-12 mb-8">المواد</div>' + pills(t.subjects, 'neutral') +
          (t.availability_text ? '<div class="small muted mt-12 mb-8">أوقات التوفر</div><div>' + icon('clock') + ' ' + esc(t.availability_text) + '</div>' : '') +
        '</div>' +
      '</div>' +

      '<aside class="side"><div class="card mt-16" style="margin-top:0"><div class="card-title">' + icon('wallet') + ' جدول الأسعار</div>' + priceTable(t.pricing) +
'</div></aside></div>';
  }

  /* =================================================================
     الحصص الجماعية
     ================================================================= */
  function renderSessions(highlightId) {
    var el = $('#view-sessions');
    var open = S.sessions;
    el.innerHTML =
      '<div class="section-title mt-16"><h2>' + icon('calendar') + ' الحصص الجماعية المتاحة <span class="badge">مقاعد محدودة</span></h2></div>' +
      (S.sessionsLoaded
        ? (open.length ? '<div class="grid">' + open.map(sessionCard).join('') + '</div>' : emptyBox('لا توجد حصص جماعية حالياً، تابعنا قريباً.', 'calendar'))
        : '<div class="grid"><div class="skeleton"></div><div class="skeleton"></div></div>') +
      ctaCard();
    if (highlightId) {
      var c = document.getElementById('session-' + highlightId);
      if (c) { c.style.borderColor = 'var(--primary)'; c.style.boxShadow = '0 0 0 3px var(--primary-soft)'; setTimeout(function () { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100); }
    }
  }

  /* =================================================================
     المصادقة
     ================================================================= */
  function genderOptions(role) { return role === 'teacher' ? ['أستاذ', 'أستاذة'] : ['طالب', 'طالبة']; }

  function renderAuth() {
    var el = $('#view-auth');
    var mode = S.recovery ? 'recovery' : S.authMode, role = S.authRole;
    var titles = { login: 'تسجيل الدخول', signup: 'إنشاء حساب جديد', forgot: 'استعادة كلمة المرور', recovery: 'تعيين كلمة مرور جديدة' };
    var head =
      '<div class="auth-logo"><div class="brand-logo" dir="ltr">c<sup>73</sup></div><h2 style="margin-bottom:2px">' + titles[mode] + '</h2>' +
      '<div class="muted small" id="auth-portal">' + (role === 'teacher' ? CS.teacherPortalHTML() : CS.studentPortalHTML()) + '</div></div>';
    var seg = (mode === 'login' || mode === 'signup')
      ? '<div class="seg mb-16"><button type="button" class="' + (mode === 'login' ? 'active' : '') + '" data-action="auth-mode" data-mode="login">دخول</button><button type="button" class="' + (mode === 'signup' ? 'active' : '') + '" data-action="auth-mode" data-mode="signup">حساب جديد</button></div>' : '';
    var body = '';

    if (mode === 'login') {
      body =
        '<form id="login-form" novalidate>' +
          '<div id="auth-error"></div>' +
          field('البريد الإلكتروني', '<div class="input-icon">' + icon('mail') + inp('li-email', '', 'email', 'dir="ltr" autocomplete="email" required placeholder="name@example.com"') + '</div>') +
          field('كلمة المرور', '<div class="input-icon">' + icon('lock') + inp('li-pass', '', 'password', 'dir="ltr" autocomplete="current-password" required placeholder="••••••••"') + '</div>') +
          '<button class="btn btn-primary btn-block" type="submit">' + icon('login') + ' دخول</button>' +
          '<div class="center mt-12"><button class="link-btn small" type="button" data-action="auth-mode" data-mode="forgot">نسيت كلمة المرور؟</button></div>' +
        '</form>';
    } else if (mode === 'signup') {
      body =
        '<form id="signup-form" novalidate>' +
          '<div id="auth-error"></div>' +
          '<div class="field"><label>نوع الحساب</label><div class="seg" id="su-role"><button type="button" class="' + (role === 'student' ? 'active' : '') + '" data-action="auth-role" data-role="student">طالب / ولي أمر</button><button type="button" class="' + (role === 'teacher' ? 'active' : '') + '" data-action="auth-role" data-role="teacher">أستاذ</button></div></div>' +
          field('الاسم الكامل', inp('su-name', '', 'text', 'autocomplete="name" required placeholder="الاسم الثلاثي"')) +
          field('الصفة', sel('su-gender', genderOptions(role), '')) +
          field('البريد الإلكتروني', inp('su-email', '', 'email', 'dir="ltr" autocomplete="email" required placeholder="name@example.com"')) +
          field('رقم الهاتف', inp('su-phone', '', 'tel', 'dir="ltr" autocomplete="tel" required placeholder="09XXXXXXXX"'), 'رقمك خاص ومحمي ولا يظهر للعامة أبداً.') +
          field('المدينة', inp('su-city', '', 'text', 'placeholder="مثال: الخرطوم"')) +
          '<div id="su-stage-box" class="' + (role === 'teacher' ? 'hidden' : '') + '">' + field('المرحلة الدراسية', sel('su-stage', [['', 'اختر المرحلة']].concat(CS.STAGES), '')) + '</div>' +
          field('كلمة المرور', inp('su-pass', '', 'password', 'dir="ltr" autocomplete="new-password" required minlength="6" placeholder="6 أحرف على الأقل"')) +
          field('تأكيد كلمة المرور', inp('su-pass2', '', 'password', 'dir="ltr" autocomplete="new-password" required placeholder="أعد كتابتها"')) +
          '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' إنشاء الحساب</button>' +
        '</form>';
    } else if (mode === 'forgot') {
      body =
        '<form id="forgot-form" novalidate>' +
          '<div id="auth-error"></div>' +
          '<p class="muted small">أدخل بريدك الإلكتروني وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p>' +
          field('البريد الإلكتروني', inp('fp-email', '', 'email', 'dir="ltr" autocomplete="email" required placeholder="name@example.com"')) +
          '<button class="btn btn-primary btn-block" type="submit">' + icon('send') + ' إرسال الرابط</button>' +
          '<div class="center mt-12"><button class="link-btn small" type="button" data-action="auth-mode" data-mode="login">العودة لتسجيل الدخول</button></div>' +
        '</form>';
    } else {
      body =
        '<form id="recover-form" novalidate>' +
          '<div id="auth-error"></div>' +
          field('كلمة المرور الجديدة', inp('rc-pass', '', 'password', 'dir="ltr" autocomplete="new-password" required minlength="6"')) +
          field('تأكيد كلمة المرور', inp('rc-pass2', '', 'password', 'dir="ltr" autocomplete="new-password" required')) +
          '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' حفظ كلمة المرور</button>' +
        '</form>';
    }
    el.innerHTML = '<div class="auth-wrap"><div class="card auth-card">' + head + seg + body + '</div></div>';
  }

  function authError(msg, ok) {
    var b = $('#auth-error'); if (!b) return;
    b.innerHTML = msg ? '<div class="' + (ok ? 'form-ok' : 'form-error') + '">' + esc(msg) + '</div>' : '';
  }

  async function afterLogin() {
    await onUserChanged();
    var p = S.pending; S.pending = null;
    if (p && p.type === 'book') { location.hash = '#teacher=' + p.id; setTimeout(function () { openBooking(p.id); }, 300); }
    else if (p && p.type === 'seat') { location.hash = '#session=' + p.id; setTimeout(function () { openSeat(p.id); }, 300); }
    else { var h = '#view=me'; if (location.hash === h) route(); else location.hash = h; }
  }

  /* =================================================================
     بوابة الطالب — 73 Cipher student
     ================================================================= */
  function headerCard(p, kind) {
    var portal = kind === 'teacher' ? CS.teacherPortalHTML() : CS.studentPortalHTML();
    return '<div class="card profile mt-16"><div class="profile-cover" style="height:96px"></div><div class="profile-head">' +
      '<div class="p-top">' + avatar(p.full_name, 'avatar-xl') + '</div>' +
      '<div class="profile-name">' + esc(p.full_name || 'مستخدم جديد') + (kind === 'teacher' && S.teacherRow && S.teacherRow.verified ? ' ' + tick() : '') + '</div>' +
      '<div class="profile-headline">' + esc(p.headline || '') + '</div>' +
      '<div class="profile-meta"><span>' + portal + '</span>' + (p.city ? '<span>' + icon('pin') + esc(p.city) + '</span>' : '') + '<span class="badge">' + esc(L.roles[p.role] || p.role) + '</span></div>' +
    '</div></div>';
  }

  function tabsBar(group, items, active) {
    return '<div class="tabs mt-16">' + items.map(function (i) {
      return '<button class="tab ' + (i[0] === active ? 'active' : '') + '" data-action="tab" data-group="' + group + '" data-tab="' + i[0] + '" type="button">' + i[1] + '</button>';
    }).join('') + '</div>';
  }

  function renderStudent() {
    var el = $('#view-student'), p = me();
    if (!p) { el.innerHTML = noProfileBox(); return; }
    var active = S.tab.student;
    var activeCount = S.bookings.filter(function (b) { return b.status !== 'cancelled' && b.status !== 'completed'; }).length;
    el.innerHTML = headerCard(p, 'student') +
      tabsBar('student', [['data', icon('user') + ' بياناتي'], ['bookings', icon('calendar') + ' حجوزاتي المباشرة' + (activeCount ? ' (' + activeCount + ')' : '')], ['favs', icon('heart') + ' الأساتذة المفضلون']], active) +
      '<div class="tab-panel ' + (active === 'data' ? 'active' : '') + '" id="tp-student-data">' + studentForm(p) + '</div>' +
      '<div class="tab-panel ' + (active === 'bookings' ? 'active' : '') + '" id="tp-student-bookings"></div>' +
      '<div class="tab-panel ' + (active === 'favs' ? 'active' : '') + '" id="tp-student-favs"></div>';
    renderStudentBookings();
    renderStudentFavs();
  }

  function studentForm(p) {
    return '<form class="card" id="student-form" novalidate>' +
      '<div class="grid-2">' +
        field('الاسم الكامل', inp('sf-name', p.full_name, 'text', 'required')) +
        field('الصفة', sel('sf-gender', genderOptions('student'), p.gender)) +
      '</div>' +
      field('نبذة قصيرة (العنوان التعريفي)', inp('sf-headline', p.headline, 'text', 'maxlength="90" placeholder="مثال: طالب في الصف الثالث الثانوي — علمي"')) +
      '<div class="grid-2">' +
        field('المدينة', inp('sf-city', p.city)) +
        field('الحي', inp('sf-hood', p.neighborhood)) +
      '</div>' +
      '<div class="grid-2">' +
        field('المرحلة الدراسية', sel('sf-stage', [['', 'اختر المرحلة']].concat(CS.STAGES), p.stage)) +
        field('رقم الهاتف (خاص ومحمي)', inp('sf-phone', p.phone, 'tel', 'dir="ltr"')) +
      '</div>' +
      field('البريد الإلكتروني', inp('sf-email', CS.state.user.email, 'email', 'dir="ltr" readonly disabled')) +
      '<button class="btn btn-primary" type="submit">' + icon('check') + ' حفظ التعديلات</button>' +
    '</form>';
  }

  function stepsBar(status) {
    if (status === 'cancelled') return '';
    var idx = L.bookingOrder.indexOf(status);
    return '<div class="steps" aria-hidden="true">' + L.bookingOrder.map(function (s, i) { return '<i class="' + (i <= idx ? 'on' : '') + '"></i>'; }).join('') + '</div>';
  }

  function bookingCard(b, forTeacher) {
    var canCancel = !forTeacher && b.status === 'pending';
    return '<article class="card booking-card">' +
      '<div class="b-top"><span class="booking-code">' + esc(b.code) + '</span><span class="status-pill s-' + b.status + '">' + esc(L.bookingStatus[b.status] || b.status) + '</span></div>' +
      stepsBar(b.status) +
      '<div class="b-grid">' +
        '<div><small>' + (forTeacher ? 'الطالب' : 'الأستاذ') + '</small>' + esc(forTeacher ? b.student_name : b.teacher_name) + '</div>' +
        '<div><small>المادة</small>' + esc(b.subject || '—') + '</div>' +
        '<div><small>نوع الدرس</small>' + esc(b.lesson_type) + '</div>' +
        '<div><small>عدد الحصص</small>' + b.sessions_count + '</div>' +
        '<div><small>' + (forTeacher ? 'مستحقاتك' : 'الإجمالي') + '</small><b>' + CS.fmtMoney(forTeacher ? b.teacher_amount : b.total_price) + '</b></div>' +
        '<div><small>التاريخ</small>' + CS.fmtDate(b.created_at, true) + '</div>' +
      '</div>' +
      (b.admin_note ? '<div class="note-box"><small>ملاحظة الوسيط</small>' + esc(b.admin_note) + '</div>' : '') +
      (canCancel ? '<div><button class="btn btn-danger btn-sm" data-action="cancel-booking" data-id="' + b.id + '" type="button">إلغاء الحجز</button></div>' : '') +
    '</article>';
  }

  function renderStudentBookings() {
    var el = $('#tp-student-bookings'); if (!el) return;
    var head = '<div class="toolbar"><span class="muted small">يتحدّث تلقائياً عند أي تغيير من الوسيط</span><button class="btn btn-outline btn-sm" data-action="refresh-bookings" type="button">' + icon('refresh') + ' تحديث</button></div>';
    if (!S.bookingsLoaded) { el.innerHTML = head + loader(); return; }
    el.innerHTML = head + (S.bookings.length
      ? '<div class="grid">' + S.bookings.map(function (b) { return bookingCard(b, false); }).join('') + '</div>'
      : emptyBox('لا توجد حجوزات بعد. ابدأ بتصفح الأساتذة واحجز حصتك الأولى.', 'calendar') + '<div class="center mt-12"><button class="btn btn-primary" data-action="go" data-view="market" type="button">تصفّح الأساتذة</button></div>');
  }

  function renderStudentFavs() {
    var el = $('#tp-student-favs'); if (!el) return;
    var list = S.teachers.filter(function (t) { return S.favs.has(t.user_id); });
    el.innerHTML = list.length ? '<div class="grid">' + list.map(teacherCard).join('') + '</div>' : emptyBox('لم تضف أي أستاذ إلى المفضلة بعد.', 'heart');
  }

  /* =================================================================
     بوابة الأستاذ — cipher 73 teacher
     ================================================================= */
  function renderTeacher() {
    var el = $('#view-teacher'), p = me();
    if (!p) { el.innerHTML = noProfileBox(); return; }
    var t = S.teacherRow || {};
    var active = S.tab.teacher;
    var ok = t.verified && t.visible;
    var verifyHtml;
    if (ok) {
      verifyHtml = '<div class="verify-box ok"><div class="v-ic">' + icon('verified') + '</div><div class="grow"><b>ملفك موثّق وظاهر للطلاب ✓</b><div class="small muted">يمكن للطلاب الآن حجز حصصك.</div></div>' +
        '<button class="btn btn-outline btn-sm" data-action="open-teacher" data-id="' + p.id + '" type="button">ملفي العام</button></div>';
    } else if (t.verified) {
      verifyHtml = '<div class="verify-box"><div class="v-ic">' + icon('shield') + '</div><div class="grow"><b>ملفك موثّق لكنه غير ظاهر حالياً</b><div class="small muted">تواصل مع الوسيط لتفعيل الظهور في سوق الأساتذة.</div></div></div>';
    } else {
      verifyHtml = '<div class="verify-box"><div class="v-ic">' + icon('clock') + '</div><div class="grow"><b>ملفك قيد المراجعة</b><div class="small muted">أكمل بياناتك وأسعارك ثم أرسل طلب التوثيق للوسيط ليُظهر ملفك للطلاب.</div>' +
        '<div class="flex items-center gap-12 wrap mt-8"><button class="btn btn-primary btn-sm" data-action="send-verification" data-channel="whatsapp" type="button">' + icon('send') + ' إرسال طلب التوثيق</button>' +
        '<button class="link-btn small" data-action="send-verification" data-channel="telegram" type="button">أو عبر تليجرام</button></div></div></div>';
    }

    el.innerHTML = headerCard(p, 'teacher') +
      '<div class="card mt-16">' + verifyHtml +
        '<div class="profile-stats mt-16" style="border-top:1px solid var(--border)"><div><b>' + stars(t.rating == null ? 5 : t.rating) + '</b><span>التقييم</span></div><div><b>' + (t.completed_sessions || 0) + '</b><span>حصة مكتملة</span></div><div><b>' + (t.verified ? 'موثّق' : 'غير موثّق') + '</b><span>الحالة</span></div></div>' +
      '</div>' +
      tabsBar('teacher', [['profile', icon('user') + ' ملفي'], ['pricing', icon('wallet') + ' الأسعار والتوفر'], ['incoming', icon('inbox') + ' الحجوزات']], active) +
      '<div class="tab-panel ' + (active === 'profile' ? 'active' : '') + '" id="tp-teacher-profile">' + teacherProfileForm(p, t) + '</div>' +
      '<div class="tab-panel ' + (active === 'pricing' ? 'active' : '') + '" id="tp-teacher-pricing">' + teacherPriceForm(t) + '</div>' +
      '<div class="tab-panel ' + (active === 'incoming' ? 'active' : '') + '" id="tp-teacher-incoming"></div>';
    if (active === 'incoming') loadIncoming();
  }

  function teacherProfileForm(p, t) {
    var subs = CS.SUBJECTS.slice();
    (t.subjects || []).forEach(function (s) { if (subs.indexOf(s) === -1) subs.push(s); });
    return '<form class="card" id="teacher-form" novalidate>' +
      '<div class="grid-2">' +
        field('الاسم الكامل', inp('tf-name', p.full_name, 'text', 'required')) +
        field('الصفة', sel('tf-gender', genderOptions('teacher'), p.gender)) +
      '</div>' +
      field('العنوان التعريفي (Headline)', inp('tf-headline', p.headline, 'text', 'maxlength="90" placeholder="مثال: معلم رياضيات للثانوي — خبرة 8 سنوات"'), 'يظهر تحت اسمك مباشرة بأسلوب LinkedIn.') +
      '<div class="grid-2">' +
        field('المدينة', inp('tf-city', p.city)) +
        field('الحي', inp('tf-hood', p.neighborhood)) +
      '</div>' +
      field('رقم الهاتف (خاص ومحمي)', inp('tf-phone', p.phone, 'tel', 'dir="ltr"'), 'يراه الوسيط فقط ولا يظهر للعامة.') +
      '<div class="grid-2">' +
        field('مكان العمل', inp('tf-work', t.workplace)) +
        field('المؤهل العلمي', inp('tf-qual', t.qualification)) +
      '</div>' +
      field('سنوات الخبرة', inp('tf-exp', t.experience, 'text', 'placeholder="مثال: 8 سنوات في التدريس الخصوصي"')) +
      field('السيرة الذاتية (CV)', '<textarea id="tf-cv" placeholder="عرّف بنفسك وبأسلوبك في التدريس وإنجازاتك...">' + esc(t.cv || '') + '</textarea>') +
      field('المراحل التي تدرّسها', optChecks('tf-stages', CS.STAGES, t.stages || [], 'cols-3')) +
      field('المواد', optChecks('tf-subjects', subs, t.subjects || [])) +
      field('مواد أخرى (افصل بينها بفاصلة)', inp('tf-subjects-extra', '', 'text', 'placeholder="مثال: الإحصاء، المنطق"')) +
      '<button class="btn btn-primary" type="submit">' + icon('check') + ' حفظ الملف</button>' +
    '</form>';
  }

  function teacherPriceForm(t) {
    var pr = t.pricing || CS.emptyPricing();
    var ap = (pr.online && pr.online.apps) || {};
    function g(o, k) { return o && Number(o[k]) ? Number(o[k]) : ''; }
    function row(title, pfx, o) {
      return '<div class="pe-row"><div class="pe-title">' + title + '</div>' +
        field('فردي', inp(pfx + '_i', g(o, 'individual'), 'number', 'min="0" step="any" inputmode="decimal" placeholder="0"')) +
        field('مجموعة', inp(pfx + '_g', g(o, 'group'), 'number', 'min="0" step="any" inputmode="decimal" placeholder="0"')) +
      '</div>';
    }
    return '<form class="card" id="price-form" novalidate>' +
      '<div class="card-title">' + icon('clock') + ' حالة التوفر</div>' +
      field('الحالة الحالية', optRadios('tp-status', [['available', 'متاح'], ['busy', 'مشغول'], ['unavailable', 'غير متاح']], t.availability_status || 'available', 'cols-3')) +
      field('أوقات التوفر', inp('tp-avail', t.availability_text, 'text', 'placeholder="مثال: يومياً من 4 عصراً إلى 9 مساءً"')) +
      '<hr><div class="card-title">' + icon('wallet') + ' الأسعار (للحصة الواحدة بالعملة: ' + esc(CS.settings.currency) + ')</div>' +
      '<div class="price-editor">' +
        row('أونلاين — تليجرام', 'pp_tg', ap.telegram) +
        row('أونلاين — جوجل ميت', 'pp_meet', ap.meet) +
        row('حضوري — عند الأستاذ', 'pp_at', pr.atTeacher) +
        row('حضوري — عند الطالب', 'pp_as', pr.atStudent) +
      '</div>' +
      '<div class="hint muted small mt-8">اترك السعر فارغاً أو 0 إن كنت لا تقدّم هذا النوع.</div>' +
      '<button class="btn btn-primary mt-16" type="submit">' + icon('check') + ' حفظ الأسعار والتوفر</button>' +
    '</form>';
  }

  async function loadIncoming() {
    var el = $('#tp-teacher-incoming'); if (!el) return;
    el.innerHTML = loader();
    try {
      var rows = CS.must(await CS.db().from('bookings').select('*').eq('teacher_id', CS.state.user.id).order('created_at', { ascending: false })) || [];
      el.innerHTML = rows.length ? '<div class="grid">' + rows.map(function (b) { return bookingCard(b, true); }).join('') + '</div>' : emptyBox('لا توجد حجوزات واردة بعد.', 'inbox');
    } catch (e) { el.innerHTML = emptyBox(CS.errMsg(e), 'info'); }
  }

  /* =================================================================
     نافذة الحجز الذكية
     ================================================================= */
  function needLogin(pending) {
    S.pending = pending;
    S.authMode = 'login'; S.authRole = 'student';
    CS.toast('سجّل الدخول أولاً لإتمام الحجز', 'warn');
    closeModal();
    var h = '#view=auth'; if (location.hash === h) route(); else location.hash = h;
  }

  function openBooking(id) {
    var t = findTeacher(id);
    if (!t) { CS.toast('تعذّر العثور على الأستاذ', 'error'); return; }
    if (!loggedIn()) return needLogin({ type: 'book', id: id });
    if (myRole() === 'teacher') { CS.toast('حسابات الأساتذة لا يمكنها حجز دروس', 'warn'); return; }
    var modes = ['online', 'at_teacher', 'at_student'].filter(function (m) { return CS.supportsMode(t.pricing, m); });
    var title = 'حجز حصة مع ' + esc(t.full_name);
    if (!modes.length) {
      openModal(title, '<div class="empty">' + icon('info') + '<div>لم يحدّد هذا الأستاذ أسعاره بعد. تواصل مع الوسيط لترتيب الحجز.</div></div>' +
        '<div class="modal-footer"><button class="btn btn-wa" data-action="custom-request" type="button">' + icon('whatsapp') + ' تواصل مع الوسيط</button></div>');
      return;
    }
    var subjects = t.subjects || [];
    var modeItems = [
      ['online', 'أونلاين', 'تليجرام / ميت', modes.indexOf('online') === -1, icon('globe')],
      ['at_teacher', 'عند الأستاذ', 'حضوري', modes.indexOf('at_teacher') === -1, icon('pin')],
      ['at_student', 'عند الطالب', 'حضوري', modes.indexOf('at_student') === -1, icon('home')]
    ];
    openModal(title,
      '<form id="book-form" novalidate>' +
        '<div class="flex items-center gap-12 mb-16">' + avatar(t.full_name) + '<div><b>' + esc(t.full_name) + '</b>' + (t.verified ? ' ' + tick() : '') + '<div class="small muted">' + esc(t.headline || '') + '</div></div></div>' +
        field('المادة', subjects.length ? sel('b-subject', subjects, subjects[0]) : inp('b-subject', '', 'text', 'required placeholder="اكتب المادة"')) +
        field('مكان وطريقة الدرس', optRadios('mode', modeItems, modes[0], 'cols-3')) +
        '<div id="b-app-box">' + field('التطبيق', optRadios('app', [['telegram', 'تليجرام', '', false, icon('telegram')], ['meet', 'جوجل ميت', '', false, icon('video')]], 'telegram')) + '</div>' +
        field('نوع الحصة', optRadios('type', [['individual', 'فردي', 'طالب واحد'], ['group', 'مجموعة', 'عدة طلاب']], 'individual')) +
        field('عدد الحصص', optRadios('sessions', [['1', 'حصة'], ['4', '4 حصص'], ['8', '8 حصص']], '1', 'cols-3')) +
        '<div id="b-loc-box" class="hidden">' + field('موقعك (الحي / العنوان)', inp('b-loc', '', 'text', 'placeholder="مثال: الرياض — شارع ..."')) + '</div>' +
        field('ملاحظات للوسيط (اختياري)', '<textarea id="b-notes" style="min-height:70px" placeholder="الأوقات المناسبة، مستوى الطالب، ..."></textarea>') +
        '<div class="cost-box">' +
          '<div class="cost-row"><span>سعر الحصة الواحدة</span><b id="c-unit">—</b></div>' +
          '<div class="cost-row"><span>عدد الحصص</span><b id="c-count">1</b></div>' +
          '<div class="cost-total"><span>الإجمالي</span><span class="amount" id="c-total">—</span></div>' +
          '<div class="xs muted mt-8">يشمل ' + esc(CS.settings.commission_label || 'عمولة الوسيط') + '. الدفع يتم بالتنسيق مع الوسيط.</div>' +
        '</div>' +
        channelPicker() +
        '<button class="btn btn-primary btn-block btn-lg" id="b-submit" data-action="book-submit" data-id="' + t.user_id + '" type="button">' + icon('check') + ' تأكيد الحجز</button>' +
      '</form>');

    var f = $('#book-form');
    function price(mode, app, group) { return CS.priceFor(t.pricing, { mode: mode, app: app, group: group }); }
    function ensure(name) {
      var radios = Array.prototype.slice.call(f.querySelectorAll('input[name="' + name + '"]'));
      var cur = radios.filter(function (r) { return r.checked && !r.disabled; })[0];
      if (!cur) { var first = radios.filter(function (r) { return !r.disabled; })[0]; radios.forEach(function (r) { r.checked = false; }); if (first) first.checked = true; }
    }
    function sync() {
      var mode = checkedVal(f, 'mode');
      $('#b-app-box').classList.toggle('hidden', mode !== 'online');
      $('#b-loc-box').classList.toggle('hidden', mode !== 'at_student');
      if (mode === 'online') {
        ['telegram', 'meet'].forEach(function (a) { f.querySelector('input[name="app"][value="' + a + '"]').disabled = !(price('online', a, false) > 0 || price('online', a, true) > 0); });
        ensure('app');
      }
      var app = mode === 'online' ? checkedVal(f, 'app') : undefined;
      ['individual', 'group'].forEach(function (k) { f.querySelector('input[name="type"][value="' + k + '"]').disabled = !(price(mode, app, k === 'group') > 0); });
      ensure('type');
      var unit = price(mode, app, checkedVal(f, 'type') === 'group');
      var sessions = Number(checkedVal(f, 'sessions')) || 1;
      var cost = CS.calcCost(unit, sessions);
      $('#c-unit').textContent = unit ? CS.fmtMoney(unit) : 'غير مسعّر';
      $('#c-count').textContent = sessions;
      $('#c-total').textContent = unit ? CS.fmtMoney(cost.total) : '—';
      $('#b-submit').disabled = !unit;
    }
    f.addEventListener('change', sync);
    sync();
  }

  async function submitBooking(btn, channel, id) {
    var t = findTeacher(id), f = $('#book-form');
    if (!t || !f) return;
    var mode = checkedVal(f, 'mode'), app = mode === 'online' ? checkedVal(f, 'app') : null;
    var group = checkedVal(f, 'type') === 'group', sessions = Number(checkedVal(f, 'sessions')) || 1;
    var subject = val('b-subject'), loc = val('b-loc');
    if (!subject) { CS.toast('اختر المادة أولاً', 'warn'); return; }
    if (mode === 'at_student' && !loc) { CS.toast('اكتب موقعك لأن الدرس عندك', 'warn'); return; }
    var unit = CS.priceFor(t.pricing, { mode: mode, app: app, group: group });
    if (!(unit > 0)) { CS.toast('هذا الخيار غير مسعّر', 'warn'); return; }
    var total = CS.calcCost(unit, sessions).total;
    var w = window.open('', '_blank');      // فتح النافذة داخل نقرة المستخدم لتفادي حظر المنبثقات
    var label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      var b = await CS.createBooking({
        teacher: t, subject: subject, mode: mode, app: app, group: group, sessions: sessions, total: total,
        details: { studentLocation: loc || undefined, notes: val('b-notes') || undefined }
      });
      S.lastBooking = { b: b, t: t };
      var url = channel === 'telegram' ? CS.tgUrl(CS.MSG.booking(b, t)) : CS.waUrl(CS.MSG.booking(b, t));
      if (w) { w.location.href = url; }
      loadBookings();
      showBookingSuccess(b);
    } catch (e) {
      if (w) w.close();
      console.error(e);
      CS.toast(CS.errMsg(e), 'error', 5000);
      btn.disabled = false; btn.innerHTML = label;
    }
  }

  function showBookingSuccess(b) {
    openModal('تم تسجيل حجزك ✓',
      '<div class="center"><div class="v-ic verify-box ok" style="display:inline-grid;width:64px;height:64px;border-radius:50%;place-items:center;padding:0"><span style="color:var(--primary)">' + icon('check') + '</span></div>' +
      '<p class="mt-12">كود الحجز</p><div class="booking-code" style="font-size:1.8rem">' + esc(b.code) + '</div>' +
      '<p class="muted small mt-8">تم إرسال الطلب للوسيط. وتابع حالة حجزك لحظياً من «حجوزاتي المباشرة».</p></div>' +
      '<button class="btn btn-primary btn-block mt-16" data-action="view-my-bookings" type="button">' + icon('calendar') + ' حجوزاتي المباشرة</button>' +
      '<div class="center small muted mt-12">لم تُفتح المحادثة؟ أعد الإرسال عبر <button class="link-btn" data-action="resend-booking" data-channel="whatsapp" type="button">واتساب</button> أو <button class="link-btn" data-action="resend-booking" data-channel="telegram" type="button">تليجرام</button></div>');
  }

  /* =================================================================
     حجز مقعد في حصة جماعية
     ================================================================= */
  function openSeat(id) {
    var s = S.sessions.find(function (x) { return x.id === id; });
    if (!s) { CS.toast('الحصة غير متاحة', 'error'); return; }
    if (!loggedIn()) return needLogin({ type: 'seat', id: id });
    if (myRole() === 'teacher') { CS.toast('حسابات الأساتذة لا يمكنها حجز مقاعد', 'warn'); return; }
    var left = (Number(s.total_seats) || 0) - (Number(s.booked_seats) || 0);
    if (s.status !== 'open' || left <= 0) { CS.toast('اكتملت مقاعد هذه الحصة', 'warn'); return; }
    openModal('حجز مقعد',
      '<div class="card" style="background:var(--elev)"><div class="s-title">' + esc(s.title) + '</div>' +
      '<div class="muted small">' + esc(s.subject) + ' — ' + esc(s.stage) + '</div>' +
      '<div class="s-meta mt-8"><span>' + icon('user') + esc(s.teacher_name) + '</span><span>' + icon('calendar') + (s.date_time ? CS.fmtDate(s.date_time, true) : 'يُحدد لاحقاً') + '</span><span>' + icon('users') + 'المتبقي ' + left + ' مقعد</span></div></div>' +
      '<div class="cost-box"><div class="cost-total"><span>سعر المقعد</span><span class="amount">' + CS.fmtMoney(s.price_per_seat) + '</span></div></div>' +
      channelPicker() +
      '<button class="btn btn-primary btn-block btn-lg" data-action="seat-submit" data-id="' + s.id + '" type="button">' + icon('check') + ' تأكيد المقعد</button>');
  }

  async function submitSeat(btn, channel, id) {
    var s = S.sessions.find(function (x) { return x.id === id; }); if (!s) return;
    var w = window.open('', '_blank');
    var label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      var b = await CS.reserveSeat(s);
      S.lastSeat = { b: b, s: s };
      var text = CS.MSG.seat(b, s);
      var url = channel === 'telegram' ? CS.tgUrl(text) : CS.waUrl(text);
      if (w) w.location.href = url;
      await Promise.all([loadSessions(), loadBookings()]);
      refreshCurrent();
      if (b) { showBookingSuccess(b); S.lastBooking = { b: b, t: null, seat: s }; }
      else { closeModal(); CS.toast('تم حجز مقعدك ✓ — أكمل التأكيد مع الوسيط'); }
    } catch (e) {
      if (w) w.close();
      console.error(e);
      CS.toast(CS.errMsg(e), 'error', 5000);
      btn.disabled = false; btn.innerHTML = label;
      loadSessions().then(refreshCurrent);
    }
  }

  /* =================================================================
     طلب أستاذ مخصص
     ================================================================= */
  function openCustomRequest() {
    var p = me() || {};
    openModal('طلب أستاذ مخصص',
      '<form id="custom-form" novalidate>' +
        '<p class="muted small">أخبرنا بما تحتاجه وسيرشّح لك الوسيط الأستاذ الأنسب عبر واتساب.</p>' +
        field('الاسم', inp('cr-name', p.full_name || '', 'text', 'required')) +
        '<div class="grid-2">' +
          field('المرحلة', sel('cr-stage', CS.STAGES, p.stage || '')) +
          field('المادة', inp('cr-subject', '', 'text', 'required placeholder="مثال: فيزياء"')) +
        '</div>' +
        '<div class="grid-2">' +
          field('المدينة', inp('cr-city', p.city || '')) +
          field('نوع الدرس', sel('cr-mode', ['أونلاين', 'حضوري', 'لا يهم'], 'أونلاين')) +
        '</div>' +
        field('ملاحظات', '<textarea id="cr-notes" style="min-height:70px" placeholder="مستوى الطالب، الأوقات المناسبة، الميزانية..."></textarea>') +
        '<div class="modal-footer"><button class="btn btn-wa" type="submit">' + icon('whatsapp') + ' إرسال للوسيط</button></div>' +
      '</form>');
  }

  /* =================================================================
     تحميل البيانات + الاشتراكات اللحظية
     ================================================================= */
  async function loadTeachers() {
    try { S.teachers = await CS.fetchTeachers(); S.teachersError = ''; }
    catch (e) { S.teachersError = CS.errMsg(e); }
    S.teachersLoaded = true;
  }
  async function loadSessions() {
    try { S.sessions = await CS.fetchGroupSessions(); } catch (e) { S.sessions = []; }
    S.sessionsLoaded = true;
  }
  async function loadFavs() {
    S.favs = new Set();
    if (!canFav()) return;
    try { S.favs = new Set(await CS.fetchFavoriteIds()); } catch (e) { }
  }
  async function loadBookings() {
    if (!loggedIn() || myRole() === 'teacher') { S.bookings = []; S.bookingsLoaded = true; return; }
    try { S.bookings = await CS.fetchMyBookings(); } catch (e) { S.bookings = []; }
    S.bookingsLoaded = true;
    if (S.view === 'student') { renderStudentBookings(); var tb = $('.tab[data-tab="bookings"]'); if (tb) { var n = S.bookings.filter(function (b) { return b.status !== 'cancelled' && b.status !== 'completed'; }).length; tb.innerHTML = icon('calendar') + ' حجوزاتي المباشرة' + (n ? ' (' + n + ')' : ''); } }
  }

  async function ensureProfile() {
    var u = CS.state.user;
    if (!u) return;
    var m = u.user_metadata || {};
    var role = m.role === 'teacher' ? 'teacher' : 'student';
    CS.must(await CS.db().from('profiles').upsert({
      id: u.id, role: role, full_name: m.full_name || '',
      gender: m.gender || (role === 'teacher' ? 'أستاذ' : 'طالب'),
      phone: m.phone || '', city: m.city || '', stage: m.stage || ''
    }, { onConflict: 'id', ignoreDuplicates: true }));
    if (role === 'teacher') {
      CS.must(await CS.db().from('teacher_profiles').upsert({ user_id: u.id }, { onConflict: 'user_id', ignoreDuplicates: true }));
    }
    await CS.refreshAuth();
  }

  function noProfileBox() {
    return '<div class="empty">' + icon('info') +
      '<div class="mb-12">تعذّر تحميل بيانات حسابك</div>' +
      '<button class="btn btn-primary" data-action="retry-profile" type="button">' + icon('refresh') + ' إعادة المحاولة</button></div>';
  }

  async function onUserChanged() {
    renderUserArea();
    S.teacherRow = CS.state.teacher || null;
    if (S.unsubBookings) { S.unsubBookings(); S.unsubBookings = null; }
    S.bookingsLoaded = false;
    await Promise.all([loadFavs(), loadBookings()]);
    if (loggedIn() && myRole() !== 'teacher' && CS.configured) {
      S.unsubBookings = CS.subscribeMyBookings(function (payload) {
        if (payload.eventType === 'UPDATE' && payload.new) {
          CS.toast('تحديث على حجزك ' + payload.new.code + ': ' + (L.bookingStatus[payload.new.status] || ''), '', 5000);
        }
        loadBookings();
      });
    }
  }

  function refreshCurrent() {
    if (S.view === 'sessions') renderSessions();
    else if (S.view === 'home') renderHome();
    else if (S.view === 'market') renderTeacherGrid();
    else if (S.view === 'student') renderStudentFavs();
  }

  /* =================================================================
     التوجيه (Router)
     ================================================================= */
  function go(view) {
    var h = '#view=' + view;
    if (location.hash === h) route(); else location.hash = h;
  }

  function route() {
    var h = CS.parseHash();
    if (h.type === 'recovery') S.recovery = true;
    if (h.teacher) return show('profile', h.teacher);
    if (h.session) return show('sessions', h.session);
    show(h.view || 'home');
  }

  function show(view, arg) {
    var role = myRole(), u = loggedIn();
    if (S.recovery) view = 'auth';
    if (view === 'me') view = !u ? 'auth' : (role === 'teacher' ? 'teacher' : 'student');
    if (view === 'student') { if (!u) { S.authRole = 'student'; view = 'auth'; } else if (role === 'teacher') view = 'teacher'; }
    if (view === 'teacher') {
      if (!u) { S.authRole = 'teacher'; view = 'auth'; }
      else if (role !== 'teacher') { CS.toast('بوابة الأساتذة مخصصة لحسابات الأساتذة فقط', 'warn'); view = 'student'; }
    }
    if (view === 'auth' && u && !S.recovery) view = role === 'teacher' ? 'teacher' : 'student';
    if (['home', 'market', 'sessions', 'profile', 'auth', 'student', 'teacher'].indexOf(view) === -1) view = 'home';

    S.view = view;
    S.profileId = view === 'profile' ? arg : null;
    if (view !== 'profile') document.title = '<cipher school/> — منصة الدروس الخصوصية';
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + view); });

    var topKey = view === 'profile' ? 'market' : view;
    var botKey = (view === 'student' || view === 'teacher' || view === 'auth') ? 'me' : topKey;
    $$('#top-nav a').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === topKey); });
    $$('#bottom-nav .nav-item').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === botKey); });
    var dd = $('#user-dd'); if (dd) dd.classList.remove('open');
    if (!arg || view !== 'sessions') window.scrollTo(0, 0);

    if (view === 'home') renderHome();
    else if (view === 'market') renderMarket();
    else if (view === 'sessions') renderSessions(arg);
    else if (view === 'profile') renderProfile(arg);
    else if (view === 'auth') renderAuth();
    else if (view === 'student') renderStudent();
    else if (view === 'teacher') renderTeacher();
  }

  /* =================================================================
     أحداث المصادقة من Supabase
     ================================================================= */
  async function onAuthEvent(event, session) {
    if (event === 'PASSWORD_RECOVERY') { S.recovery = true; route(); return; }
    if (event === 'SIGNED_OUT') {
      if (CS.state.user) { CS.state.user = null; CS.state.profile = null; CS.state.teacher = null; await onUserChanged(); route(); }
      return;
    }
    if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && (!CS.state.user || CS.state.user.id !== session.user.id)) {
      await CS.refreshAuth(); await onUserChanged(); route();
    }
  }

  /* =================================================================
     معالجة النقرات (Event Delegation)
     ================================================================= */
  document.addEventListener('click', function (e) {
    var dd = $('#user-dd');
    if (dd && !e.target.closest('.user-menu')) dd.classList.remove('open');
    if (e.target.id === 'modal-backdrop') { closeModal(); return; }

    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action, id = el.dataset.id;

    switch (a) {
      case 'go': closeModal(); go(el.dataset.view); break;
      case 'go-auth': S.authMode = 'login'; S.authRole = 'student'; go('auth'); break;
      case 'close-modal': closeModal(); break;
      case 'toggle-user-menu': if (dd) dd.classList.toggle('open'); break;
      case 'logout': run(null, async function () {
        await CS.signOut(); await onUserChanged(); closeModal(); go('home'); CS.toast('تم تسجيل الخروج');
      }); break;
      case 'retry-profile': run(el, async function () {
        await ensureProfile(); await onUserChanged(); route();
      }); break;
      case 'back': if (history.length > 1) history.back(); else go('market'); break;
      case 'open-teacher': closeModal(); location.hash = '#teacher=' + encodeURIComponent(id); break;
      case 'book': openBooking(id); break;
      case 'book-submit': submitBooking(el, pickedChannel(), id); break;
      case 'resend-booking': if (S.lastBooking) {
        var lb = S.lastBooking;
        var txt = lb.seat ? CS.MSG.seat(lb.b, lb.seat) : CS.MSG.booking(lb.b, lb.t);
        CS.openChannel(el.dataset.channel === 'telegram' ? 'telegram' : 'whatsapp', txt);
      } break;
      case 'view-my-bookings': closeModal(); S.tab.student = 'bookings'; go('student'); break;
      case 'fav': e.stopPropagation(); toggleFav(id); break;
      case 'share-teacher': (function () {
        var t = findTeacher(id) || {};
        CS.share({ title: (t.full_name || 'أستاذ') + ' — cipher school', text: 'ملف الأستاذ ' + (t.full_name || '') + ' على ' + CS.BRAND.platform, url: CS.teacherUrl(id) });
      })(); break;
      case 'reset-filters': S.filters = { q: '', stage: '', city: '', gender: '', mode: '', availableOnly: false }; renderMarket(); break;
      case 'reserve': openSeat(id); break;
      case 'seat-submit': submitSeat(el, pickedChannel(), id); break;
      case 'share-session': (function () {
        var s = S.sessions.find(function (x) { return x.id === id; }) || {};
        CS.share({ title: s.title || 'حصة جماعية', text: 'انضم إلى حصة «' + (s.title || '') + '» على ' + CS.BRAND.platform + ' — مقاعد محدودة!', url: CS.sessionUrl(id) });
      })(); break;
      case 'custom-request': openCustomRequest(); break;
      case 'auth-mode': S.authMode = el.dataset.mode; renderAuth(); break;
      case 'auth-role': (function () {
        S.authRole = el.dataset.role;
        $$('#su-role button').forEach(function (b) { b.classList.toggle('active', b.dataset.role === S.authRole); });
        var g = $('#su-gender'); if (g) g.innerHTML = genderOptions(S.authRole).map(function (o) { return '<option>' + o + '</option>'; }).join('');
        var sb = $('#su-stage-box'); if (sb) sb.classList.toggle('hidden', S.authRole === 'teacher');
        var ap = $('#auth-portal'); if (ap) ap.innerHTML = S.authRole === 'teacher' ? CS.teacherPortalHTML() : CS.studentPortalHTML();
      })(); break;
      case 'tab': (function () {
        var group = el.dataset.group, tab = el.dataset.tab;
        S.tab[group] = tab;
        $$('.tab[data-group="' + group + '"]').forEach(function (t) { t.classList.toggle('active', t === el); });
        $$('[id^="tp-' + group + '-"]').forEach(function (p) { p.classList.toggle('active', p.id === 'tp-' + group + '-' + tab); });
        if (group === 'student' && tab === 'bookings') { renderStudentBookings(); loadBookings(); }
        if (group === 'student' && tab === 'favs') renderStudentFavs();
        if (group === 'teacher' && tab === 'incoming') loadIncoming();
      })(); break;
      case 'cancel-booking': if (confirm('هل تريد إلغاء هذا الحجز؟')) run(el, async function () {
        await CS.cancelMyBooking(id); CS.toast('تم إلغاء الحجز'); await loadBookings();
      }); break;
      case 'refresh-bookings': run(el, loadBookings); break;
      case 'send-verification': (function () {
        var p = me(); if (!p) return;
        CS.openChannel(el.dataset.channel === 'telegram' ? 'telegram' : 'whatsapp', CS.MSG.verification(p, S.teacherRow));
      })(); break;
    }
  });

  async function toggleFav(id) {
    if (!canFav()) return;
    var was = S.favs.has(id);
    if (was) S.favs.delete(id); else S.favs.add(id);
    $$('[data-action="fav"][data-id="' + id + '"]').forEach(function (b) { b.classList.toggle('active', !was); });
    try {
      if (was) await CS.removeFavorite(id); else await CS.addFavorite(id);
      CS.toast(was ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة ♥');
      if (S.view === 'student') renderStudentFavs();
    } catch (e) {
      if (was) S.favs.add(id); else S.favs.delete(id);
      $$('[data-action="fav"][data-id="' + id + '"]').forEach(function (b) { b.classList.toggle('active', was); });
      CS.toast(CS.errMsg(e), 'error');
    }
  }

  /* الفلاتر الفورية */
  document.addEventListener('input', function (e) { if (e.target.closest('#filters')) readFilters(); });
  document.addEventListener('change', function (e) { if (e.target.closest('#filters')) readFilters(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* =================================================================
     إرسال النماذج
     ================================================================= */
  document.addEventListener('submit', function (e) {
    var f = e.target, id = f.id;
    e.preventDefault();
    var btn = f.querySelector('button[type="submit"]');

    if (id === 'login-form') {
      var em = val('li-email'), pw = document.getElementById('li-pass').value;
      if (!em || !pw) return authError('أدخل البريد وكلمة المرور');
      authError('');
      run(btn, async function () {
        try { await CS.signIn(em, pw); if (!CS.state.profile) await ensureProfile(); } catch (err) { authError(CS.errMsg(err)); return; }
        CS.toast('أهلاً بك ✓');
        await afterLogin();
      });
    }

    else if (id === 'signup-form') {
      var pass = document.getElementById('su-pass').value, pass2 = document.getElementById('su-pass2').value;
      if (!val('su-name') || !val('su-email') || !val('su-phone')) return authError('أكمل الاسم والبريد ورقم الهاتف');
      if (pass.length < 6) return authError('كلمة المرور يجب ألا تقل عن 6 أحرف');
      if (pass !== pass2) return authError('كلمتا المرور غير متطابقتين');
      authError('');
      run(btn, async function () {
        var r;
        try {
          r = await CS.signUp({ email: val('su-email'), password: pass, role: S.authRole, full_name: val('su-name'), gender: val('su-gender'), phone: val('su-phone'), city: val('su-city'), stage: val('su-stage') });
        } catch (err) { authError(CS.errMsg(err)); return; }
        if (r.needsConfirm) {
          S.authMode = 'login'; renderAuth();
          authError('تم إنشاء حسابك! أرسلنا رسالة تأكيد إلى بريدك، افتحها ثم سجّل الدخول.', true);
        } else {
          await CS.refreshAuth();
          CS.toast('تم إنشاء حسابك بنجاح ✓');
          await afterLogin();
        }
      });
    }

    else if (id === 'forgot-form') {
      var fe = val('fp-email'); if (!fe) return authError('أدخل بريدك الإلكتروني');
      run(btn, async function () {
        try { await CS.resetPassword(fe); authError('تم إرسال رابط استعادة كلمة المرور إلى بريدك.', true); }
        catch (err) { authError(CS.errMsg(err)); }
      });
    }

    else if (id === 'recover-form') {
      var n1 = document.getElementById('rc-pass').value, n2 = document.getElementById('rc-pass2').value;
      if (n1.length < 6) return authError('كلمة المرور يجب ألا تقل عن 6 أحرف');
      if (n1 !== n2) return authError('كلمتا المرور غير متطابقتين');
      run(btn, async function () {
        try { await CS.updatePassword(n1); } catch (err) { authError(CS.errMsg(err)); return; }
        S.recovery = false;
        await CS.refreshAuth(); await onUserChanged();
        CS.toast('تم تغيير كلمة المرور ✓');
        go('me');
      });
    }

    else if (id === 'student-form') {
      if (!val('sf-name')) return CS.toast('الاسم مطلوب', 'warn');
      run(btn, async function () {
        await CS.saveProfile({ full_name: val('sf-name'), gender: val('sf-gender'), headline: val('sf-headline'), city: val('sf-city'), neighborhood: val('sf-hood'), stage: val('sf-stage'), phone: val('sf-phone') });
        CS.toast('تم حفظ بياناتك ✓');
        renderUserArea(); renderStudent();
      });
    }

    else if (id === 'teacher-form') {
      if (!val('tf-name')) return CS.toast('الاسم مطلوب', 'warn');
      var subs = checkedVals(f, 'tf-subjects');
      val('tf-subjects-extra').split(/[,،]/).forEach(function (s) { s = s.trim(); if (s && subs.indexOf(s) === -1) subs.push(s); });
      run(btn, async function () {
        await CS.saveProfile({ full_name: val('tf-name'), gender: val('tf-gender'), headline: val('tf-headline'), city: val('tf-city'), neighborhood: val('tf-hood'), phone: val('tf-phone') });
        S.teacherRow = await CS.saveTeacherProfile({ workplace: val('tf-work'), qualification: val('tf-qual'), experience: val('tf-exp'), cv: document.getElementById('tf-cv').value.trim(), stages: checkedVals(f, 'tf-stages'), subjects: subs });
        CS.toast('تم حفظ ملفك في المنصة ✓');
        renderUserArea(); renderTeacher();
        loadTeachers();
      });
    }

    else if (id === 'price-form') {
      var pricing = {
        online: { apps: {
          telegram: { individual: num(val('pp_tg_i')), group: num(val('pp_tg_g')) },
          meet: { individual: num(val('pp_meet_i')), group: num(val('pp_meet_g')) }
        } },
        atTeacher: { individual: num(val('pp_at_i')), group: num(val('pp_at_g')) },
        atStudent: { individual: num(val('pp_as_i')), group: num(val('pp_as_g')) }
      };
      run(btn, async function () {
        S.teacherRow = await CS.saveTeacherProfile({ pricing: pricing, availability_status: checkedVal(f, 'tp-status') || 'available', availability_text: val('tp-avail') });
        CS.toast('تم حفظ الأسعار والتوفر ✓');
        renderTeacher();
        loadTeachers();
      });
    }

    else if (id === 'custom-form') {
      if (!val('cr-name') || !val('cr-subject')) return CS.toast('أكمل الاسم والمادة', 'warn');
      var text = CS.MSG.customTeacher({ name: val('cr-name'), stage: val('cr-stage'), subject: val('cr-subject'), city: val('cr-city'), mode: val('cr-mode'), notes: val('cr-notes') });
      CS.openChannel('whatsapp', text);
      closeModal();
      CS.toast('تم فتح واتساب لإرسال طلبك للوسيط');
    }
  });

  /* =================================================================
     الإقلاع
     ================================================================= */
  async function boot() {
    $$('[data-icon]').forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });
    if (!CS.configured) {
      $('#setup-notice').innerHTML = '<div class="form-error mt-16">لم يتم ضبط إعدادات Supabase بعد. افتح الملف <span dir="ltr" class="ltr">supabase-config.js</span> وضع <span dir="ltr" class="ltr">SUPABASE_URL</span> و<span dir="ltr" class="ltr">SUPABASE_ANON_KEY</span>.</div>';
    }
    var h0 = CS.parseHash(); if (h0.type === 'recovery') S.recovery = true;

    renderUserArea();
    window.addEventListener('hashchange', route);
    route();

    if (!CS.configured) { S.teachersLoaded = true; S.sessionsLoaded = true; S.bookingsLoaded = true; route(); return; }

    try { await CS.refreshAuth(); } catch (e) { console.error(e); }
    if (CS.state.user && !CS.state.profile) { try { await ensureProfile(); } catch (e) { console.error(e); } }
    S.teacherRow = CS.state.teacher || null;
    CS.onAuth(onAuthEvent);
    await CS.loadSettings();
    renderAnnounce();
    S.unsubSettings = CS.subscribeSettings(renderAnnounce);

    await Promise.all([loadTeachers(), loadSessions(), onUserChanged()]);
    route();

    S.unsubSessions = CS.subscribeGroupSessions(CS.debounce(function () { loadSessions().then(refreshCurrent); }, 400));
  }

  boot();
})();
