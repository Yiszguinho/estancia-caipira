/* Estância Caipira · "Almoço | Jantar"
   O site sabe se é hora do almoço ou do jantar (fuso de São Paulo) e se arruma para a refeição. */
(function () {
  'use strict';
  var d = document.documentElement;
  var RM = d.classList.contains('rm');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ================= Dados da casa (editar aqui) ================= */
  var WA = '5511961933025';                 // WhatsApp confirmado pelo usuário em 28/11/2026
  var HORA_JANTAR = +d.dataset.horaJantar || 18; // vem do <head> (fonte única)
  var ABRE = 11, FECHA = 23;
  // Feriados com preço de feriado (nacionais, estaduais de SP e municipais de São Paulo), gerados para qualquer ano
  var FIXOS = ['01-01', '01-25', '04-21', '05-01', '07-09', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
  var _fer = {};
  function feriadosDoAno(y) {
    if (_fer[y]) return _fer[y];
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d4 = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d4 - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1;
    var pascoa = Date.UTC(y, mes - 1, dd), DIA = 864e5;
    var iso = function (ms) { return new Date(ms).toISOString().slice(0, 10); };
    var lista = FIXOS.map(function (md) { return y + '-' + md; });
    lista.push(iso(pascoa - 2 * DIA));   // Sexta-feira Santa
    lista.push(iso(pascoa + 60 * DIA));  // Corpus Christi
    return (_fer[y] = lista);
  }
  // Fim de ano: ceias em 24 e 31/12; 25/12 e 1/1 sem horário confirmado pela casa
  function especial(iso) {
    var md = iso.slice(5);
    return md === '12-24' || md === '12-31' ? 'ceia' : (md === '12-25' || md === '01-01') ? 'confirmar' : null;
  }
  // Preço adulto por pessoa (fonte: cardápio da casa, conferido em 28/11/2026). null = consultar.
  function precoAdulto(ref, wd, fer) {
    if (ref === 'almoço') return fer ? 59.9 : (wd === 0 || wd === 6) ? 59.9 : 42.9;
    return fer ? null : (wd === 5 || wd === 6) ? 49.9 : 42.9;
  }
  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var brl = function (v) { return 'R$ ' + v.toFixed(2).replace('.', ','); };

  /* ================= Hora real em São Paulo ================= */
  function agora() {
    var o = {};
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    } catch (e) {
      var n = new Date(); o = { year: n.getFullYear(), month: n.getMonth() + 1, day: n.getDate(), hour: n.getHours(), minute: n.getMinutes() };
    }
    return dia(+o.year, +o.month, +o.day, +o.hour, +o.minute);
  }
  function dia(y, m, dd, h, mi) {
    var u = new Date(Date.UTC(y, m - 1, dd));
    var iso = u.toISOString().slice(0, 10);
    return { y: u.getUTCFullYear(), m: u.getUTCMonth() + 1, d: u.getUTCDate(), h: h || 0, min: mi || 0, iso: iso, wd: u.getUTCDay(),
      fer: feriadosDoAno(u.getUTCFullYear()).indexOf(iso) > -1, esp: especial(iso) };
  }
  function amanha(t) { return dia(t.y, t.m, t.d + 1, 0, 0); }
  function nomeDia(t) { return t.fer ? 'feriado' : DIAS[t.wd]; }
  function precoHtml(ref, t) {
    var v = precoAdulto(ref, t.wd, t.fer);
    return v == null ? '<b>consulte</b>' : '<b>' + brl(v) + '</b>';
  }

  /* ================= Face: almoço (dia) | jantar (noite) ================= */
  var face = d.classList.contains('noite') ? 'noite' : 'dia';
  var escolhida = /[?&]face=(dia|noite)/.test(location.search);
  var refeicao = function () { return face === 'noite' ? 'jantar' : 'almoço'; };
  var faceDaHora = function (h) { return (h >= HORA_JANTAR || h < 5) ? 'noite' : 'dia'; };
  var meta = $('meta[name="theme-color"]');

  function msgWa(tipo) {
    if (tipo === 'ceia') return 'Olá, Estância Caipira! Vi o site e quero reservar a ceia de fim de ano (Natal ou Réveillon).\nCeia: \nAdultos: \nCrianças e idades: ';
    if (tipo === 'grupo') return 'Olá, Estância Caipira! Vi o site e quero reservar para um grupo ou aniversário.\nData: \nAlmoço ou jantar: \nNúmero de pessoas: ';
    return 'Olá, Estância Caipira! Vi o site e quero reservar uma mesa para o ' + refeicao() + '.\nDia: \nNúmero de pessoas: ';
  }

  var fitaUltima = null;
  function atualizar() {
    var t = agora(), ref = refeicao(), a = amanha(t);
    // fita do preço
    var txt;
    if (t.h >= FECHA && a.esp) txt = 'Fechado agora · amanhã é fim de ano: horário e preços especiais · <a href="#ceia">confirme</a>';
    else if (t.h >= FECHA) txt = 'Fechado agora · abrimos amanhã às 11h · almoço de ' + nomeDia(a) + ' ' + precoHtml('almoço', a);
    else if (t.esp === 'ceia' && (ref === 'jantar' || t.h >= HORA_JANTAR)) txt = 'Hoje à noite: <b>' + (t.m === 12 && t.d === 24 ? 'Ceia de Natal' : 'Ceia de Réveillon') + '</b> · só com reserva · <a href="#ceia">ver preços</a>';
    else if (t.esp) txt = 'Fim de ano: horário e preços especiais · confirme pelo WhatsApp antes de vir';
    else if (t.h < ABRE) txt = 'Abrimos hoje às 11h · almoço de ' + nomeDia(t) + ' ' + precoHtml('almoço', t);
    else if (precoAdulto(ref, t.wd, t.fer) == null) txt = 'Hoje, ' + nomeDia(t) + ' · preço do ' + ref + ': <a href="#precos">consulte</a> · bebidas à parte';
    else txt = 'Hoje, ' + nomeDia(t) + ' · ' + ref + ' ' + precoHtml(ref, t) + ' por pessoa · bebidas à parte';
    var ft = $('#fitaTxt'); if (ft && txt !== fitaUltima) { ft.innerHTML = txt; fitaUltima = txt; }
    // links do WhatsApp
    $$('[data-wa]').forEach(function (el) { el.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msgWa(el.dataset.wa)); });
    // linha de hoje nas tabelas (não destaca em dia especial de fim de ano)
    $$('.tabela tbody tr').forEach(function (tr) {
      var ds = tr.dataset.dias.split(',');
      var hoje = !t.esp && (t.fer ? ds[0] === 'feriado' : ds.indexOf(String(t.wd)) > -1);
      tr.classList.toggle('hoje', hoje);
    });
    // preços de hoje no final
    var hp = $('#hojePrecos');
    if (hp) {
      if (t.esp) hp.innerHTML = '<span>Hoje: horário e preços especiais de fim de ano. <a href="#ceia">Veja a ceia</a> ou confirme pelo WhatsApp.</span>';
      else {
        var vj = precoAdulto('jantar', t.wd, t.fer), va = precoAdulto('almoço', t.wd, t.fer);
        hp.innerHTML = '<span>Hoje, ' + nomeDia(t) + ':</span><span>almoço <b>' + brl(va) + '</b></span><span>jantar <b>' + (vj == null ? 'consulte' : brl(vj)) + '</b></span><span>bebidas à parte</span>';
      }
    }
    // alternadores
    $$('.alt button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.face === face)); });
    if (meta) meta.content = face === 'noite' ? '#24100A' : '#F7EBCB';
    // fim de ano: some depois da data
    var ceia = $('#ceia');
    if (ceia && t.iso >= ceia.dataset.ate) ceia.hidden = true;
  }

  /* Buffet e Pizzas trocam de lugar (no DOM, para leitor de tela e Tab seguirem a ordem visual),
     sem pular a leitura de quem está no cardápio */
  var cardapio = $('#cardapio'), buffet = $('#buffet'), pizzas = $('#pizzas'), pendente = false, timerOrdem = 0;
  function aplicarOrdem(f) {
    d.dataset.ordem = f;
    var primeiro = f === 'noite' ? pizzas : buffet;
    if (cardapio && cardapio.firstElementChild !== primeiro) cardapio.insertBefore(primeiro, cardapio.firstElementChild);
  }
  aplicarOrdem(d.dataset.ordem || face);
  function podeReordenar() {
    var r = cardapio.getBoundingClientRect();
    return (r.bottom < 0 || r.top > innerHeight) && !cardapio.contains(document.activeElement);
  }
  function reordenar() {
    clearTimeout(timerOrdem); timerOrdem = 0;
    cardapio.classList.remove('trocando');
    if (d.dataset.ordem === face) { pendente = false; return; }
    if (!podeReordenar()) { pendente = true; return; }
    pendente = false;
    if (RM || d.classList.contains('vt')) { aplicarOrdem(face); refresh(); return; }
    cardapio.classList.add('trocando');
    timerOrdem = setTimeout(function () {
      timerOrdem = 0;
      aplicarOrdem(face);
      cardapio.classList.remove('trocando');
      refresh();
    }, 300);
  }
  addEventListener('scroll', function () { if (pendente) reordenar(); }, { passive: true });
  document.addEventListener('focusout', function () { if (pendente) setTimeout(reordenar, 0); });

  var palco = $('#palco');
  function aplicarFace(f) {
    face = f;
    d.classList.toggle('noite', f === 'noite');
    d.classList.toggle('dia', f === 'dia');
    atualizar();
    reordenar();
    dispatchEvent(new CustomEvent('face', { detail: f }));
    if (window.gsap && !RM) {
      gsap.fromTo('.bordao .l2', { scale: .96 }, { scale: 1, duration: .6, ease: 'back.out(2)', transformOrigin: 'left center', overwrite: 'auto' });
    }
  }
  /* A virada: quando a panela 3D não está na tela, a nova face se abre num círculo a partir do botão tocado */
  function setFace(f, x, y) {
    if (f === face) return;
    var pr = palco && palco.getBoundingClientRect();
    var panelaNaTela = pr && pr.bottom > 0 && pr.top < innerHeight;
    if (RM || !document.startViewTransition || panelaNaTela || x == null) { aplicarFace(f); return; }
    d.classList.add('vt');
    var vt = document.startViewTransition(function () { aplicarFace(f); });
    vt.ready.then(function () {
      var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      d.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 750, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(function () {});
    vt.finished.finally(function () { d.classList.remove('vt'); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-face]');
    if (!b || b.tagName !== 'BUTTON') return;
    d.classList.remove('abre'); // a pessoa escolheu: o pino obedece na hora
    escolhida = true;
    var r = b.getBoundingClientRect();
    setFace(b.dataset.face, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
  });
  window.ESTANCIA = { setFace: setFace, atualizar: atualizar, get face() { return face; } };

  /* ================= Topo: a placa da logo no centro fica grande no alto da página e encolhe ao rolar ================= */
  var topo = $('#topo');
  function medirTopo() {
    var h = topo && getComputedStyle(topo).display !== 'none' ? topo.offsetHeight : 0;
    d.style.setProperty('--topo', h + 'px');
    return h;
  }
  medirTopo(); addEventListener('resize', medirTopo);
  if (topo) {
    var rolou = function () { topo.classList.toggle('rolou', scrollY > 24); };
    rolou(); addEventListener('scroll', rolou, { passive: true });
  }

  /* ================= Fileiras de fotos: setas ================= */
  $$('[data-fila]').forEach(function (b) {
    var fila = $('.fila', b), ant = $('[data-ant]', b), prox = $('[data-prox]', b);
    if (!fila || !ant) return;
    var passo = function () { var c = fila.firstElementChild; return c ? c.offsetWidth + 16 : 300; };
    ant.addEventListener('click', function () { fila.scrollBy({ left: -passo() * 2, behavior: RM ? 'auto' : 'smooth' }); });
    prox.addEventListener('click', function () { fila.scrollBy({ left: passo() * 2, behavior: RM ? 'auto' : 'smooth' }); });
    var est = function () {
      ant.disabled = fila.scrollLeft < 4;
      prox.disabled = fila.scrollLeft + fila.clientWidth > fila.scrollWidth - 4;
    };
    fila.addEventListener('scroll', est, { passive: true }); addEventListener('resize', est); est();
  });

  atualizar();
  // a cada minuto: a hora real vira a face às 18h (se a pessoa não escolheu) e atualiza a fita
  setInterval(function () {
    if (!escolhida) { var f = faceDaHora(agora().h); if (f !== face) { setFace(f); return; } }
    atualizar();
  }, 60000);

  /* ================= 3D: panela de barro que vira forno ================= */
  var canvas = $('#panela');
  function temWebGL() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  var fraco = (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.connection && navigator.connection.saveData);
  if (palco && canvas && temWebGL() && !fraco && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      import('./panela.js?v=11').then(function (m) {
        return m.iniciar({ canvas: canvas, palco: palco, face: face, rm: RM, mobile: matchMedia('(max-width: 900px)').matches });
      }).catch(function (e) { console.warn('3D indisponível:', e); palco.classList.remove('webgl'); });
    }, { rootMargin: '600px 0px' });
    io.observe(palco);
  } else if (canvas) { canvas.hidden = true; }

  /* ================= Abertura: a fita se desenrola e o alternador "clica" na refeição da hora ================= */
  var fita = $('#fita');
  function abrirFita() {
    if (!fita) { d.classList.remove('abre'); return; }
    var visto = false;
    try { visto = sessionStorage.getItem('fitaVista') === '1'; sessionStorage.setItem('fitaVista', '1'); } catch (e) {}
    if (RM || visto) { fita.style.transition = 'none'; fita.classList.remove('pre'); d.classList.remove('abre'); return; }
    fita.style.transition = 'clip-path ' + '1s' + ' cubic-bezier(.65,0,.35,1)';
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      fita.classList.remove('pre');
      setTimeout(function () { d.classList.remove('abre'); }, 350);
    }); });
  }

  /* ================= Animações (GSAP + ScrollTrigger + Lenis) ================= */
  var lenis = null;
  function refresh() { if (window.ScrollTrigger && window.__animOK) { ScrollTrigger.sort(); ScrollTrigger.refresh(); } }

  if (!(window.gsap && window.ScrollTrigger)) { d.classList.remove('js'); abrirFita(); return; }
  window.__animOK = true;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  var fino = matchMedia('(pointer: fine)').matches;
  if (window.Lenis && fino && !RM) {
    lenis = new Lenis({ lerp: .1 });
    ScrollTrigger.addEventListener('refresh', function () { lenis.resize(); });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  window.SITE = { lenis: lenis, state: {} };

  // links internos: descontam o topo fixo e levam o foco junto
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    var alvo = $(id); if (!alvo) return;
    e.preventDefault();
    var off = -(medirTopo() + 12);
    if (lenis) lenis.scrollTo(alvo, { offset: off, duration: 1.3 });
    else scrollTo({ top: alvo.getBoundingClientRect().top + scrollY + off, behavior: RM ? 'auto' : 'smooth' });
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    alvo.focus({ preventScroll: true });
    history.replaceState(null, '', id);
  });

  if (RM) { abrirFita(); return; }

  // entradas
  ScrollTrigger.batch('.rv', {
    start: 'top 90%', once: true,
    onEnter: function (els) { gsap.to(els, { opacity: 1, y: 0, duration: .8, stagger: .08, ease: 'power3.out', overwrite: 'auto' }); }
  });

  // paralaxe no conteúdo (sem pin, sem mexer no fundo): a foto do topo fica para trás, o 3D sobe,
  // as duas linhas do bordão se afastam em sentidos opostos e as fotos grandes ganham profundidade.
  // No celular o curso cai pela metade e a foto do topo fica parada (lá ela fica atrás do texto).
  gsap.matchMedia().add({ pc: '(min-width: 901px)', cel: '(max-width: 900px)' }, function (ctx) {
    var pc = ctx.conditions.pc, k = pc ? 1 : .5, sc = pc ? .6 : true;
    function anda(sel, de, ate) {
      $$(sel).forEach(function (el) {
        var g = el.closest('.bordao') ? el.closest('section') : el;
        gsap.fromTo(el, de, Object.assign({ ease: 'none', scrollTrigger: { trigger: g, start: 'top bottom', end: 'bottom top', scrub: sc, invalidateOnRefresh: true } }, ate));
      });
    }
    if (pc) gsap.to('.foto-hero', { y: 110, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: sc, invalidateOnRefresh: true } });
    var x = pc ? 36 : 12;
    anda('.bordao .l1', { x: -x }, { x: x });
    anda('.bordao .l2', { x: x }, { x: -x });
    anda('#palco', { y: 70 * k }, { y: -70 * k });
    anda('.av-bloco:not(.largo) .f-g', { y: 56 * k }, { y: -56 * k });
    anda('.comemore figure', { y: 44 * k }, { y: -44 * k });
  });

  // números que "engordam" (eixo de peso da Bitter) e contam
  $$('.num b').forEach(function (b) {
    var fim = +b.dataset.n, o = { v: 0, w: 300 };
    ScrollTrigger.create({
      trigger: b, start: 'top 88%', once: true,
      onEnter: function () {
        gsap.to(o, {
          v: fim, w: 800, duration: 1.4, ease: 'power2.out',
          onUpdate: function () { b.textContent = Math.round(o.v); b.style.fontWeight = Math.round(o.w); },
          onComplete: function () { b.textContent = fim; b.style.fontWeight = 800; }
        });
      }
    });
  });

  abrirFita();
  refresh();
  addEventListener('load', refresh);
})();
