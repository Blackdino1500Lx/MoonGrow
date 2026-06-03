/*
 * MoonGrow — Motor de fases lunares
 * Cálculo astronómico de la fase lunar para cualquier fecha.
 * Basado en el mes sinódico (29.53058867 días) y una luna nueva de referencia.
 * Precisión suficiente (±1 día) para uso de jardinería.
 */
(function (global) {
  'use strict';

  var SYNODIC = 29.53058867;            // duración media del mes sinódico (días)
  // Luna nueva de referencia: 2000-01-06 18:14 UTC
  var REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0) / 86400000; // en días desde epoch

  var PHASES = [
    { key: 'nueva',      name: 'Luna nueva',         emoji: '🌑', sym: '●' },
    { key: 'creciente',  name: 'Creciente cóncava',  emoji: '🌒', sym: '◐' },
    { key: 'cuarto-cre', name: 'Cuarto creciente',   emoji: '🌓', sym: '◑' },
    { key: 'gibosa-cre', name: 'Gibosa creciente',   emoji: '🌔', sym: '◑' },
    { key: 'llena',      name: 'Luna llena',         emoji: '🌕', sym: '○' },
    { key: 'gibosa-men', name: 'Gibosa menguante',   emoji: '🌖', sym: '◒' },
    { key: 'cuarto-men', name: 'Cuarto menguante',   emoji: '🌗', sym: '◓' },
    { key: 'menguante',  name: 'Menguante cóncava',  emoji: '🌘', sym: '◒' }
  ];

  // Edad lunar (días desde la última luna nueva) para una fecha dada.
  function moonAge(date) {
    var days = date.getTime() / 86400000;
    var age = (days - REF_NEW_MOON) % SYNODIC;
    if (age < 0) age += SYNODIC;
    return age;
  }

  // Fracción del ciclo (0 = nueva, 0.5 = llena, ~1 = nueva otra vez)
  function moonFraction(date) {
    return moonAge(date) / SYNODIC;
  }

  // Iluminación visible (0..1): 0 nueva, 1 llena
  function illumination(date) {
    var phase = moonFraction(date) * 2 * Math.PI;
    return (1 - Math.cos(phase)) / 2;
  }

  // Devuelve el objeto de fase (uno de los 8 estados) para una fecha
  function phaseFor(date) {
    var frac = moonFraction(date);
    // 8 segmentos de 1/8 cada uno, centrados en las fases principales
    var index = Math.floor(((frac * 8) + 0.5)) % 8;
    var p = PHASES[index];
    var waxing = frac < 0.5; // creciente antes de la llena
    return {
      key: p.key,
      name: p.name,
      emoji: p.emoji,
      illumination: illumination(date),
      fraction: frac,
      age: moonAge(date),
      waxing: waxing,
      isPrincipal: index % 2 === 0 // nueva, cuarto cre, llena, cuarto men
    };
  }

  // ¿Es la fecha una fase principal exacta (nueva/llena/cuartos)? Detecta el cruce.
  function principalPhaseOnDay(date) {
    var d0 = new Date(date); d0.setHours(0, 0, 0, 0);
    var d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    var targets = [0, 0.25, 0.5, 0.75];
    var names = {
      0: { name: 'Luna nueva', emoji: '🌑', key: 'nueva' },
      0.25: { name: 'Cuarto creciente', emoji: '🌓', key: 'cuarto-cre' },
      0.5: { name: 'Luna llena', emoji: '🌕', key: 'llena' },
      0.75: { name: 'Cuarto menguante', emoji: '🌗', key: 'cuarto-men' }
    };
    var f0 = moonFraction(d0);
    var f1 = moonFraction(d1);
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      // detectar cruce del objetivo dentro del día (manejando el wrap en 0/1)
      if (t === 0) {
        if (f0 > f1) return names[0]; // wrap → luna nueva
      } else {
        if (f0 <= t && f1 > t) return names[t];
      }
    }
    return null;
  }

  // Genera la matriz del calendario para un mes (año, mes 0-11)
  // weekStart: 1 = lunes (por defecto), 0 = domingo
  function monthGrid(year, month, weekStart) {
    if (weekStart === undefined) weekStart = 1;
    var first = new Date(year, month, 1);
    var startDay = (first.getDay() - weekStart + 7) % 7;
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var cells = [];
    // huecos previos
    for (var i = 0; i < startDay; i++) cells.push(null);
    for (var d = 1; d <= daysInMonth; d++) {
      var date = new Date(year, month, d, 12, 0, 0); // mediodía local para estabilidad
      var phase = phaseFor(date);
      var principal = principalPhaseOnDay(date);
      cells.push({
        day: d,
        date: date,
        phase: phase,
        principal: principal,
        isToday: isSameDay(date, new Date())
      });
    }
    // completar última semana
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }

  // Próximas fases principales a partir de una fecha (n eventos)
  function upcomingPrincipalPhases(from, count) {
    var results = [];
    var d = new Date(from); d.setHours(12, 0, 0, 0);
    var guard = 0;
    while (results.length < count && guard < 400) {
      var p = principalPhaseOnDay(d);
      if (p) results.push({ date: new Date(d), name: p.name, emoji: p.emoji, key: p.key });
      d.setDate(d.getDate() + 1);
      guard++;
    }
    return results;
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  // Recomendación de jardinería según la fase (jardinería lunar tradicional)
  function gardeningAdvice(phaseKey) {
    var map = {
      'nueva': {
        titulo: 'Descanso y preparación',
        texto: 'La savia está en las raíces. Buen momento para preparar la tierra, desbrozar, podar y abonar el suelo. Evita sembrar.',
        riego: 'Riego moderado.'
      },
      'creciente': {
        titulo: 'Siembra de hoja',
        texto: 'La savia empieza a subir. Ideal para sembrar y trasplantar hortalizas de hoja (lechuga, espinaca, acelga) y plantas de las que aprovechas la parte aérea.',
        riego: 'Aumenta el riego progresivamente.'
      },
      'cuarto-cre': {
        titulo: 'Crecimiento foliar',
        texto: 'Excelente para germinación, injertos y siembra de cereales y flores. Las plantas absorben bien el agua y los nutrientes.',
        riego: 'Riego generoso.'
      },
      'gibosa-cre': {
        titulo: 'Antes de la llena',
        texto: 'Máxima absorción de agua. Buen momento para abonar con fertilizantes líquidos y para trasplantes que necesiten arraigar rápido.',
        riego: 'Riego abundante; las plantas aprovechan mejor el agua.'
      },
      'llena': {
        titulo: 'Cosecha y abonado',
        texto: 'Máxima vitalidad de la parte aérea. Ideal para cosechar frutos y hierbas aromáticas (más jugo y aroma) y para abonar. Evita podar.',
        riego: 'Riego abundante.'
      },
      'gibosa-men': {
        titulo: 'Energía hacia la raíz',
        texto: 'La savia empieza a bajar. Buen momento para sembrar raíces (zanahoria, rábano, patata) y para esquejes.',
        riego: 'Reduce ligeramente el riego.'
      },
      'cuarto-men': {
        titulo: 'Raíces y poda',
        texto: 'Ideal para podar, trasplantar, sembrar bulbos y tubérculos, y eliminar malas hierbas (rebrotan menos).',
        riego: 'Riego moderado.'
      },
      'menguante': {
        titulo: 'Mantenimiento',
        texto: 'Buen momento para podar, abonar el suelo, controlar plagas y hacer labores de mantenimiento. La planta está en reposo relativo.',
        riego: 'Riego ligero.'
      }
    };
    return map[phaseKey] || map['nueva'];
  }

  global.MoonGrow = global.MoonGrow || {};
  global.MoonGrow.moon = {
    SYNODIC: SYNODIC,
    moonAge: moonAge,
    moonFraction: moonFraction,
    illumination: illumination,
    phaseFor: phaseFor,
    principalPhaseOnDay: principalPhaseOnDay,
    monthGrid: monthGrid,
    upcomingPrincipalPhases: upcomingPrincipalPhases,
    gardeningAdvice: gardeningAdvice
  };
})(typeof window !== 'undefined' ? window : this);
