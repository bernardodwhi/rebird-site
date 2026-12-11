/* Rebird — comportamento da página: cena, seção fixada, vitrine e contato. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var VS = (window.VS = { state: reduce ? 0 : 6, anchor: 'hero', visible: true, paused: false });
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- cena: qual forma, onde, visível ou não ---------- */
  var NAMES = ['Peças soltas', 'CRM', 'Sistema de gestão', 'Aplicativo', 'Integrações', 'IA aplicada', 'Rebird'];
  var hero = $('.hero'), formas = $('.formas'), vitrine = $('.vitrine'), metodo = $('.metodo');
  var items = $$('.formas-list li'), countEl = $('#formaAtual'), legend = $('#legend'), legendT = $('#legendT');
  var formIdx = 1, introUntil = reduce ? 0 : Infinity;

  function setForm(i) {
    formIdx = Math.max(1, Math.min(5, i));
    items.forEach(function (li, k) { li.classList.toggle('on', k + 1 === formIdx); });
    if (countEl) countEl.textContent = formIdx;
  }
  function update() {
    var vh = innerHeight, mid = vh * 0.5;
    var f = formas.getBoundingClientRect();
    var state, anchor = 'hero';
    if (f.top > mid) state = 0;
    else if (f.bottom > mid) { state = formIdx; anchor = 'formas'; }
    else { state = 6; anchor = 'fecho'; }
    if (state === 0 && scrollY < 12 && performance.now() < introUntil) state = 6;
    var covered = vitrine.getBoundingClientRect().top <= 0 && metodo.getBoundingClientRect().bottom >= vh;
    VS.state = state; VS.anchor = anchor; VS.visible = !covered;
    var sr = document.querySelector('[data-slot="' + anchor + '"]').getBoundingClientRect();
    legend.classList.toggle('off', covered || sr.bottom < 150 || sr.top > vh - 120 || (vitrine.getBoundingClientRect().top < vh - 70 && metodo.getBoundingClientRect().bottom > vh - 10));
    if (legendT.textContent !== NAMES[state]) legendT.textContent = NAMES[state];
  }
  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; update(); }); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  addEventListener('load', function () {
    if (!reduce) { introUntil = performance.now() + 1300; setTimeout(update, 1320); }
    update();
  });

  /* ---------- seção fixada (ScrollTrigger) ---------- */
  var st = null;
  if (window.gsap && window.ScrollTrigger && !reduce) {
    gsap.registerPlugin(ScrollTrigger);
    doc.classList.add('pinned');
    st = ScrollTrigger.create({
      trigger: '.formas-pin', start: 'top top', end: function () { return '+=' + Math.round(innerHeight * 3.6); },
      pin: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: function (self) { var i = Math.min(5, Math.floor(self.progress * 5) + 1); if (i !== formIdx) { setForm(i); update(); } },
      onRefresh: update
    });
    gsap.fromTo('#trilhoFill', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.passos', start: 'top 82%', end: 'top 38%', scrub: 0.4 } });
  } else {
    var tf = $('#trilhoFill'); if (tf) tf.style.transform = 'none';
  }
  setForm(1);
  items.forEach(function (li, k) {
    $('.forma-h', li).addEventListener('click', function () {
      if (st) { var y = st.start + (st.end - st.start) * ((k + 0.5) / 5); window.scrollTo({ top: y, behavior: 'smooth' }); }
      else { setForm(k + 1); update(); }
    });
  });

  /* ---------- pausar movimento ---------- */
  var pauseBtn = $('#pauseBtn');
  pauseBtn.addEventListener('click', function () {
    VS.paused = !VS.paused;
    pauseBtn.setAttribute('aria-pressed', String(VS.paused));
    pauseBtn.textContent = VS.paused ? 'Retomar movimento' : 'Pausar movimento';
  });
  if (reduce) pauseBtn.hidden = true;

  /* ---------- vitrine: abas ---------- */
  var tabs = $$('.vit-tab'), titles = { 'tab-crm': 'rebird / lista de espera', 'tab-pesq': 'rebird / pesquisa de satisfação', 'tab-doc': 'rebird / leitura de contratos' };
  function selectTab(t, focus) {
    tabs.forEach(function (b) {
      var on = b === t;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      $('#' + b.getAttribute('aria-controls')).hidden = !on;
    });
    $('#winTitle').textContent = titles[t.id];
    if (focus) t.focus();
    if (t.id === 'tab-pesq') renderPq(pqUnit);
  }
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { selectTab(b); });
    b.addEventListener('keydown', function (e) {
      var d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  /* ---------- estudo 1: lista de espera ---------- */
  var people = [
    { id: 'a', n: 'Marina A.', pref: 'manha', dias: 12 },
    { id: 'b', n: 'Caio R.', pref: 'tarde', dias: 21 },
    { id: 'c', n: 'Lívia T.', pref: 'qualquer', dias: 8 },
    { id: 'd', n: 'Otávio S.', pref: 'manha', dias: 3 },
    { id: 'e', n: 'Bruna M.', pref: 'tarde', dias: 15 }
  ];
  var prefTxt = { manha: 'Prefere manhã', tarde: 'Prefere tarde', qualquer: 'Qualquer turno' };
  var rowsEl = $('#crmRows'), slot = $('#crmSlot'), statusEl = $('#crmStatus'), offerBtn = $('#crmOffer'), turno = 'manha', timers = [];
  function score(p) { return Math.min(99, Math.round((p.pref === turno ? 58 : p.pref === 'qualquer' ? 44 : 12) + Math.min(p.dias, 25) * 1.6)); }
  people.forEach(function (p) {
    var li = document.createElement('li'); li.dataset.id = p.id;
    li.innerHTML = '<b></b><small></small><div class="score"><span></span><div class="meter"><i></i></div></div>';
    $('b', li).textContent = p.n; p.el = li; rowsEl.appendChild(li);
  });
  function renderCrm(animate) {
    var before = {};
    people.forEach(function (p) { before[p.id] = p.el.getBoundingClientRect().top; });
    var order = people.slice().sort(function (a, b) { return score(b) - score(a); });
    order.forEach(function (p, i) {
      rowsEl.appendChild(p.el);
      p.el.className = i === 0 ? 'first' : '';
      $('small', p.el).textContent = prefTxt[p.pref] + ', espera há ' + p.dias + ' dias';
      $('.score span', p.el).className = ''; $('.score span', p.el).textContent = score(p) + '%';
      $('.meter i', p.el).style.width = score(p) + '%';
    });
    if (animate && !reduce) {
      order.forEach(function (p) {
        var dy = before[p.id] - p.el.getBoundingClientRect().top;
        if (!dy) return;
        p.el.style.transition = 'none'; p.el.style.transform = 'translateY(' + dy + 'px)';
        p.el.getBoundingClientRect();
        p.el.style.transition = ''; p.el.style.transform = '';
      });
    }
    return order;
  }
  function resetCrm(animate) {
    timers.forEach(clearTimeout); timers = [];
    slot.classList.remove('done'); statusEl.textContent = 'Aguardando oferta'; offerBtn.disabled = false;
    renderCrm(animate);
  }
  $$('[data-turno]').forEach(function (b) {
    b.addEventListener('click', function () {
      turno = b.dataset.turno;
      $$('[data-turno]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      resetCrm(true);
    });
  });
  offerBtn.addEventListener('click', function () {
    var first = renderCrm(false)[0], lab = $('.score span', first.el);
    offerBtn.disabled = true;
    first.el.classList.add('sent'); lab.className = 'state'; lab.textContent = 'Oferta enviada';
    statusEl.textContent = 'Oferta a ' + first.n;
    timers.push(setTimeout(function () {
      first.el.classList.add('ok'); lab.textContent = 'Confirmou';
      slot.classList.add('done'); statusEl.textContent = 'Preenchida por ' + first.n;
    }, reduce ? 0 : 1300));
  });
  $('#crmReset').addEventListener('click', function () { resetCrm(true); });
  resetCrm(false);

  /* ---------- estudo 2: pesquisa de satisfação ---------- */
  var PQ = {
    todas: { nps: 62, resp: 248, taxa: 71, b: [7.4, 8.1, 8.8, 9.2], q: '“A equipe avisou sobre o atraso antes de eu precisar perguntar.”', t: 'comunicação' },
    norte: { nps: 48, resp: 96, taxa: 64, b: [6.1, 7.6, 8.5, 9.0], q: '“O cronograma mudou duas vezes sem uma explicação clara.”', t: 'prazo' },
    sul: { nps: 74, resp: 88, taxa: 78, b: [8.3, 8.6, 9.0, 9.4], q: '“Entrega no dia combinado, com tudo organizado.”', t: 'prazo' },
    sede: { nps: 66, resp: 64, taxa: 73, b: [7.9, 8.2, 8.9, 9.1], q: '“Atendimento rápido, mas o portal poderia mostrar o andamento.”', t: 'acompanhamento' }
  };
  var quesitos = ['Prazo', 'Comunicação', 'Qualidade', 'Segurança'], pqUnit = 'todas', barsEl = $('#pqBars'), numRaf = {};
  quesitos.forEach(function (q) {
    var li = document.createElement('li');
    li.innerHTML = '<span></span><div class="track"><i style="width:0"></i></div><output></output>';
    $('span', li).textContent = q; barsEl.appendChild(li);
  });
  function countTo(el, to, dec) {
    var from = parseFloat(String(el.textContent).replace(',', '.')) || 0, t0 = performance.now(), key = el.id || el;
    cancelAnimationFrame(numRaf[key]);
    if (reduce) { el.textContent = to.toFixed(dec).replace('.', ','); return; }
    (function step(now) {
      var k = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (from + (to - from) * e).toFixed(dec).replace('.', ',');
      if (k < 1) numRaf[key] = requestAnimationFrame(step);
    })(t0);
  }
  function renderPq(u) {
    pqUnit = u; var d = PQ[u], max = Math.max.apply(null, d.b);
    $('#pqArc').setAttribute('stroke-dasharray', ((d.nps + 100) / 2) + ' 100');
    countTo($('#pqNps'), d.nps, 0); countTo($('#pqResp'), d.resp, 0); countTo($('#pqTaxa'), d.taxa, 0);
    $$('li', barsEl).forEach(function (li, i) {
      var v = d.b[i];
      $('i', li).style.width = (v * 10) + '%';
      li.className = v < 7 ? 'low' : v === max ? 'best' : '';
      $('output', li).textContent = v.toFixed(1).replace('.', ',');
    });
    $('#pqQuote').textContent = d.q; $('#pqTheme').textContent = d.t;
  }
  $$('#pqSeg button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#pqSeg button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      renderPq(b.dataset.u);
    });
  });
  renderPq('todas');

  /* ---------- estudo 3: leitura de contratos ---------- */
  var marks = $$('#dcText mark'), dcRun = $('#dcRun'), dcTimers = [];
  function dcReset() {
    dcTimers.forEach(clearTimeout); dcTimers = [];
    marks.forEach(function (m) { m.classList.remove('hit'); });
    $$('#dcFields div').forEach(function (d) { d.classList.remove('in'); $('dd', d).textContent = ''; });
    dcRun.disabled = false;
  }
  dcRun.addEventListener('click', function () {
    dcReset(); dcRun.disabled = true;
    marks.forEach(function (m, i) {
      dcTimers.push(setTimeout(function () {
        m.classList.add('hit');
        var row = $('#dcFields [data-f="' + m.dataset.f + '"]');
        $('dd', row).textContent = m.textContent; row.classList.add('in');
      }, reduce ? 0 : 260 + i * 340));
    });
  });
  $('#dcReset').addEventListener('click', dcReset);

  /* ---------- contato ---------- */
  var ADDR = 'contato@rebird.ia.br', mailBtn = $('#mailBtn'), copied = $('#copied');
  function mailHref() {
    var c = $('input[name="tipo"]:checked'), tipo = c ? c.value : 'Ainda não sei';
    var subject = 'Projeto de software sob medida' + (tipo !== 'Ainda não sei' ? ': ' + tipo : '');
    var body = 'Olá, Rebird.\n\nO que preciso: ' + tipo + '\nSobre a operação: \nO que não funciona hoje: \n';
    mailBtn.href = 'mailto:' + ADDR + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  $$('input[name="tipo"]').forEach(function (i) { i.addEventListener('change', mailHref); });
  mailHref();
  $('#copyBtn').addEventListener('click', function () {
    var done = function (ok) { copied.textContent = ok ? 'Endereço copiado.' : 'Selecione e copie o endereço ao lado.'; setTimeout(function () { copied.textContent = ''; }, 3200); };
    var fallback = function () {
      try {
        var r = document.createRange(); r.selectNodeContents($('#mailAddr'));
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        done(document.execCommand('copy'));
      } catch (e) { done(false); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ADDR).then(function () { done(true); }, fallback);
    else fallback();
  });
})();
