(function () {
  'use strict';

  var EMAIL = document.body.getAttribute('data-email') || 'bozeman@nextcar.com';

  /* Header shadow once the page scrolls */
  var header = document.querySelector('[data-header]');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile navigation */
  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.querySelector('[data-nav]');
  function setNav(open) {
    if (!toggle || !nav) return;
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setNav(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setNav(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        toggle.focus();
      }
    });
  }

  /* Scroll reveal (opacity only) */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add('is-visible');
    });
  }

  /* Quote request */
  var form = document.querySelector('[data-quote-form]');
  var ready = document.querySelector('[data-quote-ready]');
  if (!form || !ready) return;

  var textEl = ready.querySelector('[data-quote-text]');
  var mailEl = ready.querySelector('[data-quote-mail]');
  var copyBtn = ready.querySelector('[data-quote-copy]');
  var editBtn = ready.querySelector('[data-quote-edit]');
  var pickup = form.elements.pickup;
  var dropoff = form.elements.return;

  function isoToday() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  pickup.min = isoToday();
  dropoff.min = isoToday();
  pickup.addEventListener('change', function () {
    dropoff.min = pickup.value || isoToday();
  });

  function prettyDate(iso) {
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function setError(name, show) {
    var field = form.elements[name];
    var message = form.querySelector('[data-error-for="' + name + '"]');
    if (message) {
      message.hidden = !show;
      if (!message.id) message.id = 'err-' + name;
    }
    if (show) {
      field.setAttribute('aria-invalid', 'true');
      if (message) field.setAttribute('aria-describedby', message.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
    return show;
  }

  function validate() {
    var v = {
      name: form.elements.name.value.trim(),
      reach: form.elements.reach.value.trim(),
      pickup: pickup.value,
      dropoff: dropoff.value
    };
    var bad = [];
    if (setError('name', v.name.length < 2)) bad.push('name');
    if (setError('reach', v.reach.length < 5)) bad.push('reach');
    if (setError('pickup', !v.pickup)) bad.push('pickup');
    if (setError('return', !v.dropoff || (v.pickup && v.dropoff < v.pickup))) bad.push('return');
    if (bad.length) {
      form.elements[bad[0]].focus();
      return false;
    }
    return true;
  }

  ['name', 'reach', 'pickup', 'return'].forEach(function (name) {
    form.elements[name].addEventListener('input', function () {
      if (form.elements[name].getAttribute('aria-invalid')) setError(name, false);
    });
  });

  function compose() {
    var lines = [
      'Hello VanVentures,',
      '',
      'I would like a rental quote.',
      '',
      'Name: ' + form.elements.name.value.trim(),
      'Contact: ' + form.elements.reach.value.trim(),
      'Pickup: ' + prettyDate(pickup.value),
      'Return: ' + prettyDate(dropoff.value),
      'Vehicle: ' + form.elements.type.value
    ];
    var people = form.elements.people.value.trim();
    var notes = form.elements.notes.value.trim();
    if (people) lines.push('Travelers: ' + people);
    if (notes) lines.push('', 'Notes: ' + notes);
    lines.push('', 'Thank you.');
    return lines.join('\n');
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!validate()) return;
    var body = compose();
    var subject = 'Rental quote request, ' + prettyDate(pickup.value) + ' to ' + prettyDate(dropoff.value);
    textEl.textContent = body;
    mailEl.href =
      'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    copyBtn.textContent = 'Copy request';
    form.hidden = true;
    ready.hidden = false;
    ready.focus({ preventScroll: true });
    ready.scrollIntoView({ block: 'nearest' });
  });

  editBtn.addEventListener('click', function () {
    ready.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function selectRequestText() {
    var range = document.createRange();
    range.selectNodeContents(textEl);
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  copyBtn.addEventListener('click', function () {
    var text = 'To: ' + EMAIL + '\n\n' + textEl.textContent;
    function done(ok) {
      if (ok) {
        copyBtn.textContent = 'Copied';
      } else {
        selectRequestText();
        copyBtn.textContent = 'Selected, press copy';
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          done(true);
        },
        function () {
          done(fallbackCopy(text));
        }
      );
    } else {
      done(fallbackCopy(text));
    }
  });

  /* "Request a group quote" preselects the multi-vehicle option */
  document.querySelectorAll('[data-prefill="group"]').forEach(function (link) {
    link.addEventListener('click', function () {
      form.elements.type.value = 'Several vehicles';
      if (!ready.hidden) {
        ready.hidden = true;
        form.hidden = false;
      }
    });
  });
})();
