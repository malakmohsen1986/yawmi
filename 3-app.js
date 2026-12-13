/* يومي — تطبيق المواعيد والصلوات */
(function () {
  'use strict';

  var TZ = 'Africa/Cairo';
  var LS_EVENTS = 'yawmi.events.v1';
  var LS_SETTINGS = 'yawmi.settings.v1';
  var LS_FIRED = 'yawmi.fired.v1';

  var CITIES = [
    { id: 'cairo', name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
    { id: 'giza', name: 'الجيزة', lat: 30.0131, lng: 31.2089 },
    { id: 'alex', name: 'الإسكندرية', lat: 31.2001, lng: 29.9187 },
    { id: 'mansoura', name: 'المنصورة', lat: 31.0409, lng: 31.3785 },
    { id: 'tanta', name: 'طنطا', lat: 30.7865, lng: 31.0004 },
    { id: 'portsaid', name: 'بورسعيد', lat: 31.2653, lng: 32.3019 },
    { id: 'ismailia', name: 'الإسماعيلية', lat: 30.6043, lng: 32.2715 },
    { id: 'assiut', name: 'أسيوط', lat: 27.1809, lng: 31.1837 },
    { id: 'luxor', name: 'الأقصر', lat: 25.6872, lng: 32.6396 },
    { id: 'aswan', name: 'أسوان', lat: 24.0889, lng: 32.8998 }
  ];

  var TYPES = [
    { id: 'meeting', name: 'اجتماع', color: '#0e5a4e', icon: 'i-users' },
    { id: 'work', name: 'شغل', color: '#1f5fa8', icon: 'i-briefcase' },
    { id: 'social', name: 'ارتباط', color: '#a8552a', icon: 'i-link' },
    { id: 'personal', name: 'شخصي', color: '#6b4fa0', icon: 'i-user' },
    { id: 'prayer', name: 'صلاة', color: '#a97f2a', icon: 'i-moon' }
  ];

  var PRAYERS = [
    { key: 'fajr', name: 'الفجر' },
    { key: 'sunrise', name: 'الشروق' },
    { key: 'dhuhr', name: 'الظهر' },
    { key: 'asr', name: 'العصر' },
    { key: 'maghrib', name: 'المغرب' },
    { key: 'isha', name: 'العشاء' }
  ];

  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var partsFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  function cairoParts(epoch) {
    var o = {}, d = new Date(epoch);
    partsFmt.formatToParts(d).forEach(function (p) {
      if (p.type !== 'literal') o[p.type] = parseInt(p.value, 10);
    });
    return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second };
  }
  function offsetMs(epoch) {
    var p = cairoParts(epoch);
    var asUTC = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
    return asUTC - Math.floor(epoch / 1000) * 1000;
  }
  function ymdOf(epoch) { var p = cairoParts(epoch); return p.y + '-' + pad2(p.m) + '-' + pad2(p.d); }
  function todayStr() { return ymdOf(Date.now()); }
  function parseYmd(s) { var a = String(s).split('-').map(Number); return { y: a[0], m: a[1], d: a[2] }; }
  function addDays(s, n) {
    var p = parseYmd(s);
    var d = new Date(Date.UTC(p.y, p.m - 1, p.d) + n * 86400000);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function weekdayOf(s) { var p = parseYmd(s); return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); }
  function localToEpoch(dateStr, timeStr) {
    var p = parseYmd(dateStr);
    var t = String(timeStr || '00:00').split(':').map(Number);
    var naive = Date.UTC(p.y, p.m - 1, p.d, t[0] || 0, t[1] || 0);
    var guess = naive;
    for (var i = 0; i < 2; i++) guess = naive - offsetMs(guess);
    return guess;
  }
  function fmtTime(epoch) {
    var p = cairoParts(epoch), h12 = p.h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + pad2(p.mi);
  }
  function ampm(epoch) { return cairoParts(epoch).h < 12 ? 'ص' : 'م'; }
  function fmtTimeFull(epoch) { return fmtTime(epoch) + ' ' + ampm(epoch); }
  function fmtClock(mins) {
    var h = Math.floor(mins / 60) % 24, mi = Math.round(mins % 60);
    if (mi === 60) { h = (h + 1) % 24; mi = 0; }
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + pad2(mi) + ' ' + (h < 12 ? 'ص' : 'م');
  }
  function relDayLabel(s) {
    var t = todayStr();
    if (s === t) return 'النهاردة';
    if (s === addDays(t, 1)) return 'بكرة';
    if (s === addDays(t, -1)) return 'امبارح';
    return '';
  }
  function unit(n, one, two, few) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return one;
  }
  function humanCountdown(ms) {
    var total = Math.max(0, Math.round(ms / 60000));
    var h = Math.floor(total / 60), m = total % 60;
    var hs = unit(h, 'ساعة', 'ساعتين', 'ساعات');
    var ms2 = unit(m, 'دقيقة', 'دقيقتين', 'دقايق');
    if (h > 0 && m > 0) return h + ' ' + hs + ' و' + m + ' ' + ms2;
    if (h > 0) return h + ' ' + hs;
    if (m > 0) return m + ' ' + ms2;
    return 'أقل من دقيقة';
  }
  function countLabel(n) {
    if (n === 0) return 'من غير مواعيد';
    if (n === 1) return 'ميعاد واحد';
    if (n === 2) return 'ميعادين';
    return n + ' مواعيد';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(id) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>'; }

  function readJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); if (!raw) return fallback; var v = JSON.parse(raw); return v == null ? fallback : v; }
    catch (err) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {}
  }

  var settings = Object.assign({ name: '', city: 'cairo', sound: true, adhan: true }, readJSON(LS_SETTINGS, {}));
  var events = readJSON(LS_EVENTS, []);
  if (!Array.isArray(events)) events = [];
  function saveEvents() { writeJSON(LS_EVENTS, events); }
  function saveSettings() { writeJSON(LS_SETTINGS, settings); }
  function city() {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === settings.city) return CITIES[i];
    return CITIES[0];
  }

  var prayerCache = {};
  function prayersFor(dateStr) {
    var c = city(), ck = dateStr + '|' + c.id;
    if (prayerCache[ck]) return prayerCache[ck];
    var utc = window.Prayer.timesUTC(dateStr, c.lat, c.lng, { fajr: 19.5, isha: 17.5, asr: 1 });
    var p = parseYmd(dateStr), base = Date.UTC(p.y, p.m - 1, p.d);
    var list = PRAYERS.map(function (item) {
      return { key: item.key, name: item.name, epoch: base + Math.round(utc[item.key]) * 60000 };
    });
    prayerCache[ck] = list;
    return list;
  }
  function nextPrayer() {
    var now = Date.now(), today = prayersFor(todayStr());
    for (var i = 0; i < today.length; i++) {
      if (today[i].key !== 'sunrise' && today[i].epoch > now) return today[i];
    }
    return prayersFor(addDays(todayStr(), 1))[0];
  }
  function typeOf(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return TYPES[3];
  }
  function eventsOn(dateStr) {
    return events.filter(function (e) { return e.date === dateStr; }).sort(function (a, b) {
      if (!a.time && !b.time) return String(a.title).localeCompare(String(b.title), 'ar');
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    });
  }

  /* ---------------- الحالة والعرض ---------------- */
  var view = 'day';
  var selectedDate = todayStr();
  var nextEventId = null;

  function renderDateBar() {
    var p = parseYmd(selectedDate), rel = relDayLabel(selectedDate), n = eventsOn(selectedDate).length;
    var wd = WEEKDAYS[weekdayOf(selectedDate)];
    if (rel) {
      $('#dateLabel').textContent = rel;
      var sub1 = wd + ' ' + p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y;
      if (n) sub1 += ' · ' + countLabel(n);
      $('#dateSub').textContent = sub1;
    } else {
      $('#dateLabel').textContent = wd;
      var sub2 = p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y;
      if (n) sub2 += ' · ' + countLabel(n);
      $('#dateSub').textContent = sub2;
    }
  }

  function renderHero() {
    var now = Date.now();
    if (selectedDate !== todayStr()) {
      var day = prayersFor(selectedDate).filter(function (p) { return p.key !== 'sunrise'; });
      $('#hero').innerHTML =
        '<div class="hero__kicker">مواعيد الصلاة · ' + city().name + '</div>' +
        '<div class="hero__prayers">' + day.map(function (p) {
          return '<div class="hp"><span class="hp__n">' + p.name + '</span><span class="hp__t">' + fmtTime(p.epoch) + '<small>' + ampm(p.epoch) + '</small></span></div>';
        }).join('') + '</div>';
      return;
    }
    var np = nextPrayer();
    var sunrise = prayersFor(todayStr())[1];
    $('#hero').innerHTML =
      '<div class="hero__row">' +
        '<div><div class="hero__kicker">الصلاة القادمة</div>' +
        '<div class="hero__name">' + np.name + '</div></div>' +
        '<div class="hero__time">' + fmtTime(np.epoch) + '<small>' + ampm(np.epoch) + '</small></div>' +
      '</div>' +
      '<div class="hero__count">' +
        '<span class="hero__pill">' + icon('i-clock') + 'باقي ' + humanCountdown(np.epoch - now) + '</span>' +
        '<span class="hero__sun">الشروق ' + fmtTimeFull(sunrise.epoch) + '</span>' +
      '</div>';
  }

  function eventRow(e, isNext) {
    var t = typeOf(e.type), epoch = e.time ? localToEpoch(e.date, e.time) : null;
    var meta = [t.name];
    if (e.place) meta.push(e.place);
    var timeHtml = epoch ? fmtTime(epoch) + '<span>' + ampm(epoch) + '</span>' : '—<span>بدون وقت</span>';
    return '<li class="row row--event' + (e.done ? ' row--done' : '') + (isNext ? ' row--next' : '') +
      '" style="--c:' + t.color + '" data-id="' + e.id + '" tabindex="0" role="button">' +
      '<div class="row__time">' + timeHtml + '</div>' +
      '<div class="row__icon">' + icon(t.icon) + '</div>' +
      '<div class="row__body"><div class="row__title">' + escapeHtml(e.title) + '</div>' +
      '<div class="row__meta">' + meta.map(escapeHtml).join(' · ') + '</div></div>' +
      '<button class="row__done" data-done="' + e.id + '" aria-label="تم"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></button>' +
      '</li>';
  }

  function renderDay() {
    var list = eventsOn(selectedDate);
    var prayers = prayersFor(selectedDate);
    var now = Date.now(), isToday = selectedDate === todayStr();
    var timed = list.filter(function (e) { return !!e.time; });
    var untimed = list.filter(function (e) { return !e.time; });

    var items = prayers.map(function (p) { return { kind: 'prayer', epoch: p.epoch, prayer: p }; })
      .concat(timed.map(function (e) { return { kind: 'event', epoch: localToEpoch(e.date, e.time), event: e }; }))
      .sort(function (a, b) { return a.epoch - b.epoch; });

    var nextIdx = -1;
    if (isToday) for (var i = 0; i < items.length; i++) if (items[i].epoch > now) { nextIdx = i; break; }

    var html = '<div class="dayhead"><h2>ترتيب اليوم</h2><span>' + countLabel(list.length) + '</span></div>';

    html += '<ul class="timeline">';
    items.forEach(function (it, idx) {
      if (it.kind === 'prayer') {
        var p = it.prayer, isSunrise = p.key === 'sunrise';
        html += '<li class="row row--prayer">' +
          '<div class="row__time">' + fmtTime(p.epoch) + '<span>' + ampm(p.epoch) + '</span></div>' +
          '<div class="row__icon">' + icon(isSunrise ? 'i-sunrise' : 'i-moon') + '</div>' +
          '<div class="row__body"><div class="row__title">' + (isSunrise ? 'الشروق' : 'أذان ' + p.name) + '</div></div></li>';
      } else {
        html += eventRow(it.event, idx === nextIdx);
      }
    });
    html += '</ul>';

    if (!list.length) {
      html += '<div class="empty" style="margin-top:10px"><div class="empty__icon">' + icon('i-cal') + '</div>' +
        '<div class="empty__title">مفيش مواعيد في اليوم ده</div>' +
        '<div class="empty__text">اضغط «إضافة ميعاد» وسجّل أول حاجة.</div></div>';
    }

    if (untimed.length) {
      html += '<div class="dayhead" style="margin-top:18px"><h2>مهام من غير وقت</h2><span>' + untimed.length + '</span></div><ul class="timeline">';
      untimed.forEach(function (e) { html += eventRow(e, false); });
      html += '</ul>';
    }
    $('#dayView').innerHTML = html;
  }

  function renderWeek() {
    var t = todayStr();
    var start = addDays(selectedDate, -((weekdayOf(selectedDate) + 1) % 7));
    var html = '<div class="week">';
    for (var i = 0; i < 7; i++) {
      var d = addDays(start, i), p = parseYmd(d), list = eventsOn(d), isToday = d === t;
      html += '<section class="wday' + (isToday ? ' wday--today' : '') + '">' +
        '<div class="wday__head"><strong>' + WEEKDAYS[weekdayOf(d)] + (isToday ? ' · النهاردة' : '') + '</strong>' +
        '<span>' + p.d + ' ' + MONTHS[p.m - 1] + '</span></div><div class="wday__body">';
      if (list.length) {
        list.forEach(function (e) {
          var ty = typeOf(e.type);
          var label = e.time ? fmtClock(parseInt(e.time.split(':')[0], 10) * 60 + parseInt(e.time.split(':')[1], 10)) : '—';
          html += '<button class="witem" data-id="' + e.id + '" style="--c:' + ty.color + '">' +
            '<span class="witem__time">' + label + '</span><span class="witem__dot"></span>' +
            '<span class="witem__title">' + escapeHtml(e.title) + '</span>' +
            '<span class="witem__tag">' + ty.name + '</span></button>';
        });
      } else {
        html += '<div class="wday__empty">مفيش مواعيد</div>';
      }
      var pr = prayersFor(d).filter(function (x) { return x.key !== 'sunrise'; });
      html += '<div class="wpray">' + pr.map(function (x) {
        return '<span><b>' + x.name + '</b> ' + fmtTime(x.epoch) + '</span>';
      }).join('') + '</div></div></section>';
    }
    $('#weekView').innerHTML = html + '</div>';
  }

  function renderGreeting() {
    var el = $('#greet');
    if (!el) return;
    var h = cairoParts(Date.now()).h;
    var hello = h < 12 ? 'صباح الخير' : 'مساء الخير';
    var txt = settings.name ? hello + '، ' + settings.name : hello;
    el.textContent = txt;
  }

  function render() {
    renderGreeting();
    renderDateBar();
    renderHero();
    if (view === 'day') { renderDay(); $('#dayView').hidden = false; $('#weekView').hidden = true; }
    else { renderWeek(); $('#dayView').hidden = true; $('#weekView').hidden = false; }
    $$('.segmented__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === view); });
  }

  /* ---------------- الألواح ---------------- */
  var openSheetId = null;
  function openSheet(id) {
    closeSheet();
    var el = $('#' + id);
    if (!el) return;
    $('#scrim').hidden = false;
    el.hidden = false;
    openSheetId = id;
    document.body.style.overflow = 'hidden';
    var first = el.querySelector('input, button');
    if (first && window.innerWidth > 700) first.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!openSheetId) return;
    $('#' + openSheetId).hidden = true;
    openSheetId = null;
    if (!document.querySelector('.sheet:not([hidden])')) {
      $('#scrim').hidden = true;
      document.body.style.overflow = '';
    }
  }

  /* ---------------- إضافة / تعديل ---------------- */
  var draft = null;

  function renderTypeChips() {
    $('#typeChips').innerHTML = TYPES.map(function (t) {
      return '<button type="button" class="chip' + (draft.type === t.id ? ' is-active' : '') +
        '" data-type="' + t.id + '" style="--c:' + t.color + '">' + icon(t.icon) + t.name + '</button>';
    }).join('');
  }

  function openEdit(ev) {
    draft = ev ? {
      id: ev.id, type: ev.type, title: ev.title, date: ev.date, time: ev.time || '',
      place: ev.place || '', notes: ev.notes || '', alerts: !!ev.alerts, done: !!ev.done
    } : {
      id: null, type: 'meeting', title: '', date: selectedDate, time: '',
      place: '', notes: '', alerts: true, done: false
    };
    $('#editTitle').textContent = ev ? 'تعديل الميعاد' : 'إضافة ميعاد';
    $('#inTitle').value = draft.title;
    $('#inPlace').value = draft.place;
    $('#inNotes').value = draft.notes;
    $('#inAlerts').checked = draft.alerts;
    $('#formErr').hidden = true;
    $('#btnDelete').hidden = !ev;
    $('#btnIcsOne').hidden = !ev;
    renderTypeChips();
    paintDateField();
    paintTimeField();
    openSheet('sheetEdit');
  }

  function paintDateField() {
    var p = parseYmd(draft.date);
    $('#inDate').textContent = WEEKDAYS[weekdayOf(draft.date)] + ' ' + p.d + ' ' + MONTHS[p.m - 1];
  }
  function paintTimeField() {
    if (!draft.time) { $('#inTime').textContent = 'بدون وقت'; return; }
    var parts = draft.time.split(':').map(Number);
    var h12 = parts[0] % 12; if (h12 === 0) h12 = 12;
    $('#inTime').textContent = h12 + ':' + pad2(parts[1]) + ' ' + (parts[0] < 12 ? 'ص' : 'م');
  }

  function saveDraft() {
    var title = $('#inTitle').value.trim();
    if (!title) { $('#formErr').hidden = false; $('#inTitle').focus(); return; }
    var rec = {
      id: draft.id || uid(),
      type: draft.type,
      title: title,
      date: draft.date,
      time: draft.time || '',
      place: $('#inPlace').value.trim(),
      notes: $('#inNotes').value.trim(),
      alerts: $('#inAlerts').checked,
      done: draft.done
    };
    var found = false;
    for (var i = 0; i < events.length; i++) if (events[i].id === rec.id) { events[i] = rec; found = true; }
    if (!found) events.push(rec);
    saveEvents();
    selectedDate = rec.date;
    closeSheet();
    render();
    if (rec.alerts) toast('هيوصلك تنبيه قبل الميعاد بـ6 ساعات وقبلها بـ45 دقيقة، والتطبيق مفتوح.');
  }

  function deleteDraft() {
    if (!draft.id) return;
    events = events.filter(function (e) { return e.id !== draft.id; });
    saveEvents();
    closeSheet();
    render();
    toast('اتحذف.');
  }

  /* ---------------- تقويم التاريخ ---------------- */
  var calCursor = { y: 0, m: 0 };
  var calTarget = 'draft';
  function openCal(target) {
    calTarget = target || 'draft';
    var base = (calTarget === 'draft' && draft) ? draft.date : selectedDate;
    var p = parseYmd(base);
    calCursor = { y: p.y, m: p.m };
    renderCal();
    openSheet('sheetCal');
  }
  function renderCal() {
    var t = todayStr();
    var baseDate = (calTarget === 'draft' && draft) ? draft.date : selectedDate;
    $('#calMonth').textContent = MONTHS[calCursor.m - 1] + ' ' + calCursor.y;
    var first = new Date(Date.UTC(calCursor.y, calCursor.m - 1, 1));
    var startCol = (first.getUTCDay() + 1) % 7;
    var daysInMonth = new Date(Date.UTC(calCursor.y, calCursor.m, 0)).getUTCDate();
    var prevDays = new Date(Date.UTC(calCursor.y, calCursor.m - 1, 0)).getUTCDate();
    var html = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map(function (d) {
      return '<div class="cal__wd">' + d + '</div>';
    }).join('');
    var total = Math.ceil((startCol + daysInMonth) / 7) * 7;
    for (var i = 0; i < total; i++) {
      var dayNum, y = calCursor.y, m = calCursor.m, out = false;
      if (i < startCol) { dayNum = prevDays - startCol + i + 1; m -= 1; if (m === 0) { m = 12; y -= 1; } out = true; }
      else if (i >= startCol + daysInMonth) { dayNum = i - startCol - daysInMonth + 1; m += 1; if (m === 13) { m = 1; y += 1; } out = true; }
      else { dayNum = i - startCol + 1; }
      var ds = y + '-' + pad2(m) + '-' + pad2(dayNum);
      var cls = 'cal__day' + (out ? ' cal__day--out' : '') + (ds === t ? ' cal__day--today' : '') +
        (ds === baseDate ? ' cal__day--sel' : '') + (eventsOn(ds).length ? ' cal__day--has' : '');
      html += '<button type="button" class="' + cls + '" data-date="' + ds + '">' + dayNum + '</button>';
    }
    $('#calGrid').innerHTML = html;
    var quick = [['النهاردة', t], ['بكرة', addDays(t, 1)], ['بعده', addDays(t, 2)]];
    $('#quickDates').innerHTML = quick.map(function (q) {
      return '<button type="button" class="chip chip--plain" data-date="' + q[1] + '">' + q[0] + '</button>';
    }).join('');
  }

  /* ---------------- منتقي الوقت ---------------- */
  var tp = { h: 9, mi: 0 };
  function openTime() {
    if (draft.time) { var p = draft.time.split(':').map(Number); tp = { h: p[0], mi: p[1] }; }
    else { var now = cairoParts(Date.now()); tp = { h: (now.h + 1) % 24, mi: 0 }; }
    paintTime();
    openSheet('sheetTime');
  }
  function paintTime() {
    var h12 = tp.h % 12; if (h12 === 0) h12 = 12;
    $('#tpHour').textContent = h12;
    $('#tpMin').textContent = pad2(tp.mi);
    $('#tpAp').textContent = tp.h < 12 ? 'ص' : 'م';
    var opts = [8, 9, 10, 11, 12, 14, 17, 20];
    $('#quickTimes').innerHTML = opts.map(function (h) {
      var l = h % 12 === 0 ? 12 : h % 12;
      return '<button type="button" class="chip chip--plain" data-hour="' + h + '">' + l + ':00 ' + (h < 12 ? 'ص' : 'م') + '</button>';
    }).join('');
  }
  function stepTime(kind) {
    if (kind === 'h-up') tp.h = (tp.h + 1) % 24;
    else if (kind === 'h-down') tp.h = (tp.h + 23) % 24;
    else if (kind === 'm-up') tp.mi = (tp.mi + 5) % 60;
    else if (kind === 'm-down') tp.mi = (tp.mi + 55) % 60;
    else if (kind === 'ap') tp.h = (tp.h + 12) % 24;
    paintTime();
  }

  /* ---------------- الإعدادات ---------------- */
  function openSettings() {
    $('#inName').value = settings.name || '';
    $('#inCity').innerHTML = CITIES.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === settings.city ? ' selected' : '') + '>' + c.name + '</option>';
    }).join('');
    $('#swSound').checked = !!settings.sound;
    $('#swAdhan').checked = !!settings.adhan;
    openSheet('sheetSettings');
  }

  /* ---------------- تنبيه داخلي ---------------- */
  var fired = readJSON(LS_FIRED, {});
  function saveFired() { writeJSON(LS_FIRED, fired); }
  function pruneFired() {
    var cut = Date.now() - 3 * 86400000;
    Object.keys(fired).forEach(function (k) { if (fired[k] < cut) delete fired[k]; });
  }

  var audioCtx = null;
  function chime() {
    if (!settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var t0 = audioCtx.currentTime;
      [880, 1174].forEach(function (freq, i) {
        var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t0 + i * 0.28);
        gain.gain.linearRampToValueAtTime(0.18, t0 + i * 0.28 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.28 + 0.26);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(t0 + i * 0.28); osc.stop(t0 + i * 0.28 + 0.3);
      });
      if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    } catch (err) {}
  }

  function showAlert(kicker, title, meta) {
    $('#alertKicker').textContent = kicker;
    $('#alertTitle').textContent = title;
    $('#alertMeta').textContent = meta;
    openSheet('sheetAlert');
    chime();
  }

  function checkAlerts() {
    var now = Date.now(), firedChanged = false;
    var keys = [todayStr(), addDays(todayStr(), 1)];
    events.forEach(function (e) {
      if (!e.alerts || !e.time || e.done) return;
      if (keys.indexOf(e.date) === -1) return;
      var start = localToEpoch(e.date, e.time);
      if (now >= start) return;
      var passed = null;
      if (now >= start - 45 * 60000) passed = { k: 'm45', text: 'بعد 45 دقيقة', mins: 45 };
      else if (now >= start - 6 * 3600000) passed = { k: 'h6', text: 'بعد 6 ساعات', mins: 360 };
      if (!passed) return;
      var key = e.id + ':' + passed.k;
      if (fired[key]) return;
      fired[key] = now; firedChanged = true;
      var type = typeOf(e.type).name;
      showAlert('تنبيه موعد', e.title, type + ' · ' + passed.text + ' (' + fmtTimeFull(start) + ')' + (e.place ? ' · ' + e.place : ''));
    });
    if (settings.adhan) {
      prayersFor(todayStr()).forEach(function (p) {
        if (p.key === 'sunrise') return;
        if (now >= p.epoch && now < p.epoch + 90000) {
          var k = 'prayer:' + p.key + ':' + todayStr();
          if (fired[k]) return;
          fired[k] = now; firedChanged = true;
          showAlert('أذان', 'حان الآن موعد أذان ' + p.name, fmtTimeFull(p.epoch) + ' · ' + city().name);
        }
      });
    }
    if (firedChanged) { pruneFired(); saveFired(); }
  }

  var toastTimer = null;
  function toast(text, ms) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, ms || 4200);
  }

  /* ---------------- ملف التقويم ics ---------------- */
  function icsEscape(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }
  function utf8Len(ch) {
    var c = ch.codePointAt(0);
    if (c < 0x80) return 1;
    if (c < 0x800) return 2;
    if (c < 0x10000) return 3;
    return 4;
  }
  function fold(line) {
    var out = [], cur = '', bytes = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i], len = utf8Len(ch);
      if (bytes + len > 73) {
        var cut = cur.lastIndexOf(' ');
        if (cut > 20) { out.push(cur.slice(0, cut)); cur = ' ' + cur.slice(cut) + ch; }
        else { out.push(cur); cur = ' ' + ch; }
        bytes = utf8Len(cur[0]) + 0;
        for (var k = 1; k < cur.length; k++) bytes += utf8Len(cur[k]);
      } else { cur += ch; bytes += len; }
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function dtStamp(epoch) {
    var d = new Date(epoch);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + 'T' +
      pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function dtLocal(epoch) {
    var d = new Date(epoch);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + 'T' +
      pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function icsForEvent(e, stamp) {
    var t = typeOf(e.type);
    var lines = ['BEGIN:VEVENT', 'UID:' + e.id + '@yawmi', 'DTSTAMP:' + stamp];
    var summary = e.title;
    if (e.time) {
      var start = localToEpoch(e.date, e.time);
      lines.push('DTSTART:' + dtLocal(start));
      lines.push('DTEND:' + dtLocal(start + 3600000));
    } else {
      lines.push('DTSTART;VALUE=DATE:' + e.date.replace(/-/g, ''));
      lines.push('DTEND;VALUE=DATE:' + addDays(e.date, 1).replace(/-/g, ''));
    }
    lines.push('SUMMARY:' + icsEscape(summary));
    var desc = [];
    if (e.type) desc.push('النوع: ' + t.name);
    if (e.place) desc.push('المكان: ' + e.place);
    if (e.notes) desc.push(e.notes);
    if (desc.length) lines.push('DESCRIPTION:' + icsEscape(desc.join('\n')));
    if (e.place) lines.push('LOCATION:' + icsEscape(e.place));
    lines.push('CATEGORIES:' + icsEscape(t.name));
    lines.push('TRANSP:OPAQUE');
    lines.push('STATUS:CONFIRMED');
    if (e.time && e.alerts) {
      lines.push('BEGIN:VALARM', 'TRIGGER:-PT6H', 'ACTION:DISPLAY',
        'DESCRIPTION:' + icsEscape('موعدك بعد 6 ساعات: ' + summary), 'END:VALARM');
      lines.push('BEGIN:VALARM', 'TRIGGER:-PT45M', 'ACTION:DISPLAY',
        'DESCRIPTION:' + icsEscape('موعدك بعد 45 دقيقة: ' + summary), 'END:VALARM');
    }
    lines.push('END:VEVENT');
    return lines;
  }
  function buildIcs(list) {
    var stamp = dtStamp(Date.now());
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yawmi//Yawmi Calendar//AR',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape('مواعيدي'),
      'X-WR-TIMEZONE:' + TZ
    ];
    list.forEach(function (e) { lines = lines.concat(icsForEvent(e, stamp)); });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  function exportAllIcs() {
    var list = events.slice().sort(function (a, b) {
      return (a.date + (a.time || '00:00')).localeCompare(b.date + (b.time || '00:00'));
    });
    if (!list.length) { toast('مفيش مواعيد تتصدّر لسه.'); return; }
    download('مواعيدي.ics', buildIcs(list), 'text/calendar;charset=utf-8');
    toast('الملف نزل. افتحه مرة واحدة وهيتضاف لتقويم موبايلك بتنبيهين لكل ميعاد.');
  }
  function exportOneIcs(id) {
    var e = null;
    for (var i = 0; i < events.length; i++) if (events[i].id === id) e = events[i];
    if (!e) return;
    var name = String(e.title).replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'ميعاد';
    download(name + '.ics', buildIcs([e]), 'text/calendar;charset=utf-8');
    toast('الملف نزل. افتحه وهيتضاف لتقويمك بتنبيه 6 ساعات وتنبيه 45 دقيقة.');
  }

  /* ---------------- النسخ الاحتياطي ---------------- */
  function exportBackup() {
    var data = { app: 'yawmi', version: 1, exportedAt: new Date().toISOString(), settings: settings, events: events };
    download('نسخة-يومي-' + todayStr() + '.json', JSON.stringify(data, null, 2), 'application/json');
    toast('النسخة نزلت.');
  }
  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.events)) throw new Error('bad');
        if (!confirm('استيراد ' + data.events.length + ' ميعاد؟ المواعيد الحالية هتتستبدل.')) return;
        events = data.events.filter(function (e) { return e && e.title && e.date; }).map(function (e) {
          return {
            id: e.id || uid(), type: typeOf(e.type).id, title: String(e.title), date: e.date,
            time: e.time || '', place: e.place || '', notes: e.notes || '',
            alerts: !!e.alerts, done: !!e.done
          };
        });
        if (data.settings) { settings = Object.assign(settings, data.settings); saveSettings(); }
        saveEvents(); render(); toast('اتستوردت ' + events.length + ' ميعاد.');
      } catch (err) { toast('الملف مش نسخة يومي صحيحة.'); }
    };
    reader.readAsText(file);
  }

  /* ---------------- الربط ---------------- */
  var snoozes = [];

  function findEvent(id) {
    for (var i = 0; i < events.length; i++) if (events[i].id === id) return events[i];
    return null;
  }

  function wire() {
    $('#btnAdd').addEventListener('click', function () { openEdit(null); });
    $('#btnSettings').addEventListener('click', openSettings);
    $('#btnPrevDay').addEventListener('click', function () { selectedDate = addDays(selectedDate, -1); render(); });
    $('#btnNextDay').addEventListener('click', function () { selectedDate = addDays(selectedDate, 1); render(); });
    $('#btnPickDate').addEventListener('click', function () { openCal('main'); });

    $$('.segmented__btn').forEach(function (b) {
      b.addEventListener('click', function () { view = b.dataset.view; render(); });
    });

    $('#dayView').addEventListener('click', function (ev) {
      var done = ev.target.closest('[data-done]');
      if (done) {
        var rec = findEvent(done.getAttribute('data-done'));
        if (rec) { rec.done = !rec.done; saveEvents(); render(); }
        return;
      }
      var row = ev.target.closest('[data-id]');
      if (row) { var e2 = findEvent(row.getAttribute('data-id')); if (e2) openEdit(e2); }
    });
    $('#weekView').addEventListener('click', function (ev) {
      var row = ev.target.closest('[data-id]');
      if (row) { var e3 = findEvent(row.getAttribute('data-id')); if (e3) openEdit(e3); }
    });

    $('#typeChips').addEventListener('click', function (ev) {
      var chip = ev.target.closest('[data-type]');
      if (!chip) return;
      draft.type = chip.getAttribute('data-type');
      renderTypeChips();
    });
    $('#inDate').addEventListener('click', function () { openCal('draft'); });
    $('#inTime').addEventListener('click', openTime);
    $('#formEdit').addEventListener('submit', function (ev) { ev.preventDefault(); saveDraft(); });
    $('#btnDelete').addEventListener('click', function () {
      if (confirm('تحذف الميعاد ده؟')) deleteDraft();
    });
    $('#btnIcsOne').addEventListener('click', function () { if (draft && draft.id) exportOneIcs(draft.id); });

    $('#calGrid').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-date]');
      if (!b) return;
      var ds = b.getAttribute('data-date');
      if (calTarget === 'draft') { draft.date = ds; paintDateField(); }
      else { selectedDate = ds; render(); }
      closeSheet();
    });
    $('#quickDates').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-date]');
      if (!b) return;
      var ds = b.getAttribute('data-date');
      if (calTarget === 'draft') { draft.date = ds; paintDateField(); }
      else { selectedDate = ds; render(); }
      closeSheet();
    });
    $('#calPrev').addEventListener('click', function () {
      calCursor.m -= 1; if (calCursor.m === 0) { calCursor.m = 12; calCursor.y -= 1; } renderCal();
    });
    $('#calNext').addEventListener('click', function () {
      calCursor.m += 1; if (calCursor.m === 13) { calCursor.m = 1; calCursor.y += 1; } renderCal();
    });

    $('#sheetTime').addEventListener('click', function (ev) {
      var st = ev.target.closest('[data-tp]');
      if (st) { stepTime(st.getAttribute('data-tp')); return; }
      var q = ev.target.closest('[data-hour]');
      if (q) { tp.h = parseInt(q.getAttribute('data-hour'), 10); tp.mi = 0; paintTime(); }
    });
    $('#tpDone').addEventListener('click', function () {
      draft.time = pad2(tp.h) + ':' + pad2(tp.mi);
      paintTimeField();
      closeSheet();
    });
    $('#tpClear').addEventListener('click', function () {
      draft.time = '';
      paintTimeField();
      closeSheet();
    });

    $('#inName').addEventListener('input', function () { settings.name = $('#inName').value.trim(); saveSettings(); });
    $('#inCity').addEventListener('change', function () {
      settings.city = $('#inCity').value;
      prayerCache = {};
      saveSettings(); render(); toast('مواعيد الصلاة اتحسبت على ' + city().name + '.');
    });
    $('#swSound').addEventListener('change', function () { settings.sound = $('#swSound').checked; saveSettings(); });
    $('#swAdhan').addEventListener('change', function () { settings.adhan = $('#swAdhan').checked; saveSettings(); });

    $('#btnInstallHelp').addEventListener('click', function () {
      var ua = navigator.userAgent || '';
      var isIOS = /iPad|iPhone|iPod/.test(ua);
      toast(isIOS
        ? 'من زر المشاركة في سفاري اختار «إضافة إلى الشاشة الرئيسية».'
        : 'من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 8000);
    });
    $('#btnIcsAll').addEventListener('click', exportAllIcs);
    $('#btnExport').addEventListener('click', exportBackup);
    $('#btnImport').addEventListener('click', function () { $('#fileImport').click(); });
    $('#fileImport').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (f) importBackup(f);
      ev.target.value = '';
    });

    $('#alertOk').addEventListener('click', closeSheet);
    $('#alertSnooze').addEventListener('click', function () {
      snoozes.push({ at: Date.now() + 5 * 60000, kicker: $('#alertKicker').textContent, title: $('#alertTitle').textContent, meta: $('#alertMeta').textContent });
      closeSheet();
      toast('هنبّهك تاني بعد 5 دقايق.');
    });

    $('#scrim').addEventListener('click', closeSheet);
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeSheet); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeSheet(); });

    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      window.__installPrompt = ev;
      $('#btnInstall').hidden = false;
    });
    $('#btnInstall').addEventListener('click', function () {
      var p = window.__installPrompt;
      if (p) { p.prompt(); window.__installPrompt = null; $('#btnInstall').hidden = true; }
      else toast('من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية».');
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { checkAlerts(); renderHero(); }
    });
  }

  function tick() {
    if (!document.hidden) {
      checkAlerts();
      renderHero();
      if (snoozes.length) {
        var now = Date.now(), keep = [];
        snoozes.forEach(function (s) {
          if (s.at <= now) showAlert(s.kicker, s.title, s.meta);
          else keep.push(s);
        });
        snoozes = keep;
      }
    }
  }

  function init() {
    wire();
    render();
    pruneFired();
    setTimeout(checkAlerts, 1200);
    setInterval(tick, 20000);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  window.__yawmiDebug = { ics: buildIcs, events: function () { return events; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
