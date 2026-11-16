// Enquiry form — progressive enhancement only.
//
// The form is a plain POST to enquiry.php and works with this file absent or
// broken: the handler redirects to thank-you.html. All this adds is inline
// validation, an inline confirmation that keeps the page where it was, and a
// mailto fallback for the one case the form cannot recover from on its own —
// enquiry.php not answering, because it was never uploaded or PHP is off. In
// that case the details someone just typed are the thing worth saving, so they
// go into a pre-filled email rather than being lost with the page.

const SUPPORT_MAIL = 'support@bigdomainhost.com';
const SUPPORT_TEL = '+91 75994 50220';

/** Indian mobile, or an international number of a plausible length. */
function phoneOk(value) {
  const digits = value.replace(/\D+/g, '');
  if (digits.length === 10) return /^[6-9]/.test(digits);
  if (digits.length === 12) return digits.startsWith('91');
  return digits.length >= 8 && digits.length <= 15;
}

function emailOk(value) {
  // Deliberately loose. The server validates properly, and a clever regex here
  // only ever rejects somebody's perfectly good address.
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function check(form) {
  const get = (n) => form.elements[n];
  const errors = {};

  if (get('name').value.trim().length < 2) {
    errors.name = 'Please tell us your name.';
  }
  if (!phoneOk(get('phone').value)) {
    errors.phone = 'Ten digits is all we need — or add your country code.';
  }
  if (!emailOk(get('email').value)) {
    errors.email = 'We need a working email to send your confirmation to.';
  }
  if (!get('plan').value) {
    errors.plan = 'Pick the plan or service you are asking about.';
  }
  return errors;
}

function paintErrors(form, errors) {
  form.querySelectorAll('.enq__err').forEach((el) => {
    const field = el.dataset.errFor;
    const input = form.elements[field];
    const msg = errors[field];
    el.textContent = msg || '';
    el.hidden = !msg;
    if (input) {
      input.classList.toggle('is-bad', Boolean(msg));
      // The error text is next to the field; aria-describedby is what makes a
      // screen reader read it out when focus lands there.
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      if (msg && !el.id) el.id = `${form.id}-err-${field}`;
      if (msg) input.setAttribute('aria-describedby', el.id);
      else input.removeAttribute('aria-describedby');
    }
  });

  const first = Object.keys(errors)[0];
  if (first && form.elements[first]) form.elements[first].focus();
}

/** Everything typed so far, as a mailto: we can hand over if the post fails. */
function mailtoFallback(form) {
  const v = (n) => (form.elements[n]?.value || '').trim();
  const body = [
    `Name:   ${v('name')}`,
    `Mobile: ${v('phone')}`,
    `Email:  ${v('email')}`,
    `Plan:   ${v('plan')}`,
    '',
    v('message') || '(no message)',
  ].join('\n');
  return `mailto:${SUPPORT_MAIL}`
    + `?subject=${encodeURIComponent(`Hosting enquiry — ${v('plan')}`)}`
    + `&body=${encodeURIComponent(body)}`;
}

/**
 * Preselect the plan the visitor clicked Enquire on.
 *
 * The pricing table puts the plan in the URL fragment (#plan=...; older links
 * used the query string, ?plan=...) using exactly the
 * wording of the matching <option>, so this is a lookup rather than a guess.
 * An unrecognised value — a hand-edited URL, or a plan renamed in pricing.json
 * after someone bookmarked the link — leaves the dropdown on its placeholder
 * rather than selecting something the visitor did not ask for.
 */
function applyPlan(form, wanted) {
  const select = form.elements.plan;
  const match = [...select.options].find((o) => o.value === wanted);
  if (!match) return false;

  select.value = match.value;

  const banner = form.querySelector('[data-enq-chosen]');
  if (banner) {
    banner.querySelector('[data-enq-chosen-plan]').textContent = match.value;
    banner.hidden = false;
  }

  // They have already told us the plan, so start them on the first thing we
  // still need rather than making them find it.
  form.elements.name.focus({ preventScroll: true });
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

function preselectPlan(form) {
  form.querySelector('[data-enq-change]')?.addEventListener('click', (e) => {
    e.preventDefault();
    form.elements.plan.focus();
  });

  // #plan= keeps every plan link on the one URL crawlers see; ?plan= is still read for old links and bookmarks.
  let wanted = new URLSearchParams(location.search).get('plan');
  if (!wanted && location.hash.startsWith('#plan=')) {
    try { wanted = decodeURIComponent(location.hash.slice(6)); } catch { wanted = null; }
  }
  if (wanted) applyPlan(form, wanted);

  // Same-page "Get a quote" buttons carry the plan in data-enq-plan and link to
  // the form's #anchor, so crawlers never see a ?plan= copy of the page.
  document.querySelectorAll('a[data-enq-plan]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (!applyPlan(form, a.dataset.enqPlan)) return;
      e.preventDefault();
      history.replaceState(null, '', a.hash);
      const source = form.querySelector('[data-enq-source]');
      if (source) source.value = location.pathname + '?plan=' + encodeURIComponent(a.dataset.enqPlan) + location.hash;
    });
  });
}

