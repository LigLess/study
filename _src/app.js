(function(){
  var $ = function(s, r){ return (r||document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };
  var body = document.body;


  /* ---- motion: 단원 제목 밑줄 긋기, 순서 목록을 단계 경로로, 목차 위치 표시 ---- */
  var seen = function(els, cls, th){
    if (!('IntersectionObserver' in window)) { els.forEach(function(e){ e.classList.add(cls); }); return; }
    var o = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add(cls); o.unobserve(e.target); } }); }, {threshold: th || .2, rootMargin:'0px 0px -10% 0px'});
    els.forEach(function(e){ o.observe(e); });
  };
  var steps = $$('.ch-body > ol:not(.quiz), .ch-body > .keep + ol:not(.quiz)').filter(function(o){ return o.children.length >= 3; });
  steps.forEach(function(o){ o.classList.add('steps'); Array.prototype.forEach.call(o.children, function(li, i){ li.style.setProperty('--i', i); }); });
  seen(steps, 'on', .3);
  seen($$('.ch-head'), 'on', .6);
  var mark = document.createElement('span'); mark.className = 'toc-mark'; mark.setAttribute('aria-hidden', 'true');
  var tocBox = $('.toc'); if (tocBox) tocBox.appendChild(mark);
  window.__tocMark = function(a){
    if (!a || !tocBox) { mark.style.opacity = 0; return; }
    var r = a.getBoundingClientRect(), br = tocBox.getBoundingClientRect();
    mark.style.opacity = 1;
    mark.style.transform = 'translateY(' + (r.top - br.top) + 'px) scaleY(' + r.height + ')';
  };
  /* ---- progress bar + toc spy ---- */
  var bar = $('.progress i');
  var chs = $$('.chapter');
  var subs = $$('.ch-body h3[id]');
  var tocCh = {}; $$('.toc-ch').forEach(function(a){ tocCh[a.dataset.ch] = a; });
  var tocSub = {}; $$('.toc ol a').forEach(function(a){ tocSub[a.getAttribute('href').slice(1)] = a; });
  var curCh = null, curSub = null, ticking = false;
  function spy(){
    ticking = false;
    var h = document.documentElement, max = h.scrollHeight - innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, scrollY / max) : 0) + ')';
    var line = 140, c = null, s = null;
    for (var i = 0; i < chs.length; i++) { if (chs[i].getBoundingClientRect().top - line < 0) c = chs[i]; else break; }
    for (var j = 0; j < subs.length; j++) { if (subs[j].getBoundingClientRect().top - line < 0) s = subs[j]; else break; }
    if (c !== curCh) {
      if (curCh && tocCh[curCh.id]) { tocCh[curCh.id].classList.remove('on'); tocCh[curCh.id].parentNode.classList.remove('open'); }
      curCh = c;
      if (c && tocCh[c.id]) { tocCh[c.id].classList.add('on'); tocCh[c.id].parentNode.classList.add('open'); }
    }
    if (s !== curSub) {
      if (curSub && tocSub[curSub.id]) tocSub[curSub.id].classList.remove('on');
      curSub = s;
      if (s && tocSub[s.id] && c && c.contains(s)) tocSub[s.id].classList.add('on');
    }
    if (window.__tocMark) window.__tocMark((s && tocSub[s.id] && c && c.contains(s)) ? tocSub[s.id] : (c ? tocCh[c.id] : null));
  }
  addEventListener('scroll', function(){ if (!ticking){ ticking = true; requestAnimationFrame(spy); } }, {passive:true});
  spy();

  /* ---- mobile toc ---- */
  var tg = $('.toc-toggle');
  if (tg) tg.addEventListener('click', function(){
    var open = body.classList.toggle('toc-open'); tg.setAttribute('aria-expanded', open);
  });
  $$('.toc a').forEach(function(a){ a.addEventListener('click', function(){ body.classList.remove('toc-open'); if (tg) tg.setAttribute('aria-expanded', false); }); });

  /* ---- quiz ---- */
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.opt');
    if (!b) return;
    var q = b.closest('.q'); if (q.classList.contains('done')) return;
    var ans = +q.dataset.ans, pick = +b.dataset.i;
    q.classList.add('done');
    $$('.opt', q).forEach(function(o){ if (+o.dataset.i === ans) o.classList.add('right'); });
    if (pick !== ans) b.classList.add('wrong');
    q.classList.add(pick === ans ? 'got' : 'miss');
  });
  $$('.q').forEach(function(q){
    var t = document.createElement('button'); t.type = 'button'; t.className = 'ans-toggle'; t.textContent = '정답만 보기';
    t.addEventListener('click', function(){
      q.classList.add('done'); $$('.opt', q).forEach(function(o){ if (+o.dataset.i === +q.dataset.ans) o.classList.add('right'); });
      t.remove();
    });
    q.appendChild(t);
  });

  /* ---- PDF (print) ---- */
  var modal = $('#pdfModal'), lastFocus = null;
  function openModal(){ lastFocus = document.activeElement; modal.hidden = false; $('#doPrint').focus(); }
  function closeModal(){ modal.hidden = true; if (lastFocus) lastFocus.focus(); }
  $$('.open-pdf').forEach(function(b){ b.addEventListener('click', openModal); });
  $$('[data-close]', modal).forEach(function(b){ b.addEventListener('click', closeModal); });
  addEventListener('keydown', function(e){ if (e.key === 'Escape' && !modal.hidden) closeModal(); });
  $$('[data-all]', modal).forEach(function(b){ b.addEventListener('click', function(){
    var v = b.dataset.all === '1'; $$('.pick input', modal).forEach(function(i){ i.checked = v; });
  }); });

  var cover = $('.pc-list');
  function fillCover(ids){
    cover.innerHTML = '';
    chs.forEach(function(c){
      if (ids && ids.indexOf(c.id) < 0) return;
      var li = document.createElement('li'), g = c.dataset.group;
      li.innerHTML = (g ? '<span>' + g + '</span>' : '') + c.dataset.title;
      cover.appendChild(li);
    });
  }
  function printChapters(ids, withAns){
    if (!ids.length) { alert('저장할 단원을 하나 이상 고르세요.'); return; }
    var all = ids.length === chs.length;
    chs.forEach(function(c){ c.classList.toggle('pr', ids.indexOf(c.id) > -1); });
    body.classList.toggle('pick-mode', !all);
    body.classList.toggle('no-ans', !withAns);
    fillCover(ids);
    var t = document.title;
    if (!all && ids.length === 1) document.title = t.replace(' 교본', '') + ' - ' + $('#' + ids[0]).dataset.title;
    modal.hidden = true;
    setTimeout(function(){
      window.print();
      setTimeout(function(){ document.title = t; }, 500);
    }, 60);
  }
  $('#doPrint').addEventListener('click', function(){
    var ids = $$('.pick input:checked', modal).map(function(i){ return i.value; });
    printChapters(ids, $('#optAns').checked);
  });
  $$('.ch-pdf').forEach(function(b){ b.addEventListener('click', function(){ printChapters([b.dataset.ch], true); }); });
  addEventListener('afterprint', function(){
    body.classList.remove('pick-mode', 'no-ans'); chs.forEach(function(c){ c.classList.remove('pr'); });
    fillCover(null);
  });
  /* 브라우저 메뉴(Ctrl+P)로 바로 인쇄해도 표지 목록이 채워지도록 */
  fillCover(null);

  /* figures: run once when visible */
  window.__onSeen = function(el, fn){
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var o = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ o.disconnect(); fn(); } }); }, {threshold:.35});
    o.observe(el);
  };
})();
