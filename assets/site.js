/* Grant Phillips. Small, dependency-free enhancements. The site reads fine without this file. */
(function () {
  var doc = document, root = doc.documentElement;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* Light and dark: follows the system until the visitor picks one. */
  var themeBtn = $('.theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = dark ? 'light' : 'dark';
      store.set('theme', root.dataset.theme);
    });
  }

  /* Tabs: turns a list of panels into a keyboard-friendly tab set. */
  $$('[data-tabs]').forEach(function (list, n) {
    var panels = $$(':scope > li', list);
    if (panels.length < 2) return;
    var bar = doc.createElement('div');
    bar.className = 'tablist ' + (list.dataset.kind || 'dots');
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', list.dataset.label || 'Sections');
    var tabs = panels.map(function (p, i) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.id = 'tab-' + n + '-' + i;
      b.setAttribute('role', 'tab');
      b.innerHTML = '<b></b>' + (p.dataset.sub ? '<span></span>' : '');
      b.firstChild.textContent = p.dataset.tab;
      if (p.dataset.sub) b.lastChild.textContent = p.dataset.sub;
      p.id = p.id || 'panel-' + n + '-' + i;
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', b.id);
      b.setAttribute('aria-controls', p.id);
      b.addEventListener('click', function () { pick(i, false); });
      bar.appendChild(b);
      return b;
    });
    function pick(i, focus) {
      tabs.forEach(function (t, j) {
        t.setAttribute('aria-selected', j === i);
        t.tabIndex = j === i ? 0 : -1;
        panels[j].hidden = j !== i;
      });
      if (focus) tabs[i].focus();
    }
    bar.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(doc.activeElement), k = e.key;
      if (i < 0) return;
      var to = k === 'ArrowRight' ? i + 1 : k === 'ArrowLeft' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : null;
      if (to === null) return;
      e.preventDefault();
      pick((to + tabs.length) % tabs.length, true);
    });
    list.parentNode.insertBefore(bar, list);
    list.classList.add('is-tabs');
    /* Its items are tab panels now, so it no longer reads as a list. */
    list.setAttribute('role', 'none');
    pick(0, false);
    /* The switcher is sticky, so its own position is no use as a target from further down the page.
       Aim at the top of the panel list instead, leaving room for whatever is pinned above it. */
    list.show = function (panel) {
      pick(panels.indexOf(panel), false);
      var pinned = parseFloat(getComputedStyle(bar).top) || 0;
      var y = list.getBoundingClientRect().top + window.pageYOffset - pinned - bar.offsetHeight;
      window.scrollTo(0, Math.max(0, y));
    };
  });

  /* A link to a panel inside a tab set selects it, then scrolls its switcher into view. */
  function go(hash) {
    var el = hash.length > 1 && doc.getElementById(hash.slice(1));
    var list = el && el.parentNode;
    /* A link to a card on the board opens the card, then the browser scrolls to it as usual. */
    if (el && el.tagName === 'DETAILS') {
      if (list.hidden) $('.board-tools [data-filter="all"]').click();
      el.open = true;
      return false;
    }
    if (!list || !list.show) return false;
    list.show(el);
    return true;
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (a && go(a.getAttribute('href'))) {
      e.preventDefault();
      history.pushState(null, '', a.getAttribute('href'));
    }
  });
  window.addEventListener('hashchange', function () { go(location.hash); });
  go(location.hash);

  /* Skills: chips made from the list in the page. A chip opens one panel under the row with every
     place that skill was used; another chip swaps it, and the same chip or Escape closes it. */
  (function () {
    var box = $('.skills'), src = box && $('.skill-src', box);
    if (!src) return;
    var make = function (tag, cls, text) {
      var el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (text) el.textContent = text;
      return el;
    };
    var bar = make('div', 'skill-bar'), set = make('div', 'skill-set'), panel = make('div', 'skill-panel');
    var hint = make('p', '', 'Pick a skill to see where I used it.');
    var all = make('button', 'skill-all', 'All skills');
    var title = make('h3'), said = make('p', 'sr');
    var open = null;
    set.id = 'skill-set';
    set.setAttribute('role', 'group');
    set.setAttribute('aria-label', 'Skills');
    all.type = 'button';
    all.setAttribute('aria-expanded', 'false');
    all.setAttribute('aria-controls', 'skill-set');
    title.id = 'skill-title';
    panel.id = 'skill-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', 'skill-title');
    panel.appendChild(title);
    said.setAttribute('role', 'status');

    $$('.skill-group', src).forEach(function (g) {
      var group = make('div', 'skill-group'), chips = make('div', 'skill-chips'), also = $('.also', g);
      group.appendChild($('h3', g).cloneNode(true));
      $$('dl > div', g).forEach(function (item) {
        var chip = make('button', 'skill' + (item.hasAttribute('data-lead') ? ' lead' : ''), $('dt', item).textContent);
        chip.type = 'button';
        chip.setAttribute('aria-expanded', 'false');
        chip.setAttribute('aria-controls', 'skill-panel');
        chip.uses = $$('li', item);
        /* A tap must not move the row or the page before the click lands, so the press itself does not
           focus the chip; the click focuses it without scrolling. */
        chip.addEventListener('mousedown', function (e) { e.preventDefault(); });
        chip.addEventListener('click', function () {
          chip.focus({ preventScroll: true });
          if (open === chip) close(); else show(chip);
        });
        /* Keyboard focus only. A tap also focuses the chip, and moving the row under the finger loses the tap. */
        chip.addEventListener('focus', function () { if (chip.matches(':focus-visible')) keep(chip); });
        chips.appendChild(chip);
      });
      group.appendChild(chips);
      if (also) group.appendChild(also.cloneNode(true));
      set.appendChild(group);
    });

    function point() {
      if (!open) return;
      var c = open.getBoundingClientRect(), p = panel.getBoundingClientRect();
      panel.style.setProperty('--x', Math.min(Math.max(c.left + c.width / 2 - p.left, 22), p.width - 22) + 'px');
    }
    /* Under the row, or under the chip's own group when every skill is showing. */
    function place() {
      var after = set.classList.contains('all') ? open.closest('.skill-group') : set;
      if (after.nextSibling !== panel) after.parentNode.insertBefore(panel, after.nextSibling);
    }
    /* Bring a half-hidden chip in the row fully into view, clear of the faded edge, without moving the page. */
    function keep(chip) {
      if (set.classList.contains('all')) return;
      var c = chip.getBoundingClientRect(), s = set.getBoundingClientRect();
      if (c.left < s.left + 60) set.scrollLeft -= s.left + 60 - c.left;
      else if (c.right > s.right - 60) set.scrollLeft += c.right - s.right + 60;
    }
    function close() {
      if (open) open.setAttribute('aria-expanded', 'false');
      open = null;
      panel.hidden = true;
      said.textContent = '';
    }
    function show(chip) {
      close();
      open = chip;
      chip.setAttribute('aria-expanded', 'true');
      title.textContent = chip.textContent;
      while (title.nextSibling) panel.removeChild(title.nextSibling);
      [['At work', false], ['In my own apps', true]].forEach(function (part) {
        var uses = chip.uses.filter(function (li) { return li.hasAttribute('data-app') === part[1]; });
        if (!uses.length) return;
        var list = make('ul');
        uses.forEach(function (li) { list.appendChild(li.cloneNode(true)); });
        panel.appendChild(make('h4', '', part[0]));
        panel.appendChild(list);
      });
      place();
      panel.hidden = false;
      keep(chip);
      point();
      said.textContent = chip.textContent + ': used in ' + chip.uses.length + (chip.uses.length === 1 ? ' place' : ' places') + ', listed after the skills.';
      /* If the panel opened below the screen, scroll just enough to show it, keeping the chip in view. */
      var low = panel.getBoundingClientRect().bottom + 16 - window.innerHeight;
      var room = chip.getBoundingClientRect().top - 120;
      if (low > 0 && room > 0) window.scrollBy(0, Math.min(low, room));
    }
    all.addEventListener('click', function () {
      var on = set.classList.toggle('all');
      all.setAttribute('aria-expanded', on);
      all.textContent = on ? 'Fewer skills' : 'All skills';
      if (open && !on && !open.classList.contains('lead')) close();
      if (open) { place(); point(); }
      else if (panel.parentNode !== box) box.insertBefore(panel, set.nextSibling);
      edges();
    });
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !open) return;
      var chip = open;
      close();
      chip.focus();
    });
    /* On a narrow screen the row scrolls sideways. Fade the edge that has more chips beyond it. */
    function edges() {
      var more = set.scrollWidth - set.clientWidth;
      set.classList.toggle('more-right', more > 4 && set.scrollLeft < more - 4);
      set.classList.toggle('more-left', more > 4 && set.scrollLeft > 4);
    }
    set.addEventListener('scroll', function () { point(); edges(); }, { passive: true });
    window.addEventListener('resize', edges);
    window.addEventListener('resize', point);

    bar.appendChild(hint);
    bar.appendChild(all);
    [bar, set, panel, said].forEach(function (el) { box.appendChild(el); });
    edges();
  })();

  /* Before and after switch on the Valeris figure. */
  $$('.ba').forEach(function (fig) {
    var btns = $$('.seg button', fig);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        fig.dataset.state = b.dataset.set;
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      });
    });
  });

  /* Menu: mark the section currently on screen. */
  if ('IntersectionObserver' in window) {
    var links = {};
    $$('.nav a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(links).forEach(function (id) {
          if (id === en.target.id) links[id].setAttribute('aria-current', 'true'); else links[id].removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) { var el = doc.getElementById(id); if (el) spy.observe(el); });
  }

  /* Board filter: career only (the default), side projects only, or all cards. */
  $$('.board-tools').forEach(function (tools) {
    var board = tools.nextElementSibling, btns = $$('button', tools);
    var show = function (kind) {
      $$('li[data-kind]', board).forEach(function (li) { li.hidden = kind !== 'all' && li.dataset.kind !== kind; });
      $$('.col', board).forEach(function (col) {
        $('h3 span', col).textContent = $$('li[data-kind]', col).filter(function (li) { return !li.hidden; }).length;
      });
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.filter === kind); });
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.filter); }); });
    /* Opens on career work. Without scripts, and in print, every card shows. */
    show('career');
    window.addEventListener('beforeprint', function () { show('all'); });
  });

  /* The board is a keyboard stop only while it scrolls sideways. */
  $$('.board').forEach(function (board) {
    var fit = function () {
      if (board.scrollWidth > board.clientWidth + 1) board.tabIndex = 0; else board.removeAttribute('tabindex');
    };
    fit();
    window.addEventListener('resize', fit);
  });

  /* Sprint strip: marks fill in one by one, and each era points at its case study. */
  var strip = $('.strip');
  if (strip) {
    $$('i', strip).forEach(function (t, i) { t.style.animationDelay = (i * 7) + 'ms'; });
    var keys = $$('.sprints figcaption a');
    var light = function (era) {
      if (era) strip.dataset.on = era; else delete strip.dataset.on;
      keys.forEach(function (k) { k.classList.toggle('on', k.dataset.era === era); });
    };
    var eraOf = function (el) { return el && el.tagName === 'I' ? (el.classList.contains('b') ? 'b' : 'a') : null; };
    strip.addEventListener('pointerover', function (e) { light(eraOf(e.target)); });
    strip.addEventListener('pointerleave', function () { light(null); });
    strip.addEventListener('click', function (e) {
      var era = eraOf(e.target);
      var key = keys.filter(function (k) { return k.dataset.era === era; })[0];
      if (key) key.click();
    });
    keys.forEach(function (k) {
      k.addEventListener('pointerenter', function () { light(k.dataset.era); });
      k.addEventListener('focus', function () { light(k.dataset.era); });
      k.addEventListener('pointerleave', function () { light(null); });
      k.addEventListener('blur', function () { light(null); });
    });
  }

  /* Definition of done: a checklist that ticks itself as the visitor goes. */
  var dod = $('.dod');
  if (dod) {
    var verdict = $('.verdict', dod);
    var tick = function (name) {
      var li = $('[data-done="' + name + '"]', dod);
      if (!li || li.classList.contains('done')) return;
      li.classList.add('done');
      $('.sr', li).textContent = 'Done: ';
      if (!$('li:not(.done)', dod)) verdict.hidden = false;
    };
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { tick(en.target.dataset.marks); seen.unobserve(en.target); }
        });
      }, { threshold: 0.2 });
      $$('[data-marks]').forEach(function (el) { seen.observe(el); });
    }
    doc.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      if (/Resume\.pdf$/.test(a.getAttribute('href') || '')) tick('resume');
      if (/linkedin\.com/.test(a.href)) tick('hello');
    });
    doc.addEventListener('contact:sent', function () { tick('hello'); });
  }

  /* Contact form: send in place, say what happened. Quiet checks keep form-filling bots out. */
  var form = $('#contact-form');
  if (form && window.fetch) {
    var status = $('.form-status', form), send = $('button[type="submit"]', form);
    var opened = Date.now(), human = false, lastSent = 0;
    ['keydown', 'pointerdown', 'touchstart'].forEach(function (ev) {
      form.addEventListener(ev, function (e) { if (e.isTrusted) human = true; }, { passive: true });
    });
    var say = function (text, ok) { status.className = 'form-status' + (ok ? ' ok' : ''); status.textContent = text; };
    var thanks = function () {
      form.reset();
      say('Sent. Thank you, I will reply soon.', true);
      lastSent = Date.now();
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      /* A filled trap field means a bot: act as if it worked and send nothing. */
      if (data.get('website')) { thanks(); return; }
      if (!human || Date.now() - opened < 4000) { say('That was quick. Give it a second and send again.'); return; }
      if (Date.now() - lastSent < 60000) { say('Your last message went through. Please wait a minute before sending another.'); return; }
      if ((String(data.get('message')).match(/https?:\/\/|www\./gi) || []).length > 2) { say('Please take out some of the links and send again.'); return; }
      data.delete('website');
      data.append('access_key', ['2f1dfccc', 'a496', '4dd7', 'a901', '0a2217dcf05b'].join('-'));
      send.disabled = true;
      say('Sending…');
      fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: data })
        .then(function (r) { return r.json().then(function (res) { return r.ok && res.success; }); })
        .then(function (ok) {
          if (!ok) throw new Error('not sent');
          thanks();
          doc.dispatchEvent(new Event('contact:sent'));
        })
        .catch(function () {
          say('That did not send. Check your connection and try again, or message me on LinkedIn.');
        })
        .then(function () { send.disabled = false; });
    });
  }

  /* The door: a way through for the curious. */
  $$('[data-door]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (calm || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      var r = a.getBoundingClientRect();
      var veil = doc.createElement('div');
      veil.className = 'fall';
      veil.style.setProperty('--x', (r.left + r.width / 2) + 'px');
      veil.style.setProperty('--y', (r.top + r.height / 2) + 'px');
      veil.style.background = a.dataset.door;
      doc.body.appendChild(veil);
      veil.getBoundingClientRect();
      veil.classList.add('go');
      root.classList.add('falling');
      try { sessionStorage.setItem('through', '1'); } catch (err) {}
      setTimeout(function () { location.href = a.href; }, 1050);
    });
  });
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    root.classList.remove('falling');
    $$('.fall').forEach(function (v) { v.remove(); });
  });

  /* Jump buttons: a pair in the bottom right corner that appears once a long page is scrolled. */
  (function () {
    var box = doc.createElement('div');
    box.className = 'jump';
    var make = function (label, path, to) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + path + '"/></svg>';
      b.addEventListener('click', function () { window.scrollTo(0, to()); });
      box.appendChild(b);
      return b;
    };
    var end = function () { return Math.max(0, root.scrollHeight - window.innerHeight); };
    var up = make('Scroll to top', 'M3 10l5-5 5 5', function () { return 0; });
    var down = make('Scroll to bottom', 'M3 6l5 5 5-5', end);
    doc.body.appendChild(box);
    var queued = false;
    var update = function () {
      queued = false;
      var y = window.pageYOffset, on = end() > 600 && y > 240, atEnd = y >= end() - 40;
      box.classList.toggle('on', on);
      box.setAttribute('aria-hidden', on ? 'false' : 'true');
      down.hidden = atEnd;
      up.tabIndex = on ? 0 : -1;
      down.tabIndex = on && !atEnd ? 0 : -1;
    };
    window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* Spotify player: nothing is fetched from Spotify until the visitor asks for it. */
  $$('[data-spotify]').forEach(function (box) {
    var link = $('a[href^="https://open.spotify.com/"]', box);
    if (!link) return;
    var name = box.getAttribute('data-spotify-title') || 'Spotify';
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'btn solid';
    btn.textContent = 'Load the player';
    var row = doc.createElement('p');
    row.className = 'listen-row';
    row.appendChild(btn);
    box.insertBefore(row, link.parentNode);
    btn.addEventListener('click', function () {
      var frame = doc.createElement('iframe');
      frame.className = 'player';
      frame.title = 'Spotify player: ' + name;
      frame.setAttribute('allow', 'encrypted-media; clipboard-write; fullscreen; picture-in-picture');
      frame.setAttribute('loading', 'lazy');
      frame.src = 'https://open.spotify.com/embed/' + box.getAttribute('data-spotify');
      row.parentNode.replaceChild(frame, row);
      frame.focus();
    });
  });

  /* Closed cards on the board still print. */
  window.addEventListener('beforeprint', function () { $$('details').forEach(function (d) { d.open = true; }); });

  if (window.console && console.log) {
    console.log('Hello. The contact form is at the bottom of the page.');
  }
})();