function wire(form) {
  const wrap = form.closest('.enq');
  const done = wrap?.querySelector('.enq__done');
  const button = form.querySelector('.enq__submit');
  const source = form.querySelector('[data-enq-source]');
  // Keep the query string: on this page it names the plan they clicked, which
  // tells us which row in the price table actually earns enquiries.
  if (source) source.value = location.pathname + location.search + location.hash;

  preselectPlan(form);

  // Clear a field's error as soon as it is corrected, so the form stops
  // scolding somebody who has already fixed the thing.
  form.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.name) return;
    const err = form.querySelector(`.enq__err[data-err-for="${el.name}"]`);
    if (err && !err.hidden) {
      err.hidden = true;
      el.classList.remove('is-bad');
      el.removeAttribute('aria-invalid');
    }
  });

  function status(message, kind) {
    let el = form.querySelector('.enq__status');
    if (!el) {
      el = document.createElement('p');
      el.className = 'enq__status';
      el.setAttribute('role', 'alert');
      form.querySelector('.enq__actions').appendChild(el);
    }
    el.className = `enq__status is-${kind}`;
    el.innerHTML = message;
  }

  form.addEventListener('submit', async (e) => {
    const errors = check(form);
    if (Object.keys(errors).length) {
      e.preventDefault();
      paintErrors(form, errors);
      return;
    }

    e.preventDefault();
    paintErrors(form, {});
    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'Sending…';

    let res, data;
    try {
      res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'X-Requested-With': 'fetch', Accept: 'application/json' },
      });
      data = await res.json();
    } catch {
      // enquiry.php did not answer, or answered with something that is not
      // JSON — PHP disabled, or the file never made it onto the server. Hand
      // over the details rather than swallowing them.
      button.disabled = false;
      button.textContent = label;
      status(
        'We could not reach our server just now. '
        + `<a href="${mailtoFallback(form)}">Send this as an email instead</a>, `
        + `or call <a href="tel:${SUPPORT_TEL.replace(/\s/g, '')}">${SUPPORT_TEL}</a> in IST hours, or WhatsApp the same number any time.`,
        'bad',
      );
      return;
    }

    if (!data?.ok) {
      button.disabled = false;
      button.textContent = label;
      if (data?.errors) paintErrors(form, data.errors);
      status(data?.message || 'Something went wrong. Please try once more.', 'bad');
      return;
    }

    if (!done) {
      // No confirmation panel on this page for some reason; the handler's own
      // thank-you page is the right place to end up.
      location.assign('thank-you.html');
      return;
    }

    done.querySelector('[data-enq-ref]')?.replaceChildren(document.createTextNode(data.ref || '—'));
    const mailEl = done.querySelector('[data-enq-mail]');
    if (mailEl && data.email) mailEl.textContent = data.email;

    // A mail failure is logged server-side and the lead is safe, but the
    // customer should not be told an email is coming if it is not.
    if (data.mail === false && data.message) {
      const warn = document.createElement('p');
      warn.className = 'enq__note';
      warn.textContent = data.message;
      done.appendChild(warn);
    }

    form.hidden = true;
    done.hidden = false;
    done.setAttribute('tabindex', '-1');
    done.focus({ preventScroll: true });
    done.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

document.querySelectorAll('.enq__form').forEach(wire);
