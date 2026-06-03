/* MoonGrow — lógica de la aplicación */
(function () {
  'use strict';
  var moon = window.MoonGrow.moon;
  var plants = window.MoonGrow.plants;

  var MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var WEEKDAYS = ['L','M','X','J','V','S','D'];

  var state = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    selectedPlant: null
  };

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // ---------- almacenamiento de recordatorios (localStorage, sin BD) ----------
  var STORE = 'moongrow_reminders';
  function loadReminders() {
    try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; }
  }
  function saveReminders(list) { localStorage.setItem(STORE, JSON.stringify(list)); }

  // ---------- toast ----------
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  // ============================================================
  //  LUNA DE HOY (héroe)
  // ============================================================
  function renderTodayMoon() {
    var now = new Date();
    var p = moon.phaseFor(now);
    $('#moon-name').textContent = p.name;
    $('#moon-sub').textContent = (p.waxing ? 'Creciente' : 'Menguante') + ' · ' + capitalize(formatDate(now));
    $('#moon-pct').textContent = 'Iluminación: ' + Math.round(p.illumination * 100) + '%';
    paintMoon($('#moon-shadow'), p);
    // consejo del día
    var adv = moon.gardeningAdvice(p.key);
    $('#today-advice').innerHTML = '<strong>' + adv.titulo + ':</strong> ' + adv.texto + ' <span class="water-tip">💧 ' + adv.riego + '</span>';
  }

  // Simula la sombra de la fase moviendo un disco oscuro sobre la luna
  function paintMoon(shadowEl, p) {
    var frac = p.fraction; // 0 nueva .. 0.5 llena .. 1 nueva
    var illum = p.illumination;
    // desplazamiento horizontal del disco de sombra
    if (frac <= 0.5) {
      // creciente: luz crece por la derecha
      var offset = (1 - illum) * 100; // 100% (nueva) -> 0 (llena)
      shadowEl.style.transform = 'translateX(' + offset + '%)';
    } else {
      var offset2 = (1 - illum) * 100;
      shadowEl.style.transform = 'translateX(-' + offset2 + '%)';
    }
    shadowEl.style.opacity = (illum > 0.97) ? 0 : 1;
  }

  // ============================================================
  //  CALENDARIO LUNAR
  // ============================================================
  function renderCalendar() {
    $('#cal-month').textContent = MONTHS[state.month] + ' ' + state.year;
    var wd = $('#weekdays'); wd.innerHTML = '';
    WEEKDAYS.forEach(function (d) { var el = document.createElement('div'); el.textContent = d; wd.appendChild(el); });

    var grid = $('#cal-grid'); grid.innerHTML = '';
    var cells = moon.monthGrid(state.year, state.month, 1);
    cells.forEach(function (c) {
      var el = document.createElement('button');
      if (!c) { el.className = 'cell empty'; el.disabled = true; grid.appendChild(el); return; }
      el.className = 'cell' + (c.isToday ? ' today' : '') + (c.principal ? ' principal' : '');
      el.setAttribute('type', 'button');
      el.setAttribute('aria-label', c.day + ' ' + MONTHS[state.month] + ', ' + c.phase.name);
      var emoji = c.principal ? c.principal.emoji : c.phase.emoji;
      el.innerHTML = '<span class="d">' + c.day + '</span><span class="m">' + emoji + '</span>' +
        (c.principal ? '<span class="badge">' + shortPhase(c.principal.name) + '</span>' : '');
      el.addEventListener('click', function () {
        $$('.cell.selected').forEach(function (x) { x.classList.remove('selected'); });
        el.classList.add('selected');
        showDayDetail(c);
      });
      grid.appendChild(el);
    });
    // seleccionar hoy si está en este mes
    var todayCell = cells.filter(function (c) { return c && c.isToday; })[0];
    if (todayCell) showDayDetail(todayCell);
    else { var first = cells.filter(Boolean)[0]; if (first) showDayDetail(first); }
  }

  function showDayDetail(c) {
    var adv = moon.gardeningAdvice(c.phase.key);
    var box = $('#day-detail');
    box.innerHTML =
      '<h3>' + (c.principal ? c.principal.emoji : c.phase.emoji) + ' ' + c.day + ' de ' + MONTHS[state.month] +
      ' — ' + (c.principal ? c.principal.name : c.phase.name) + '</h3>' +
      '<div class="advice"><strong>' + adv.titulo + ':</strong> ' + adv.texto + '</div>' +
      '<div class="water-tip">💧 ' + adv.riego + ' · Iluminación ' + Math.round(c.phase.illumination * 100) + '%</div>';
  }

  function shortPhase(name) {
    if (/nueva/i.test(name)) return 'Nueva';
    if (/llena/i.test(name)) return 'Llena';
    if (/creciente/i.test(name)) return 'C. Cre.';
    if (/menguante/i.test(name)) return 'C. Men.';
    return '';
  }

  // ============================================================
  //  BUSCADOR DE PLANTAS
  // ============================================================
  function renderChips() {
    var box = $('#plant-chips'); box.innerHTML = '';
    plants.all().slice(0, 12).forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'chip'; b.textContent = p.emoji + ' ' + p.nombre;
      b.addEventListener('click', function () { $('#plant-input').value = p.nombre; doSearch(); });
      box.appendChild(b);
    });
  }

  function doSearch() {
    var q = $('#plant-input').value;
    var res = plants.search(q);
    var out = $('#plant-result');
    if (!res.match) {
      var sug = res.suggestions.length
        ? '<p class="empty-state">No encontré "<strong>' + escapeHtml(q) + '</strong>". ¿Quizás?: ' +
          res.suggestions.map(function (p) { return '<button class="chip" data-id="' + p.id + '">' + p.emoji + ' ' + p.nombre + '</button>'; }).join(' ') + '</p>'
        : '<p class="empty-state">No encontré esa planta en el catálogo. Prueba con tomate, albahaca, suculenta, rosal…</p>';
      out.innerHTML = sug;
      $$('.chip[data-id]', out).forEach(function (b) {
        b.addEventListener('click', function () { $('#plant-input').value = plants.byId(b.dataset.id).nombre; doSearch(); });
      });
      return;
    }
    renderPlant(res.match);
  }

  function renderPlant(p) {
    state.selectedPlant = p;
    var adv = moon.gardeningAdvice(p.faseSiembra);
    var out = $('#plant-result');
    out.innerHTML =
      '<div class="plant-card">' +
        '<div class="head"><span class="emoji">' + p.emoji + '</span><div><h2>' + p.nombre + '</h2>' +
          '<div class="tipo">' + p.tipo + '</div></div></div>' +
        '<div class="facts">' +
          fact('water', '💧 Riego', 'Cada ~' + p.riegoVerano + ' días en verano · cada ~' + p.riegoInvierno + ' días en invierno. ' + p.agua) +
          fact('', '☀️ Luz', p.luz) +
          fact('fert', '🌱 Abono recomendado', p.abono) +
          fact('moon', '🌙 Jardinería lunar', p.consejo) +
        '</div>' +
        '<div class="btn-row">' +
          '<button class="btn green" id="add-water">💧 Crear recordatorio de riego</button>' +
          '<button class="btn secondary" id="add-ics">📅 Añadir al calendario (.ics)</button>' +
        '</div>' +
      '</div>';
    $('#add-water').addEventListener('click', function () { addReminder(p); });
    $('#add-ics').addEventListener('click', function () { downloadICS(p); });
  }

  function fact(cls, label, value) {
    return '<div class="fact ' + cls + '"><div class="label">' + label + '</div><div class="value">' + escapeHtml(value) + '</div></div>';
  }

  // ============================================================
  //  RECORDATORIOS DE RIEGO
  // ============================================================
  function addReminder(p) {
    var month = new Date().getMonth();
    var summer = month >= 3 && month <= 9; // abr-oct aprox
    var every = summer ? p.riegoVerano : p.riegoInvierno;
    var list = loadReminders();
    if (list.some(function (r) { return r.id === p.id; })) { toast('Ya tienes un recordatorio para ' + p.nombre); switchView('riegos'); return; }
    list.push({ id: p.id, nombre: p.nombre, emoji: p.emoji, every: every, created: Date.now(), next: Date.now() + every * 86400000 });
    saveReminders(list);
    toast('Recordatorio de riego creado para ' + p.nombre + ' (cada ' + every + ' días)');
    renderReminders();
    requestNotificationPermission();
    switchView('riegos');
  }

  function renderReminders() {
    var list = loadReminders();
    var box = $('#reminder-list');
    if (!list.length) { box.innerHTML = '<p class="empty-state">Aún no tienes recordatorios. Busca una planta y pulsa “Crear recordatorio de riego”.</p>'; return; }
    box.innerHTML = '';
    list.forEach(function (r) {
      var next = new Date(r.next);
      var el = document.createElement('div');
      el.className = 'reminder';
      el.innerHTML = '<span class="emoji">' + r.emoji + '</span>' +
        '<div class="meta"><div class="name">' + r.nombre + '</div>' +
        '<div class="freq">Cada ' + r.every + ' días · próximo: ' + capitalize(formatDate(next)) + '</div></div>' +
        '<button class="btn secondary" data-ics="' + r.id + '">📅</button>' +
        '<button class="del" data-del="' + r.id + '" aria-label="Eliminar">✕</button>';
      box.appendChild(el);
    });
    $$('[data-del]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        saveReminders(loadReminders().filter(function (r) { return r.id !== b.dataset.del; }));
        renderReminders(); toast('Recordatorio eliminado');
      });
    });
    $$('[data-ics]', box).forEach(function (b) {
      b.addEventListener('click', function () { downloadICS(plants.byId(b.dataset.ics)); });
    });
    scheduleNotifications();
  }

  // ---------- exportar evento .ics (calendario) ----------
  function downloadICS(p) {
    var month = new Date().getMonth();
    var summer = month >= 3 && month <= 9;
    var every = summer ? p.riegoVerano : p.riegoInvierno;
    var dtStart = new Date();
    dtStart.setDate(dtStart.getDate() + every);
    dtStart.setHours(9, 0, 0, 0);
    var ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MoonGrow//Riego//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:moongrow-' + p.id + '-' + Date.now() + '@moongrow',
      'DTSTAMP:' + icsDate(new Date()),
      'DTSTART:' + icsDate(dtStart),
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY;INTERVAL=' + every,
      'SUMMARY:' + p.emoji + ' Regar ' + p.nombre,
      'DESCRIPTION:' + escapeICS('Recordatorio de MoonGrow. ' + p.agua + ' Abono: ' + p.abono),
      'BEGIN:VALARM',
      'TRIGGER:-PT0M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Toca regar ' + p.nombre,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'riego-' + p.id + '.ics';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Evento de calendario descargado para ' + p.nombre);
  }

  function icsDate(d) {
    function z(n) { return (n < 10 ? '0' : '') + n; }
    return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + 'T' +
      z(d.getUTCHours()) + z(d.getUTCMinutes()) + z(d.getUTCSeconds()) + 'Z';
  }
  function escapeICS(s) { return (s || '').replace(/[,;\\]/g, function (m) { return '\\' + m; }).replace(/\n/g, '\\n'); }

  // ---------- notificaciones del navegador ----------
  function requestNotificationPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then(function (perm) {
        if (perm === 'granted') { toast('Notificaciones activadas 🔔'); scheduleNotifications(); }
      });
    }
  }

  var notifTimers = [];
  function scheduleNotifications() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    notifTimers.forEach(clearTimeout); notifTimers = [];
    var now = Date.now();
    loadReminders().forEach(function (r) {
      var delay = r.next - now;
      // programa solo si es dentro de las próximas 24 h (límite práctico de setTimeout)
      if (delay > 0 && delay < 86400000) {
        notifTimers.push(setTimeout(function () {
          new Notification('💧 MoonGrow', { body: 'Toca regar ' + r.nombre, icon: '/icons/icon-192.png', tag: 'water-' + r.id });
          // reprogramar el siguiente ciclo
          var list = loadReminders().map(function (x) {
            if (x.id === r.id) x.next = Date.now() + x.every * 86400000;
            return x;
          });
          saveReminders(list); renderReminders();
        }, delay));
      }
    });
  }

  function toggleNotifications() {
    if (!('Notification' in window)) { toast('Tu navegador no soporta notificaciones'); return; }
    if (Notification.permission === 'granted') { toast('Las notificaciones ya están activas 🔔'); scheduleNotifications(); }
    else requestNotificationPermission();
  }

  // ============================================================
  //  NAVEGACIÓN
  // ============================================================
  function switchView(name) {
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    $$('.tabbar button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === name); });
    if (name === 'riegos') renderReminders();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try { history.replaceState(null, '', '?view=' + name); } catch (e) {}
  }

  // ============================================================
  //  UTILIDADES
  // ============================================================
  function formatDate(d) {
    return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function escapeHtml(s) { return (s || '').replace(/[&<>"']/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]; }); }

  // ============================================================
  //  INICIALIZACIÓN
  // ============================================================
  function init() {
    renderTodayMoon();
    renderCalendar();
    renderChips();
    renderReminders();

    $('#prev-month').addEventListener('click', function () {
      state.month--; if (state.month < 0) { state.month = 11; state.year--; } renderCalendar();
    });
    $('#next-month').addEventListener('click', function () {
      state.month++; if (state.month > 11) { state.month = 0; state.year++; } renderCalendar();
    });
    $('#today-btn').addEventListener('click', function () {
      state.year = new Date().getFullYear(); state.month = new Date().getMonth(); renderCalendar();
    });

    $('#search-btn').addEventListener('click', doSearch);
    $('#plant-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') doSearch(); });

    $('#notif-btn').addEventListener('click', toggleNotifications);

    $$('.tabbar button').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.view); });
    });

    // vista inicial según query (?view=) — por defecto LUNA
    var params = new URLSearchParams(location.search);
    var view = params.get('view');
    switchView(view === 'plantas' || view === 'riegos' ? view : 'luna');

    // PWA install prompt
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); window._deferredPrompt = e;
      var banner = $('#install-banner'); if (banner) banner.classList.add('show');
    });
    var installBtn = $('#install-btn');
    if (installBtn) installBtn.addEventListener('click', function () {
      var dp = window._deferredPrompt; if (!dp) return;
      dp.prompt(); dp.userChoice.then(function () { window._deferredPrompt = null; $('#install-banner').classList.remove('show'); });
    });

    // registrar service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    }

    // refrescar luna a medianoche / al volver a la pestaña
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderTodayMoon(); scheduleNotifications(); } });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
