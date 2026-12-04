/* admin.js */
(function () {
  'use strict';
  window.__CS_APP_STARTED = true;

  var $ = CS.$, $$ = CS.$$, esc = CS.esc, icon = CS.icon, L = CS.L;

  var STATUS_ORDER = ['pending', 'in_progress', 'approved', 'completed', 'cancelled'];

  var A = {
    me: null, profiles: [], pmap: {}, tps: [], teachers: [], sessions: [], bookings: [],
    view: 'overview', tFilter: 'all', tQ: '', bFilter: 'all', bQ: '', channel: null
  };

  /* =================================================================
     أدوات مساعدة
     ================================================================= */
  function loader() { return '<div class="loader"><span class="spinner"></span></div>'; }
  function emptyBox(msg, ic) { return '<div class="empty">' + icon(ic || 'inbox') + '<div>' + esc(msg) + '</div></div>'; }
  function avatar(name, cls) { return '<div class="avatar ' + (cls || '') + '" aria-hidden="true">' + esc(CS.initials(name)) + '</div>'; }
  function tick() { return '<span class="verified-tick" title="موثّق">' + icon('verified') + '</span>'; }
  function availBadge(st) { st = st || 'available'; return '<span class="avail ' + st + '"><span class="dot"></span>' + esc(L.availability[st] || st) + '</span>'; }
  function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  function num(v) { return Math.max(0, Number(v) || 0); }
  function sum(arr, key) { return arr.reduce(function (a, x) { return a + (Number(x[key]) || 0); }, 0); }
  function checkedVals(form, name) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.value; }); }
  function field(label, inner, hint) { return '<div class="field"><label>' + label + '</label>' + inner + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>'; }
  function inp(id, v, type, attrs) { return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(v == null ? '' : v) + '" ' + (attrs || '') + '>'; }
  function sel(id, options, value, attrs) {
    return '<select id="' + id + '" ' + (attrs || '') + '>' + options.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('') + '</select>';
  }
  function optChecks(name, items, selected, cols) {
    return '<div class="opt-grid ' + (cols || '') + '">' + items.map(function (i) {
      return '<label class="opt"><input type="checkbox" name="' + name + '" value="' + esc(i) + '"' + (selected.indexOf(i) > -1 ? ' checked' : '') + '><span class="opt-body">' + esc(i) + '</span></label>';
    }).join('') + '</div>';
  }
  function switchEl(label, attrs, checked) {
    return '<label class="switch"><input type="checkbox" ' + attrs + (checked ? ' checked' : '') + '><span class="track"></span><span>' + label + '</span></label>';
  }
  function replaceCard(selector, html) {
    var old = $(selector); if (!old) return;
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    old.replaceWith(tmp.firstElementChild);
  }

  async function run(btn, fn) {
    var label;
    if (btn) { label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
    try { return await fn(); }
    catch (e) { console.error(e); CS.toast(CS.errMsg(e), 'error', 4500); }
    finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = label; } }
  }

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
     الشاشات: دخول / رفض / تطبيق
     ================================================================= */
  function showScreen(name) {
    ['login', 'denied', 'app'].forEach(function (s) { $('#screen-' + s).classList.toggle('hidden', s !== name); });
    var app = name === 'app';
    $('#top-nav').classList.toggle('hidden', !app);
    $('#bottom-nav').classList.toggle('hidden', !app);
    $('#admin-actions').classList.toggle('hidden', !app);
  }

  function loginError(msg) {
    $('#login-error').innerHTML = msg ? '<div class="form-error">' + esc(msg) + '</div>' : '';
  }

  /* =================================================================
     تحميل البيانات
     ================================================================= */
  function buildTeachers() {
    var map = {};
    A.tps.forEach(function (t) { map[t.user_id] = t; });
    A.teachers = A.profiles.filter(function (p) { return p.role === 'teacher'; }).map(function (p) {
      var t = map[p.id] || { user_id: p.id, stages: [], subjects: [], availability_status: 'available', verified: false, visible: false, rating: 5, completed_sessions: 0, pricing: CS.emptyPricing(), _missing: true };
      return { p: p, t: t };
    }).sort(function (a, b) {
      if (!!a.t.verified !== !!b.t.verified) return a.t.verified ? 1 : -1;
      return new Date(b.p.created_at) - new Date(a.p.created_at);
    });
  }

  async function loadAll() {
    var db = CS.db();
    var r = await Promise.all([
      db.from('profiles').select('*'),
      db.from('teacher_profiles').select('*'),
      db.from('group_sessions').select('*').order('created_at', { ascending: false }),
      db.from('bookings').select('*').order('created_at', { ascending: false }),
      CS.loadSettings()
    ]);
    A.profiles = CS.must(r[0]) || [];
    A.tps = CS.must(r[1]) || [];
    A.sessions = CS.must(r[2]) || [];
    A.bookings = CS.must(r[3]) || [];
    A.pmap = {}; A.profiles.forEach(function (p) { A.pmap[p.id] = p; });
    buildTeachers();
    updateBadges();
  }

  function updateBadges() {
    var pt = A.teachers.filter(function (x) { return !x.t.verified; }).length;
    var pb = A.bookings.filter(function (b) { return b.status === 'pending'; }).length;
    $$('[data-badge]').forEach(function (el) {
      var n = el.dataset.badge === 'teachers' ? pt : pb;
      el.textContent = n; el.classList.toggle('hidden', !n);
    });
  }

  /* =================================================================
     التوجيه بين الأقسام
     ================================================================= */
  function renderView(v) {
    A.view = v;
    $$('#screen-app .view').forEach(function (el) { el.classList.toggle('active', el.id === 'view-' + v); });
    $$('#top-nav a').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === v); });
    $$('#bottom-nav .nav-item').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === v); });
    if (v === 'overview') renderOverview();
    else if (v === 'teachers') renderTeachers();
    else if (v === 'sessions') renderSessions();
    else if (v === 'bookings') renderBookings();
    else if (v === 'settings') renderSettings();
  }

  /* =================================================================
     1) نظرة عامة + الملخص المالي
     ================================================================= */
  function finance() {
    var done = A.bookings.filter(function (b) { return b.status === 'completed'; });
    var live = A.bookings.filter(function (b) { return ['pending', 'in_progress', 'approved'].indexOf(b.status) > -1; });
    return {
      doneCount: done.length, revenue: sum(done, 'total_price'), dues: sum(done, 'teacher_amount'), net: sum(done, 'commission_amount'),
      liveCount: live.length, liveNet: sum(live, 'commission_amount')
    };
  }

  function stat(label, value, accent) {
    return '<div class="stat-card ' + (accent ? 'accent' : '') + '"><small>' + label + '</small><b>' + value + '</b></div>';
  }

  function renderOverview() {
    var el = $('#view-overview'), f = finance();
    var tCount = A.teachers.length;
    var pending = A.teachers.filter(function (x) { return !x.t.verified; }).length;
    var visible = A.teachers.filter(function (x) { return x.t.visible; }).length;
    var students = A.profiles.filter(function (p) { return p.role === 'student'; }).length;
    var pb = A.bookings.filter(function (b) { return b.status === 'pending'; }).length;
    var openSessions = A.sessions.filter(function (s) { return s.status === 'open'; }).length;
    var seats = sum(A.sessions, 'booked_seats');

    var latest = A.bookings.slice(0, 6);
    el.innerHTML =
      '<div class="admin-top mt-16"><h2>' + icon('dashboard') + ' نظرة عامة</h2><span class="muted small">مرحباً ' + esc((A.me && A.me.full_name) || 'أدمن') + '</span></div>' +
      '<div class="stats-grid mt-12">' +
        stat('إجمالي الأساتذة', tCount) +
        stat('بانتظار التوثيق', pending) +
        stat('أساتذة ظاهرون', visible) +
        stat('الطلاب', students) +
        stat('إجمالي الحجوزات', A.bookings.length) +
        stat('حجوزات قيد المراجعة', pb) +
        stat('حصص جماعية مفتوحة', openSessions) +
        stat('مقاعد محجوزة', seats) +
      '</div>' +

      '<div class="card mt-16"><div class="card-title">' + icon('wallet') + ' الملخص المالي (الحجوزات المكتملة)</div>' +
        '<div class="stats-grid">' +
          stat('الحجوزات المكتملة', f.doneCount) +
          stat('إجمالي المبيعات', CS.fmtMoney(f.revenue)) +
          stat('مستحقات الأساتذة', CS.fmtMoney(f.dues)) +
          stat('صافي عمولة الوسيط', CS.fmtMoney(f.net), true) +
        '</div>' +
        '<div class="small muted mt-12">قيد التنفيذ: ' + f.liveCount + ' حجز — عمولة متوقعة ' + CS.fmtMoney(f.liveNet) + '</div>' +
      '</div>' +

      (pending ? '<div class="card mt-16 flex items-center between gap-12 wrap"><div>' + icon('bell') + ' <b>' + pending + '</b> أستاذ بانتظار المراجعة والتوثيق</div><button class="btn btn-primary btn-sm" data-action="goto-new-teachers" type="button">مراجعة الآن</button></div>' : '') +

      '<div class="section"><div class="section-title"><h3>آخر الحجوزات</h3><button class="link-btn" data-action="nav" data-view="bookings" type="button">عرض الكل</button></div>' +
      (latest.length
        ? '<div class="table-wrap"><table class="table"><thead><tr><th>الكود</th><th>الطالب</th><th>الأستاذ</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
          latest.map(function (b) {
            return '<tr><td><span class="booking-code">' + esc(b.code) + '</span></td><td>' + esc(b.student_name) + '</td><td>' + esc(b.teacher_name) + '</td><td>' + CS.fmtMoney(b.total_price) + '</td><td><span class="status-pill s-' + b.status + '">' + esc(L.bookingStatus[b.status]) + '</span></td><td>' + CS.fmtDate(b.created_at, true) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
        : emptyBox('لا توجد حجوزات بعد.', 'inbox')) +
      '</div>';
  }

  /* =================================================================
     2) إدارة الأساتذة
     ================================================================= */
  function filteredTeachers() {
    var q = A.tQ.toLowerCase();
    return A.teachers.filter(function (x) {
      var t = x.t, p = x.p;
      if (A.tFilter === 'new' && t.verified) return false;
      if (A.tFilter === 'visible' && !t.visible) return false;
      if (A.tFilter === 'hidden' && t.visible) return false;
      if (q) {
        var hay = [p.full_name, p.phone, p.city, p.neighborhood, (t.subjects || []).join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function teacherChips() {
    var c = {
      all: A.teachers.length,
      new: A.teachers.filter(function (x) { return !x.t.verified; }).length,
      visible: A.teachers.filter(function (x) { return x.t.visible; }).length,
      hidden: A.teachers.filter(function (x) { return !x.t.visible; }).length
    };
    var items = [['all', 'الكل'], ['new', 'طلبات جديدة'], ['visible', 'ظاهرون'], ['hidden', 'مخفيون']];
    return items.map(function (i) {
      return '<button class="chip ' + (A.tFilter === i[0] ? 'active' : '') + '" data-action="t-filter" data-f="' + i[0] + '" type="button">' + i[1] + ' (' + c[i[0]] + ')</button>';
    }).join('');
  }

  function renderTeachers() {
    var el = $('#view-teachers');
    el.innerHTML =
      '<div class="admin-top mt-16"><h2>' + icon('users') + ' إدارة الأساتذة</h2></div>' +
      '<div class="card mt-12"><div class="input-icon">' + icon('search') + '<input type="search" id="t-q" placeholder="بحث بالاسم أو الهاتف أو المدينة أو المادة" value="' + esc(A.tQ) + '"></div>' +
      '<div class="chips mt-12" id="t-chips">' + teacherChips() + '</div></div>' +
      '<div class="grid mt-16" id="t-list"></div>';
    renderTeacherList();
  }

  function renderTeacherList() {
    var box = $('#t-list'); if (!box) return;
    var chips = $('#t-chips'); if (chips) chips.innerHTML = teacherChips();
    var list = filteredTeachers();
    box.innerHTML = list.length ? list.map(teacherAdminCard).join('') : '<div style="grid-column:1/-1">' + emptyBox('لا يوجد أساتذة مطابقون.', 'users') + '</div>';
  }

  function teacherAdminCard(x) {
    var p = x.p, t = x.t, id = p.id;
    var phone = p.phone || '';
    return '<article class="card" id="tc-' + id + '" data-tid="' + id + '" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="t-head">' + avatar(p.full_name) +
        '<div class="grow"><div class="t-name">' + esc(p.full_name || 'بدون اسم') + (t.verified ? ' ' + tick() : '') + '</div>' +
        '<div class="t-headline">' + esc(p.headline || '') + '</div>' +
        '<div class="flex gap-8 wrap mt-8">' +
          (t.verified ? '<span class="badge badge-verified">موثّق</span>' : '<span class="badge badge-warn">بانتظار التوثيق</span>') +
          (t.visible ? '<span class="badge badge-verified">ظاهر</span>' : '<span class="badge">مخفي</span>') +
          availBadge(t.availability_status) +
        '</div></div></div>' +

      '<dl class="kv">' +
        '<dt>الهاتف (خاص)</dt><dd>' + (phone ? '<span dir="ltr" class="ltr">' + esc(phone) + '</span>' : '<span class="muted">—</span>') + '</dd>' +
        '<dt>المدينة</dt><dd>' + esc([p.neighborhood, p.city].filter(Boolean).join('، ') || '—') + '</dd>' +
        '<dt>المراحل</dt><dd>' + esc((t.stages || []).join('، ') || '—') + '</dd>' +
        '<dt>المواد</dt><dd>' + esc((t.subjects || []).join('، ') || '—') + '</dd>' +
        '<dt>مكان العمل</dt><dd>' + esc(t.workplace || '—') + '</dd>' +
      '</dl>' +

      '<details><summary class="small" style="cursor:pointer;color:var(--primary);font-weight:700">عرض السيرة والخبرة والمؤهل</summary>' +
        '<div class="small mt-8"><b>الخبرة:</b> ' + esc(t.experience || '—') + '<br><b>المؤهل:</b> ' + esc(t.qualification || '—') + '<div class="mt-8" style="white-space:pre-wrap">' + esc(t.cv || 'لا توجد سيرة ذاتية.') + '</div></div>' +
      '</details>' +

      '<div class="grid-2" style="padding-top:8px;border-top:1px solid var(--border)">' +
        switchEl('ظاهر في المنصة (visible)', 'data-toggle="visible" data-id="' + id + '"', t.visible) +
        switchEl('موثّق (verified)', 'data-toggle="verified" data-id="' + id + '"', t.verified) +
      '</div>' +

      '<details><summary>التقييم والحصص والتوفر</summary>' +
        '<div class="grid-2 mt-12">' +
          '<div class="field" style="margin:0"><label>التقييم (0–5)</label><input class="js-rating" type="number" min="0" max="5" step="0.1" value="' + esc(Number(t.rating == null ? 5 : t.rating).toFixed(1)) + '"></div>' +
          '<div class="field" style="margin:0"><label>الحصص المكتملة</label><input class="js-completed" type="number" min="0" step="1" value="' + (t.completed_sessions || 0) + '"></div>' +
        '</div>' +
        '<div class="field mt-12" style="margin-bottom:10px"><label>حالة التوفر</label><select class="js-avail">' +
          ['available', 'busy', 'unavailable'].map(function (s) { return '<option value="' + s + '"' + (t.availability_status === s ? ' selected' : '') + '>' + L.availability[s] + '</option>'; }).join('') +
        '</select></div>' +
        '<button class="btn btn-primary btn-sm" data-action="t-save" data-id="' + id + '" type="button">' + icon('check') + ' حفظ</button>' +
      '</details>' +

      '<div class="flex items-center between gap-8" style="padding-top:10px;border-top:1px solid var(--border)">' +
        '<button class="btn btn-outline btn-sm" data-action="t-edit" data-id="' + id + '" type="button">' + icon('edit') + ' تعديل الملف</button>' +
        '<div class="flex gap-8">' +
          (phone ? '<a class="icon-btn" href="' + esc(CS.waUrlTo(phone, 'مرحباً ' + (p.full_name || '') + '، معك إدارة ' + CS.BRAND.platform)) + '" target="_blank" rel="noopener" aria-label="مراسلة عبر واتساب" title="واتساب">' + icon('whatsapp') + '</a>' : '') +
          '<button class="icon-btn" style="color:var(--danger)" data-action="t-delete" data-id="' + id + '" type="button" aria-label="حذف الأستاذ" title="حذف">' + icon('trash') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function findTeacher(id) { return A.teachers.filter(function (x) { return x.p.id === id; })[0]; }

  async function saveTeacherRow(uid, patch) {
    var r = await CS.db().from('teacher_profiles').upsert(Object.assign({ user_id: uid }, patch), { onConflict: 'user_id' }).select().single();
    var row = CS.must(r);
    var i = A.tps.findIndex(function (t) { return t.user_id === uid; });
    if (i > -1) A.tps[i] = row; else A.tps.push(row);
    buildTeachers(); updateBadges();
    return row;
  }

  function refreshTeacherCard(id) {
    var x = findTeacher(id);
    if (x && $('#tc-' + id)) replaceCard('#tc-' + id, teacherAdminCard(x));
    var chips = $('#t-chips'); if (chips) chips.innerHTML = teacherChips();
  }

  async function toggleTeacher(input) {
    var id = input.dataset.id, field = input.dataset.toggle, on = input.checked;
    var patch = {}; patch[field] = on;
    input.disabled = true;
    try {
      await saveTeacherRow(id, patch);
      CS.toast((field === 'visible' ? (on ? 'ظهر الأستاذ في المنصة' : 'أُخفي الأستاذ من المنصة') : (on ? 'تم توثيق الأستاذ ✓' : 'أُلغي التوثيق')));
      refreshTeacherCard(id);
      if (A.tFilter !== 'all') renderTeacherList();
    } catch (e) {
      console.error(e); input.checked = !on; input.disabled = false;
      CS.toast(CS.errMsg(e), 'error', 4500);
    }
  }

  async function saveTeacherQuick(btn, id) {
    var card = $('#tc-' + id); if (!card) return;
    var rating = Math.round(Math.min(5, num(card.querySelector('.js-rating').value)) * 10) / 10;
    var done = Math.floor(num(card.querySelector('.js-completed').value));
    var avail = card.querySelector('.js-avail').value;
    await run(btn, async function () {
      await saveTeacherRow(id, { rating: rating, completed_sessions: done, availability_status: avail });
      CS.toast('تم حفظ التقييم والحصص والتوفر ✓');
      refreshTeacherCard(id);
    });
  }

  function openTeacherEdit(id) {
    var x = findTeacher(id); if (!x) return;
    var p = x.p, t = x.t, pr = t.pricing || CS.emptyPricing(), ap = (pr.online && pr.online.apps) || {};
    var subs = CS.SUBJECTS.slice();
    (t.subjects || []).forEach(function (s) { if (subs.indexOf(s) === -1) subs.push(s); });
    function g(o, k) { return o && Number(o[k]) ? Number(o[k]) : ''; }
    function row(title, pfx, o) {
      return '<div class="pe-row"><div class="pe-title">' + title + '</div>' +
        field('فردي', inp(pfx + '_i', g(o, 'individual'), 'number', 'min="0" step="any" placeholder="0"')) +
        field('مجموعة', inp(pfx + '_g', g(o, 'group'), 'number', 'min="0" step="any" placeholder="0"')) + '</div>';
    }
    openModal('تعديل ملف ' + esc(p.full_name),
      '<form id="t-edit-form" data-id="' + id + '" novalidate>' +
        '<div class="grid-2">' + field('الاسم', inp('te-name', p.full_name)) + field('الصفة', sel('te-gender', L.genders, p.gender)) + '</div>' +
        field('العنوان التعريفي', inp('te-headline', p.headline, 'text', 'maxlength="90"')) +
        '<div class="grid-2">' + field('المدينة', inp('te-city', p.city)) + field('الحي', inp('te-hood', p.neighborhood)) + '</div>' +
        field('الهاتف (خاص)', inp('te-phone', p.phone, 'tel', 'dir="ltr"')) +
        '<div class="grid-2">' + field('مكان العمل', inp('te-work', t.workplace)) + field('المؤهل', inp('te-qual', t.qualification)) + '</div>' +
        field('الخبرة', inp('te-exp', t.experience)) +
        field('السيرة الذاتية', '<textarea id="te-cv">' + esc(t.cv || '') + '</textarea>') +
        field('أوقات التوفر', inp('te-avail-text', t.availability_text)) +
        field('المراحل', optChecks('te-stages', CS.STAGES, t.stages || [], 'cols-3')) +
        field('المواد', optChecks('te-subjects', subs, t.subjects || [])) +
        field('مواد أخرى (افصل بفاصلة)', inp('te-subjects-extra', '')) +
        '<div class="card-title mt-12">' + icon('wallet') + ' الأسعار (للحصة)</div>' +
        '<div class="price-editor">' +
          row('أونلاين — تليجرام', 'tp_tg', ap.telegram) + row('أونلاين — جوجل ميت', 'tp_meet', ap.meet) +
          row('حضوري — عند الأستاذ', 'tp_at', pr.atTeacher) + row('حضوري — عند الطالب', 'tp_as', pr.atStudent) +
        '</div>' +
        '<div class="modal-footer"><button class="btn btn-outline" type="button" data-action="close-modal">إلغاء</button><button class="btn btn-primary" type="submit">' + icon('check') + ' حفظ</button></div>' +
      '</form>');
  }

  async function submitTeacherEdit(form, btn) {
    var id = form.dataset.id;
    var subs = checkedVals(form, 'te-subjects');
    val('te-subjects-extra').split(/[,،]/).forEach(function (s) { s = s.trim(); if (s && subs.indexOf(s) === -1) subs.push(s); });
    var profilePatch = { full_name: val('te-name'), gender: val('te-gender'), headline: val('te-headline'), city: val('te-city'), neighborhood: val('te-hood'), phone: val('te-phone') };
    var teacherPatch = {
      workplace: val('te-work'), qualification: val('te-qual'), experience: val('te-exp'), cv: document.getElementById('te-cv').value.trim(),
      availability_text: val('te-avail-text'), stages: checkedVals(form, 'te-stages'), subjects: subs,
      pricing: {
        online: { apps: {
          telegram: { individual: num(val('tp_tg_i')), group: num(val('tp_tg_g')) },
          meet: { individual: num(val('tp_meet_i')), group: num(val('tp_meet_g')) }
        } },
        atTeacher: { individual: num(val('tp_at_i')), group: num(val('tp_at_g')) },
        atStudent: { individual: num(val('tp_as_i')), group: num(val('tp_as_g')) }
      }
    };
    await run(btn, async function () {
      var pr = CS.must(await CS.db().from('profiles').update(profilePatch).eq('id', id).select().single());
      var i = A.profiles.findIndex(function (x) { return x.id === id; }); if (i > -1) A.profiles[i] = pr;
      A.pmap[id] = pr;
      await saveTeacherRow(id, teacherPatch);
      closeModal(); CS.toast('تم حفظ ملف الأستاذ ✓');
      refreshTeacherCard(id);
    });
  }

  async function deleteTeacher(btn, id) {
    var x = findTeacher(id); if (!x) return;
    if (!confirm('حذف ملف الأستاذ «' + x.p.full_name + '»؟\nسيُحذف ملفه المهني وأسعاره ويتحول حسابه إلى حساب طالب.')) return;
    await run(btn, async function () {
      var db = CS.db();
      CS.must(await db.from('teacher_profiles').delete().eq('user_id', id));
      var g = x.p.gender === 'أستاذة' ? 'طالبة' : 'طالب';
      var pr = CS.must(await db.from('profiles').update({ role: 'student', gender: g }).eq('id', id).select().single());
      var i = A.profiles.findIndex(function (p) { return p.id === id; }); if (i > -1) A.profiles[i] = pr;
      A.pmap[id] = pr;
      A.tps = A.tps.filter(function (t) { return t.user_id !== id; });
      buildTeachers(); updateBadges();
      CS.toast('تم حذف ملف الأستاذ');
      renderTeacherList();
    });
  }

  /* =================================================================
     3) إدارة الحصص الجماعية
     ================================================================= */
  function sessionAdminCard(s) {
    var total = Number(s.total_seats) || 0, booked = Number(s.booked_seats) || 0, left = total - booked;
    var pct = total ? Math.round(booked / total * 100) : 100;
    var cls = s.status === 'full' ? 'full' : (total && left / total <= 0.25 ? 'low' : '');
    return '<article class="card session-card" id="ses-' + s.id + '">' +
      '<div class="s-top"><div><div class="s-title">' + esc(s.title) + '</div><div class="muted small">' + esc(s.subject) + (s.stage ? ' — ' + esc(s.stage) : '') + '</div></div>' +
        '<span class="status-pill s-' + s.status + '">' + esc(L.sessionStatus[s.status] || s.status) + '</span></div>' +
      '<div class="s-meta">' +
        (s.teacher_name ? '<span>' + icon('user') + esc(s.teacher_name) + '</span>' : '') +
        '<span>' + icon('calendar') + (s.date_time ? CS.fmtDate(s.date_time, true) : 'غير محدد') + '</span>' +
        '<span>' + icon(s.mode === 'online' ? 'video' : 'pin') + esc(L.modes[s.mode] || s.mode || '') + (s.location_or_app ? ' — ' + esc(s.location_or_app) : '') + '</span>' +
        '<span>' + icon('wallet') + CS.fmtMoney(s.price_per_seat) + '</span>' +
      '</div>' +
      '<div class="progress ' + cls + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="flex items-center between wrap gap-8">' +
        '<div class="seat-ctl"><button class="icon-btn" data-action="s-minus" data-id="' + s.id + '" type="button" aria-label="إنقاص مقعد"' + (booked <= 0 ? ' disabled' : '') + '>' + icon('minus') + '</button>' +
          '<b>' + booked + ' / ' + total + '</b>' +
          '<button class="icon-btn" data-action="s-plus" data-id="' + s.id + '" type="button" aria-label="إضافة مقعد"' + (booked >= total ? ' disabled' : '') + '>' + icon('plus') + '</button></div>' +
        '<span class="small muted">المتبقي: ' + Math.max(0, left) + '</span>' +
      '</div>' +
      '<div class="row-actions">' +
        '<button class="btn btn-outline btn-sm" data-action="s-edit" data-id="' + s.id + '" type="button">' + icon('edit') + ' تعديل</button>' +
        '<button class="btn btn-outline btn-sm" data-action="s-toggle" data-id="' + s.id + '" type="button">' + (s.status === 'closed' ? 'إعادة الفتح' : 'إغلاق') + '</button>' +
        '<button class="btn btn-danger btn-sm" data-action="s-delete" data-id="' + s.id + '" type="button">' + icon('trash') + ' حذف</button>' +
      '</div></article>';
  }

  function renderSessions() {
    var el = $('#view-sessions');
    el.innerHTML =
      '<div class="admin-top mt-16"><h2>' + icon('calendar') + ' الحصص الجماعية</h2><button class="btn btn-primary btn-sm" data-action="s-add" type="button">' + icon('plus') + ' إضافة حصة</button></div>' +
      '<div class="grid mt-16" id="s-list">' +
      (A.sessions.length ? A.sessions.map(sessionAdminCard).join('') : '<div style="grid-column:1/-1">' + emptyBox('لا توجد حصص جماعية. أضف أول حصة.', 'calendar') + '</div>') +
      '</div>';
  }

  function findSession(id) { return A.sessions.filter(function (s) { return s.id === id; })[0]; }
  function putSession(row) {
    var i = A.sessions.findIndex(function (s) { return s.id === row.id; });
    if (i > -1) A.sessions[i] = row; else A.sessions.unshift(row);
  }

  async function changeSeats(btn, id, delta) {
    var s = findSession(id); if (!s) return;
    var next = (Number(s.booked_seats) || 0) + delta;
    if (next < 0 || next > Number(s.total_seats)) return;
    await run(btn, async function () {
      var row = CS.must(await CS.db().from('group_sessions').update({ booked_seats: next }).eq('id', id).select().single());
      putSession(row);
      replaceCard('#ses-' + id, sessionAdminCard(row));
      if (row.status === 'full' && s.status !== 'full') CS.toast('اكتملت المقاعد وأُغلق الحجز تلقائياً ✓');
    });
  }

  async function toggleSession(btn, id) {
    var s = findSession(id); if (!s) return;
    var next = s.status === 'closed' ? 'open' : 'closed';
    await run(btn, async function () {
      var row = CS.must(await CS.db().from('group_sessions').update({ status: next }).eq('id', id).select().single());
      putSession(row);
      replaceCard('#ses-' + id, sessionAdminCard(row));
      CS.toast(next === 'closed' ? 'تم إغلاق الحصة' : 'أُعيد فتح الحصة');
    });
  }

  async function deleteSession(btn, id) {
    var s = findSession(id); if (!s) return;
    if (!confirm('حذف الحصة «' + s.title + '» نهائياً؟')) return;
    await run(btn, async function () {
      CS.must(await CS.db().from('group_sessions').delete().eq('id', id));
      A.sessions = A.sessions.filter(function (x) { return x.id !== id; });
      CS.toast('تم حذف الحصة');
      renderSessions();
    });
  }

  function openSessionForm(id) {
    var s = id ? findSession(id) : null;
    s = s || { title: '', subject: '', stage: CS.STAGES[2], mode: 'online', location_or_app: '', date_time: null, price_per_seat: '', total_seats: 10, booked_seats: 0, status: 'open', teacher_id: '', teacher_name: '' };
    var teacherOpts = [['', '— بدون ربط بحساب أستاذ —']].concat(A.teachers.map(function (x) { return [x.p.id, x.p.full_name + (x.t.visible ? '' : ' (مخفي)')]; }));
    openModal(id ? 'تعديل الحصة' : 'إضافة حصة جماعية',
      '<form id="session-form" data-id="' + (id || '') + '" novalidate>' +
        field('عنوان الحصة', inp('sf-title', s.title, 'text', 'required placeholder="مثال: مراجعة نهائية في الفيزياء"')) +
        field('الأستاذ (ربط بحساب)', sel('sf-teacher', teacherOpts, s.teacher_id || '')) +
        field('اسم الأستاذ (يظهر للطلاب)', inp('sf-teacher-name', s.teacher_name, 'text', 'required')) +
        '<div class="grid-2">' + field('المادة', inp('sf-subject', s.subject, 'text', 'required')) + field('المرحلة', sel('sf-stage', CS.STAGES, s.stage)) + '</div>' +
        '<div class="grid-2">' +
          field('الطريقة', sel('sf-mode', [['online', 'أونلاين'], ['at_teacher', 'حضوري عند الأستاذ'], ['at_student', 'حضوري']], s.mode)) +
          field('التطبيق / المكان', inp('sf-loc', s.location_or_app, 'text', 'placeholder="تليجرام / جوجل ميت / العنوان"')) +
        '</div>' +
        field('الموعد', inp('sf-date', CS.toLocalInput(s.date_time), 'datetime-local')) +
        '<div class="grid-2">' +
          field('سعر المقعد (' + esc(CS.settings.currency) + ')', inp('sf-price', s.price_per_seat, 'number', 'min="0" step="any" required')) +
          field('إجمالي المقاعد', inp('sf-total', s.total_seats, 'number', 'min="1" step="1" required')) +
        '</div>' +
        (id ? '<div class="grid-2">' + field('المقاعد المحجوزة', inp('sf-booked', s.booked_seats, 'number', 'min="0" step="1"')) +
          field('الحالة', sel('sf-status', [['open', 'مفتوحة'], ['closed', 'مغلقة']], s.status === 'closed' ? 'closed' : 'open'), 'تُصبح «مكتملة» تلقائياً عند امتلاء المقاعد.') + '</div>' : '') +
        '<div class="modal-footer"><button class="btn btn-outline" type="button" data-action="close-modal">إلغاء</button><button class="btn btn-primary" type="submit">' + icon('check') + ' حفظ</button></div>' +
      '</form>');
  }

  async function submitSession(form, btn) {
    var id = form.dataset.id;
    var total = Math.max(1, Math.floor(num(val('sf-total'))));
    var row = {
      title: val('sf-title'), teacher_id: val('sf-teacher') || null, teacher_name: val('sf-teacher-name'),
      subject: val('sf-subject'), stage: val('sf-stage'), mode: val('sf-mode'), location_or_app: val('sf-loc'),
      date_time: CS.fromLocalInput(val('sf-date')), price_per_seat: num(val('sf-price')), total_seats: total
    };
    if (!row.title || !row.subject || !row.teacher_name) return CS.toast('أكمل العنوان والمادة واسم الأستاذ', 'warn');
    if (id) {
      row.booked_seats = Math.min(total, Math.floor(num(val('sf-booked'))));
      row.status = val('sf-status') || 'open';
    }
    await run(btn, async function () {
      var q = CS.db().from('group_sessions');
      var saved = CS.must(id ? await q.update(row).eq('id', id).select().single() : await q.insert(row).select().single());
      putSession(saved);
      closeModal(); CS.toast(id ? 'تم تحديث الحصة ✓' : 'تمت إضافة الحصة ✓');
      renderSessions();
    });
  }

  /* =================================================================
     4) إدارة الحجوزات
     ================================================================= */
  function filteredBookings() {
    var q = A.bQ.toLowerCase();
    return A.bookings.filter(function (b) {
      if (A.bFilter !== 'all' && b.status !== A.bFilter) return false;
      if (q) { var hay = [b.code, b.student_name, b.teacher_name, b.subject].join(' ').toLowerCase(); if (hay.indexOf(q) === -1) return false; }
      return true;
    });
  }

  function bookingChips() {
    var items = [['all', 'الكل']].concat(STATUS_ORDER.map(function (s) { return [s, L.bookingStatus[s]]; }));
    return items.map(function (i) {
      var n = i[0] === 'all' ? A.bookings.length : A.bookings.filter(function (b) { return b.status === i[0]; }).length;
      return '<button class="chip ' + (A.bFilter === i[0] ? 'active' : '') + '" data-action="b-filter" data-f="' + i[0] + '" type="button">' + i[1] + ' (' + n + ')</button>';
    }).join('');
  }

  function renderBookings() {
    var el = $('#view-bookings');
    el.innerHTML =
      '<div class="admin-top mt-16"><h2>' + icon('inbox') + ' إدارة الحجوزات</h2></div>' +
      '<div class="card mt-12"><div class="input-icon">' + icon('search') + '<input type="search" id="b-q" placeholder="بحث بالكود أو الاسم أو المادة" value="' + esc(A.bQ) + '"></div>' +
      '<div class="chips mt-12" id="b-chips">' + bookingChips() + '</div></div>' +
      '<div class="grid mt-16" id="b-list"></div>';
    renderBookingList();
  }

  function renderBookingList() {
    var box = $('#b-list'); if (!box) return;
    var chips = $('#b-chips'); if (chips) chips.innerHTML = bookingChips();
    var list = filteredBookings();
    box.innerHTML = list.length ? list.map(bookingAdminCard).join('') : '<div style="grid-column:1/-1">' + emptyBox('لا توجد حجوزات مطابقة.', 'inbox') + '</div>';
  }

  function bookingAdminCard(b) {
    var sp = A.pmap[b.student_id], phone = sp && sp.phone, d = b.details || {};
    return '<article class="card booking-card" id="bk-' + b.id + '">' +
      '<div class="b-top"><span class="booking-code">' + esc(b.code) + '</span><span class="status-pill s-' + b.status + '">' + esc(L.bookingStatus[b.status] || b.status) + '</span></div>' +
      '<div class="b-grid">' +
        '<div><small>الطالب</small>' + esc(b.student_name) + (phone ? '<br><span dir="ltr" class="ltr xs muted">' + esc(phone) + '</span>' : '') + '</div>' +
        '<div><small>الأستاذ</small>' + esc(b.teacher_name || '—') + '</div>' +
        '<div><small>المادة</small>' + esc(b.subject || '—') + '</div>' +
        '<div><small>نوع الدرس</small>' + esc(b.lesson_type) + '</div>' +
        '<div><small>عدد الحصص</small>' + b.sessions_count + '</div>' +
        '<div><small>الإجمالي</small><b>' + CS.fmtMoney(b.total_price) + '</b></div>' +
        '<div><small>العمولة</small>' + CS.fmtMoney(b.commission_amount) + '</div>' +
        '<div><small>مستحق الأستاذ</small>' + CS.fmtMoney(b.teacher_amount) + '</div>' +
        '<div style="grid-column:1/-1"><small>التاريخ</small>' + CS.fmtDate(b.created_at, true) + '</div>' +
      '</div>' +
      ((d.studentLocation || d.notes) ? '<div class="note-box" style="background:var(--elev);border-color:var(--border)"><small style="color:var(--muted)">من الطالب</small>' + (d.studentLocation ? 'الموقع: ' + esc(d.studentLocation) + '<br>' : '') + (d.notes ? 'ملاحظات: ' + esc(d.notes) : '') + '</div>' : '') +
      '<div class="field" style="margin:0"><label>حالة الحجز</label><select data-status-select data-id="' + b.id + '">' +
        STATUS_ORDER.map(function (st) { return '<option value="' + st + '"' + (b.status === st ? ' selected' : '') + '>' + esc(L.bookingStatus[st]) + '</option>'; }).join('') +
      '</select></div>' +
      '<details><summary>ملاحظة للطالب وإبلاغه</summary><div class="mt-12">' +
        '<textarea class="js-note" style="min-height:64px" placeholder="مثال: تم التواصل مع الأستاذ وسيبدأ الدرس الأحد">' + esc(b.admin_note || '') + '</textarea>' +
        '<div class="flex gap-8 wrap mt-8">' +
          '<button class="btn btn-primary btn-sm" data-action="b-note" data-id="' + b.id + '" type="button">' + icon('check') + ' حفظ الملاحظة</button>' +
          '<button class="btn btn-outline btn-sm" data-action="b-notify" data-id="' + b.id + '" type="button">' + icon('whatsapp') + ' إبلاغ الطالب</button>' +
        '</div></div></details>' +
    '</article>';
  }

  function findBooking(id) { return A.bookings.filter(function (b) { return b.id === id; })[0]; }
  function putBooking(row) {
    var i = A.bookings.findIndex(function (b) { return b.id === row.id; });
    if (i > -1) A.bookings[i] = row; else A.bookings.unshift(row);
    updateBadges();
  }
  function refreshBookingCard(b) {
    if ($('#bk-' + b.id)) {
      if (A.bFilter !== 'all' && A.bFilter !== b.status) renderBookingList();
      else { replaceCard('#bk-' + b.id, bookingAdminCard(b)); var chips = $('#b-chips'); if (chips) chips.innerHTML = bookingChips(); }
    }
  }

  async function setStatus(btn, id, status) {
    var b = findBooking(id); if (!b || b.status === status) return;
    if (status === 'cancelled' && !confirm('إلغاء هذا الحجز؟')) return;
    if (status === 'completed' && !confirm('تأكيد اكتمال الحجز؟ ستُضاف حصصه تلقائياً إلى عدّاد الأستاذ ويدخل في الملخص المالي.')) return;
    await run(btn, async function () {
      var row = CS.must(await CS.db().from('bookings').update({ status: status }).eq('id', id).select().single());
      putBooking(row);
      refreshBookingCard(row);
      CS.toast('الحالة الآن: ' + L.bookingStatus[status]);
      if (status === 'completed') {
        var tp = A.tps.find(function (t) { return t.user_id === row.teacher_id; });
        if (tp) { tp.completed_sessions = (tp.completed_sessions || 0) + row.sessions_count; buildTeachers(); }
      }
    });
  }

  async function saveNote(btn, id) {
    var card = $('#bk-' + id); if (!card) return;
    var note = card.querySelector('.js-note').value.trim();
    await run(btn, async function () {
      var row = CS.must(await CS.db().from('bookings').update({ admin_note: note || null }).eq('id', id).select().single());
      putBooking(row);
      CS.toast('تم حفظ الملاحظة وستظهر للطالب فوراً ✓');
    });
  }

  function notifyStudent(id) {
    var b = findBooking(id); if (!b) return;
    var sp = A.pmap[b.student_id];
    if (!sp || !sp.phone) return CS.toast('لا يوجد رقم هاتف لهذا الطالب', 'warn');
    var card = $('#bk-' + id), note = card ? card.querySelector('.js-note').value.trim() : b.admin_note;
    var msg = CS.MSG.adminToStudent(Object.assign({}, b, { admin_note: note }));
    window.open(CS.waUrlTo(sp.phone, msg), '_blank', 'noopener');
  }

  /* =================================================================
     5) إعدادات المنصة
     ================================================================= */
  function renderSettings() {
    var s = CS.settings, el = $('#view-settings');
    var pct = s.commission_type === 'percentage';
    el.innerHTML =
      '<div class="admin-top mt-16"><h2>' + icon('settings') + ' إعدادات المنصة</h2></div>' +
      '<form class="card mt-12" id="settings-form" novalidate>' +
        '<div class="card-title">' + icon('wallet') + ' العمولة والعملة</div>' +
        '<div class="grid-2">' +
          field('العملة', inp('st-currency', s.currency)) +
          field('نوع العمولة', sel('st-type', [['percentage', 'نسبة مئوية %'], ['fixed', 'مبلغ ثابت لكل حجز']], s.commission_type)) +
        '</div>' +
        '<div class="grid-2">' +
          field('<span id="st-value-label">' + (pct ? 'قيمة العمولة (%)' : 'قيمة العمولة (مبلغ)') + '</span>', inp('st-value', pct ? +(Number(s.commission_value) * 100).toFixed(2) : s.commission_value, 'number', 'min="0" step="any"')) +
          field('مسمى العمولة', inp('st-label', s.commission_label)) +
        '</div>' +
        '<div class="cost-box"><div class="cost-row"><span>مثال: حجز بقيمة 10,000</span><b id="st-example">—</b></div></div>' +
        '<hr><div class="card-title">' + icon('bell') + ' شريط الإعلانات العلوي</div>' +
        switchEl('تفعيل شريط الإعلانات', 'id="st-ann-on"', s.announcement_enabled) +
        '<div class="field mt-12"><label>نص الإعلان</label><textarea id="st-ann-text" style="min-height:70px" placeholder="مثال: خصم 10% على أول حجز هذا الأسبوع!">' + esc(s.announcement_text || '') + '</textarea></div>' +
        '<button class="btn btn-primary" type="submit">' + icon('check') + ' حفظ الإعدادات</button>' +
      '</form>';
    previewCommission();
  }

  function previewCommission() {
    var ex = $('#st-example'); if (!ex) return;
    var type = val('st-type'), v = Number(val('st-value')) || 0;
    var c = type === 'percentage' ? Math.round(10000 * (v / 100) * 100) / 100 : Math.min(v, 10000);
    ex.textContent = 'العمولة ' + CS.fmtNumber(c) + ' — للأستاذ ' + CS.fmtNumber(10000 - c) + ' ' + (val('st-currency') || CS.settings.currency);
    var lbl = $('#st-value-label'); if (lbl) lbl.textContent = type === 'percentage' ? 'قيمة العمولة (%)' : 'قيمة العمولة (مبلغ)';
  }

  async function submitSettings(form, btn) {
    var type = val('st-type'), raw = Number(val('st-value'));
    if (!(raw >= 0)) return CS.toast('قيمة العمولة غير صالحة', 'warn');
    if (type === 'percentage' && raw > 100) return CS.toast('النسبة لا يمكن أن تتجاوز 100%', 'warn');
    var row = {
      id: 1, currency: val('st-currency') || 'ج.س', commission_type: type,
      commission_value: type === 'percentage' ? Math.round(raw * 100) / 10000 : raw,
      commission_label: val('st-label') || 'عمولة الوسيط',
      announcement_enabled: document.getElementById('st-ann-on').checked,
      announcement_text: document.getElementById('st-ann-text').value.trim()
    };
    await run(btn, async function () {
      var saved = CS.must(await CS.db().from('app_settings').upsert(row, { onConflict: 'id' }).select().single());
      CS.settings = Object.assign({}, CS.DEFAULT_SETTINGS, saved);
      CS.toast('تم حفظ الإعدادات وتطبيقها على المنصة ✓');
      renderSettings();
    });
  }

  /* =================================================================
     التحديث اللحظي
     ================================================================= */
  function userIsEditing() {
    var ae = document.activeElement;
    return ae && ae.closest && ae.closest('#screen-app') && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
  }

  var liveReload = CS.debounce(async function () {
    try {
      await loadAll();
      if ($('#modal-backdrop').classList.contains('open') || userIsEditing()) return;
      renderView(A.view);
    } catch (e) { console.error(e); }
  }, 700);

  function startRealtime() {
    stopRealtime();
    try {
      A.channel = CS.db().channel('admin-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, function (p) {
          if (p.eventType === 'INSERT' && p.new) CS.toast('حجز جديد ' + p.new.code + ' — ' + (p.new.student_name || ''), '', 5000);
          liveReload();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'group_sessions' }, function () { liveReload(); })
        .subscribe();
    } catch (e) { console.error(e); }
  }
  function stopRealtime() {
    if (A.channel) { try { CS.db().removeChannel(A.channel); } catch (e) { } A.channel = null; }
  }

  /* =================================================================
     الدخول والخروج
     ================================================================= */
  async function enter(profile) {
    A.me = profile;
    showScreen('app');
    $('#view-overview').innerHTML = loader();
    $$('#screen-app .view').forEach(function (el) { el.classList.toggle('active', el.id === 'view-overview'); });
    try { await loadAll(); }
    catch (e) { console.error(e); CS.toast(CS.errMsg(e), 'error', 5000); }
    renderView(A.view);
    startRealtime();
  }

  async function leave() {
    stopRealtime();
    A.me = null;
    await CS.signOut();
    showScreen('login');
  }

  /* =================================================================
     الأحداث
     ================================================================= */
  document.addEventListener('click', function (e) {
    if (e.target.id === 'modal-backdrop') { closeModal(); return; }
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action, id = el.dataset.id;
    if (el.tagName === 'A') e.preventDefault();

    switch (a) {
      case 'nav': renderView(el.dataset.view); window.scrollTo(0, 0); break;
      case 'goto-new-teachers': A.tFilter = 'new'; A.tQ = ''; renderView('teachers'); window.scrollTo(0, 0); break;
      case 'close-modal': closeModal(); break;
      case 'logout': run(null, leave); break;
      case 'to-login': showScreen('login'); break;
      case 'refresh': run(el, async function () { await loadAll(); renderView(A.view); CS.toast('تم تحديث البيانات'); }); break;
      case 't-filter': A.tFilter = el.dataset.f; renderTeacherList(); break;
      case 't-save': saveTeacherQuick(el, id); break;
      case 't-edit': openTeacherEdit(id); break;
      case 't-delete': deleteTeacher(el, id); break;
      case 's-add': openSessionForm(null); break;
      case 's-edit': openSessionForm(id); break;
      case 's-plus': changeSeats(el, id, 1); break;
      case 's-minus': changeSeats(el, id, -1); break;
      case 's-toggle': toggleSession(el, id); break;
      case 's-delete': deleteSession(el, id); break;
      case 'b-filter': A.bFilter = el.dataset.f; renderBookingList(); break;
      case 'b-status': setStatus(el, id, el.dataset.status); break;
      case 'b-note': saveNote(el, id); break;
      case 'b-notify': notifyStudent(id); break;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('input[data-toggle]')) { toggleTeacher(t); return; }
    if (t.matches && t.matches('select[data-status-select]')) {
      setStatus(null, t.dataset.id, t.value).then(function () { var b = findBooking(t.dataset.id); if (b) refreshBookingCard(b); });
      return;
    }
    if (t.id === 'sf-teacher') {
      var x = findTeacher(t.value);
      if (x) { var n = $('#sf-teacher-name'); if (n) n.value = x.p.full_name; }
    }
    if (t.id === 'st-type') previewCommission();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 't-q') { A.tQ = t.value.trim(); renderTeacherList(); }
    else if (t.id === 'b-q') { A.bQ = t.value.trim(); renderBookingList(); }
    else if (t.id === 'st-value' || t.id === 'st-currency') previewCommission();
  });

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector('button[type="submit"]');

    if (f.id === 'admin-login-form') {
      var em = val('al-email'), pw = document.getElementById('al-pass').value;
      if (!em || !pw) return loginError('أدخل البريد وكلمة المرور');
      loginError('');
      run(btn, async function () {
        try { await CS.signIn(em, pw); } catch (err) { return loginError(CS.errMsg(err)); }
        var p = CS.state.profile;
        if (p && p.role === 'admin') { document.getElementById('al-pass').value = ''; await enter(p); }
        else { await CS.signOut(); showScreen('denied'); }
      });
    }
    else if (f.id === 't-edit-form') submitTeacherEdit(f, btn);
    else if (f.id === 'session-form') submitSession(f, btn);
    else if (f.id === 'settings-form') submitSettings(f, btn);
  });

  /* =================================================================
     الإقلاع
     ================================================================= */
  async function boot() {
    $$('[data-icon]').forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });

    if (!CS.configured) {
      showScreen('login');
      $('#login-notice').innerHTML = '<div class="form-error">لم يتم ضبط إعدادات Supabase في <span dir="ltr" class="ltr">supabase-config.js</span> بعد.</div>';
      return;
    }

    CS.onAuth(function (event) {
      if (event === 'SIGNED_OUT' && A.me) { stopRealtime(); A.me = null; showScreen('login'); }
    });

    var chk;
    try { chk = await CS.checkAdmin(); }
    catch (e) { console.error(e); showScreen('login'); loginError(CS.errMsg(e)); return; }

    if (chk.ok) await enter(chk.profile);
    else if (chk.reason === 'denied') { await CS.signOut(); showScreen('denied'); }
    else showScreen('login');
  }

  boot();
})();
