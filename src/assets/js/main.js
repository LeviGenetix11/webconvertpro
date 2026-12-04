// Transparent-over-hero header: solid once scrolled past the hero
(function () {
  var header = document.querySelector('.site-header--transparent');
  if (!header) return;
  function update() { header.classList.toggle('is-scrolled', window.scrollY > 40); }
  update();
  window.addEventListener('scroll', update, { passive: true });
})();

// Mobile navigation
(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); }
  });
})();

// Before/after slider
(function () {
  document.querySelectorAll('.ba').forEach(function (ba) {
    var range = ba.querySelector('.ba-range');
    if (!range) return;
    var set = function (v) { ba.style.setProperty('--pos', v + '%'); };
    range.addEventListener('input', function () { set(range.value); });

    // One orchestrated load moment: sweep from mostly "before" to the middle.
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { set(range.value); return; }
    var start = 88, end = 38, t0 = null, dur = 1400, touched = false;
    range.addEventListener('pointerdown', function () { touched = true; });
    range.addEventListener('keydown', function () { touched = true; });
    set(start);
    function step(ts) {
      if (touched) return;
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var v = start + (end - start) * eased;
      set(v); range.value = Math.round(v);
      if (p < 1) requestAnimationFrame(step);
    }
    setTimeout(function () { requestAnimationFrame(step); }, 500);
  });
})();

// Pre-select service on the form from ?service= links
(function () {
  var sel = document.getElementById('f-service');
  if (!sel) return;
  var q = new URLSearchParams(window.location.search).get('service');
  if (q) { for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === q) sel.selectedIndex = i; } }
})();

// Pre-fill city on the form from ?city= links (used by the service areas page)
(function () {
  var city = document.getElementById('f-city');
  if (!city) return;
  var q = new URLSearchParams(window.location.search).get('city');
  if (q) city.value = q;
})();

// Reusable lead-form attribution, async submission and standardized conversion tracking.
//
// Event taxonomy (fixed names — segment by the params, don't invent new event names):
//   cta_click            { cta_id }
//   form_start            { form_id }            — first focus in a lead form
//   form_submit           { form_id }            — CONFIRMED success only (Formspree returned ok)
//   form_error            { form_id, reason }    — reason: "validation" | "server" | "network"
//   assessment_requested   { form_id }            — the free Online Visibility Report form succeeded (primary offer)
//   preview_requested      { form_id }            — any "free preview" form succeeded
//   audit_requested        { form_id }            — the free website audit form succeeded
//   resource_download       { form_id }            — a lead-magnet/report/tool request succeeded
//   marketing_consent_given { form_id }           — the optional newsletter checkbox was ticked
//   appointment_booked      { cta_id }            — a link to the configured calendar URL was clicked
//   vsl_start / vsl_progress { label, percent }   — wired by window.wcpTrackVSL(videoEl, label)
//   portfolio_interaction   { label }
//   calculator_completed    {}                    — wired by window.wcpTrackCalculatorCompleted()
//
// Any <form data-lead-form="some_id"> gets UTM/referrer/landing-page auto-fill, start/submit/error
// tracking, async (fetch-based) submission with duplicate-submission prevention, an inline branded
// success/error message, and a retry button on failure — entered values are never cleared on error.
// A success message is only ever shown after the receiving service (Formspree) confirms success.
// No personally identifiable information (name, email, phone) is ever sent to gtag/fbq here.
(function () {
  var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var params = new URLSearchParams(window.location.search);
  var stored = {};
  try {
    keys.forEach(function (k) {
      var v = params.get(k);
      if (v) sessionStorage.setItem(k, v);
      stored[k] = sessionStorage.getItem(k) || "";
    });
    if (!sessionStorage.getItem("referrer") && document.referrer) sessionStorage.setItem("referrer", document.referrer);
    if (!sessionStorage.getItem("landing_page")) sessionStorage.setItem("landing_page", window.location.pathname);
    stored.referrer = sessionStorage.getItem("referrer") || "";
    stored.landing_page = sessionStorage.getItem("landing_page") || "";
    // First-touch attribution: captured once per browser, never overwritten. Last-touch is just `stored` above.
    if (!localStorage.getItem("wcp_first_touch_source")) {
      localStorage.setItem("wcp_first_touch_source", stored.utm_source || (stored.referrer ? "referral" : "direct"));
      localStorage.setItem("wcp_first_touch_campaign", stored.utm_campaign || "");
      localStorage.setItem("wcp_first_touch_landing_page", stored.landing_page || "");
    }
  } catch (e) {
    stored = { utm_source: "", utm_medium: "", utm_campaign: "", utm_content: "", utm_term: "", referrer: "", landing_page: "" };
  }

  // These are the events that represent a real business conversion (not just UI interaction) —
  // the only ones that also fire a Google Ads conversion, when an Ads ID/label is configured.
  var ADS_CONVERSION_EVENTS = { assessment_requested: 1, preview_requested: 1, audit_requested: 1, resource_download: 1, appointment_booked: 1 };
  var firedOnce = {};
  function track(name, extra) {
    var payload = {};
    for (var k in extra) payload[k] = extra[k];
    if (typeof gtag !== "function") return;
    gtag("event", name, payload);
    if (ADS_CONVERSION_EVENTS[name] && window.WCP_GOOGLE_ADS_ID && window.WCP_GOOGLE_ADS_CONVERSION_LABEL) {
      gtag("event", "conversion", { send_to: window.WCP_GOOGLE_ADS_ID + "/" + window.WCP_GOOGLE_ADS_CONVERSION_LABEL });
    }
  }
  // Fires an event at most once per page load for a given name+form_id pair — guards against
  // double-firing from a stray duplicate listener or a user re-triggering the same browser event.
  function trackOnce(name, extra) {
    var key = name + ":" + (extra && extra.form_id || "");
    if (firedOnce[key]) return;
    firedOnce[key] = true;
    track(name, extra);
  }
  function trackMeta(name, data) {
    if (typeof fbq === "function") fbq("track", name, data || {});
  }
  function trackTikTok(name, data) {
    if (window.ttq && typeof window.ttq.track === "function") window.ttq.track(name, data || {});
  }
  window.wcpTrack = track;
  window.wcpTrackMeta = trackMeta;
  window.wcpTrackTikTok = trackTikTok;

  // Every lead form on the site is fundamentally a "free preview" request unless it's one of
  // these named resource magnets — see docs/analytics-setup.md for the full taxonomy writeup.
  var RESOURCE_FORMS = { growth_playbook: 1, directory_scan: 1, local_seo_audit: 1, competitor_analysis: 1, growth_assessment: 1, branding_preview: 1, calculator: 1 };
  function conversionEventFor(formId) {
    if (formId === "visibility_assessment") return "assessment_requested";
    if (formId === "website_audit") return "audit_requested";
    if (RESOURCE_FORMS[formId]) return "resource_download";
    return "preview_requested";
  }
  // Each note says exactly what happens next. Confirmation and delivery emails are sent by
  // api/submit-lead.js (lib/lead-emails.js); timeframes match the promise on each form's page.
  // Personalised work is checked by a person first, so these never claim it's already in the inbox.
  var CONFIRM = "You'll get a confirmation email in the next few minutes";
  var SUCCESS_NOTE = {
    visibility_assessment: CONFIRM + ", and your personalised recommendations within two business days.",
    hero: CONFIRM + ", and your homepage preview within one business day.",
    preview: CONFIRM + ", and your homepage preview within one business day.",
    website_audit: CONFIRM + ", and your website audit within one business day.",
    local_seo_audit: CONFIRM + ", and your local visibility scorecard within one business day.",
    gbp: CONFIRM + ", and your Google Business Profile review within one business day.",
    directory_scan: CONFIRM + ", and your directory scan results within two business days.",
    branding_preview: CONFIRM + ", and your brand preview within two business days. Want us to factor in your current logo? Reply to that email with it attached.",
    growth_assessment: CONFIRM + ", and your digital growth assessment within three business days.",
    competitor_analysis: CONFIRM + ", and your competitor comparison within one business day.",
    growth_playbook: 'Your download link is on its way to your inbox. You can also <a href="/assets/downloads/contractor-growth-playbook.pdf" data-track-cta="growth_playbook_download">download the Playbook now</a>.',
    calculator: "Your results are on their way to your inbox.",
    missed_call_calculator: "Your results are on their way to your inbox.",
    social: "We'll email your sample month of post ideas within one business day.",
    branding: "We'll reply within one business day to confirm scope and next steps.",
  };
  function successNoteFor(formId) { return SUCCESS_NOTE[formId] || CONFIRM + ", and your homepage preview within one business day."; }

  function buildStatusEl(form) {
    var el = form.querySelector(".form-status");
    if (el) return el;
    el = document.createElement("div");
    el.className = "form-status";
    el.setAttribute("role", "status");
    var anchorRow = form.querySelector('button[type="submit"]');
    var anchor = anchorRow ? anchorRow.closest("div") : null;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(el, anchor);
    else form.appendChild(el);
    return el;
  }

  document.querySelectorAll("form[data-lead-form]").forEach(function (form) {
    Object.keys(stored).forEach(function (k) {
      var field = form.querySelector('[name="' + k + '"]');
      if (field) field.value = stored[k];
    });
    var formId = form.getAttribute("data-lead-form");
    var submitBtn = form.querySelector('button[type="submit"]');
    var statusEl = buildStatusEl(form);
    var started = false, submitting = false;

    form.addEventListener("focusin", function () {
      if (!started) { started = true; track("form_start", { form_id: formId }); }
    });

    function setStatus(kind, html) {
      statusEl.hidden = false;
      statusEl.className = "form-status form-status--" + kind;
      statusEl.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
      statusEl.innerHTML = html;
      statusEl.setAttribute("tabindex", "-1");
      try { statusEl.focus(); } catch (e) {}
    }

    function restoreButton() {
      submitting = false;
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitBtn.dataset.label || submitBtn.textContent; }
    }

    function showError(reason) {
      restoreButton();
      var msg = reason === "network"
        ? "We couldn't reach the server — check your connection and try again. Nothing was lost; your details are still filled in below."
        : "Something went wrong sending that. Nothing was lost — your details are still filled in below. Please try again" + (window.WCP_PHONE_DISPLAY ? ", or call us at " + window.WCP_PHONE_DISPLAY + "." : ".");
      setStatus("error", "<p>" + msg + "</p>");
      var retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn btn--ghost form-status__retry";
      retryBtn.textContent = "Try again";
      retryBtn.addEventListener("click", attemptSubmit);
      statusEl.appendChild(retryBtn);
      track("form_error", { form_id: formId, reason: reason });
    }

    function randomId() {
      try { return crypto.randomUUID(); } catch (e) { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
    }

    function attemptSubmit() {
      if (submitting) return;
      if (!form.checkValidity()) { form.reportValidity(); track("form_error", { form_id: formId, reason: "validation" }); return; }
      submitting = true;
      statusEl.hidden = true;
      statusEl.innerHTML = "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.label = submitBtn.dataset.label || submitBtn.textContent;
        submitBtn.textContent = "Sending…";
      }
      var formData = new FormData(form);
      formData.set("submitted_at", new Date().toISOString());
      formData.set("first_touch_source", (function () { try { return localStorage.getItem("wcp_first_touch_source") || ""; } catch (e) { return ""; } })());
      formData.set("submission_id", randomId());
      var consentGiven = formData.get("marketing_consent") === "yes";
      if (consentGiven) formData.set("consent_timestamp", new Date().toISOString());
      var payload = {};
      formData.forEach(function (v, k) { payload[k] = v; });
      fetch(form.action, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { Accept: "application/json", "Content-Type": "application/json" },
      })
        .then(function (res) {
          if (!res.ok) { showError("server"); return; }
          submitting = false;
          setStatus("success", "<p><strong>Got it — thanks.</strong> " + successNoteFor(formId) + "</p>");
          if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sent ✓"; }
          form.querySelectorAll("input, select, textarea, button").forEach(function (f) { if (f !== submitBtn) f.disabled = true; });
          trackOnce("form_submit", { form_id: formId });
          trackOnce(conversionEventFor(formId), { form_id: formId });
          trackMeta("Lead");
          trackTikTok("SubmitForm");
          if (consentGiven) trackOnce("marketing_consent_given", { form_id: formId });
        })
        .catch(function () { showError("network"); });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      attemptSubmit();
    });
  });

  document.querySelectorAll("[data-track-cta]").forEach(function (el) {
    el.addEventListener("click", function () { track("cta_click", { cta_id: el.getAttribute("data-track-cta") }); });
  });

  // Appointment-scheduling links: any link pointing at the configured calendar URL fires a
  // dedicated event, gracefully doing nothing when no calendar URL is configured.
  if (window.WCP_CALENDAR_URL) {
    document.querySelectorAll('a[href="' + window.WCP_CALENDAR_URL + '"]').forEach(function (el) {
      el.addEventListener("click", function () { track("appointment_booked", { cta_id: el.getAttribute("data-track-cta") || "calendar_link" }); });
    });
  }

  // Portfolio interaction — Phase 3 extends this with filters, modes and full-screen previews.
  var portfolio = document.getElementById("portfolio");
  if (portfolio) {
    portfolio.addEventListener("click", function (e) {
      var card = e.target.closest(".work-card");
      if (!card) return;
      var h = card.querySelector("h3");
      track("portfolio_interaction", { label: h ? h.textContent : "" });
    });
  }

  // VSL progress helper — Phase 2 attaches this to the video sales letter player.
  window.wcpTrackVSL = function (video, label) {
    if (!video) return;
    var fired = {}, started = false;
    video.addEventListener("play", function () { if (!started) { started = true; track("vsl_start", { label: label || "" }); } });
    video.addEventListener("timeupdate", function () {
      if (!video.duration) return;
      var pct = (video.currentTime / video.duration) * 100;
      [25, 50, 75, 100].forEach(function (mark) {
        if (pct >= mark && !fired[mark]) { fired[mark] = true; track("vsl_progress", { label: label || "", percent: mark }); }
      });
    });
  };

  // Calculator-completion helper — called by the website opportunity calculator's own script.
  window.wcpTrackCalculatorCompleted = function () { trackOnce("calculator_completed", {}); };

  // Auto-wire any VSL player on the page (partials/vsl-player.njk sets data-vsl-label). Done here,
  // rather than in an inline <script> next to the player, because an inline script runs as soon
  // as the parser reaches it — before this deferred script has defined wcpTrackVSL above.
  document.querySelectorAll("video[data-vsl-label]").forEach(function (video) {
    window.wcpTrackVSL(video, video.getAttribute("data-vsl-label"));
  });
})();

// Interactive portfolio — industry filter + full-screen preview modal with device-size toggle
// and, where a before/after pair exists, an interactive drag-to-compare slider.
(function () {
  var grid = document.querySelector(".work-grid");
  var modal = document.getElementById("portfolio-modal");
  if (!grid || !modal) return;

  // Industry filter
  document.querySelectorAll("[data-portfolio-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("[data-portfolio-filter]").forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");
      var filter = btn.getAttribute("data-portfolio-filter");
      grid.querySelectorAll(".work-card").forEach(function (card) {
        card.hidden = filter !== "all" && card.getAttribute("data-industry") !== filter;
      });
      if (typeof window.wcpTrack === "function") window.wcpTrack("portfolio_interaction", { label: "filter_" + filter });
    });
  });

  // Modal elements
  var frame = modal.querySelector("[data-pm-frame]");
  var titleEl = modal.querySelector("[data-pm-title]");
  var industryEl = modal.querySelector("[data-pm-industry]");
  var descEl = modal.querySelector("[data-pm-description]");
  var tagsEl = modal.querySelector("[data-pm-tags]");
  var ctaEl = modal.querySelector("[data-pm-cta]");
  var lastFocused = null;

  function initBaSlider(ba) {
    var range = ba.querySelector(".ba-range");
    if (!range) return;
    range.addEventListener("input", function () { ba.style.setProperty("--pos", range.value + "%"); });
  }

  function openModal(trigger) {
    lastFocused = document.activeElement;
    titleEl.textContent = trigger.getAttribute("data-title") || "";
    industryEl.textContent = (trigger.getAttribute("data-industry-label") || "").replace(/&middot;/g, "·").replace(/&amp;/g, "&");
    descEl.textContent = trigger.getAttribute("data-description") || "";
    var tags = (trigger.getAttribute("data-tags") || "").split(",").filter(Boolean);
    tagsEl.innerHTML = tags.map(function (t) { return '<span class="portfolio-tag">' + t + "</span>"; }).join("");
    ctaEl.href = trigger.getAttribute("data-cta-href") || "/contact/";
    ctaEl.setAttribute("data-track-cta", trigger.getAttribute("data-cta-track") || "portfolio_modal_cta");

    if (trigger.getAttribute("data-ba") === "true") {
      var before = trigger.getAttribute("data-before"), after = trigger.getAttribute("data-after");
      frame.innerHTML = '<div class="ba" style="--pos:50%"><div class="ba-chrome"><i></i><i></i><i></i><span>Drag to compare</span></div>' +
        '<div class="ba-pane ba-before" aria-hidden="true"><span class="ba-tag">Before</span><img src="' + before + '" alt=""></div>' +
        '<div class="ba-pane ba-after" aria-hidden="true"><span class="ba-tag">After</span><img src="' + after + '" alt=""></div>' +
        '<input class="ba-range" type="range" min="0" max="100" value="50" aria-label="Drag to compare the before and after website">' +
        '<div class="ba-handle"></div></div>';
      initBaSlider(frame.firstElementChild);
    } else {
      var img1 = trigger.getAttribute("data-img1");
      var img1Alt = trigger.getAttribute("data-img1-alt") || "";
      var img2 = trigger.getAttribute("data-img2");
      var html = '<img src="' + img1 + '" alt="' + img1Alt + '">';
      if (img2) html += '<img src="' + img2 + '" alt="' + (trigger.getAttribute("data-img2-alt") || "") + '" style="margin-top:12px">';
      frame.innerHTML = html;
    }

    modal.querySelectorAll("[data-pm-device]").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-pm-device") === "desktop");
      b.setAttribute("aria-selected", b.getAttribute("data-pm-device") === "desktop" ? "true" : "false");
    });
    frame.classList.remove("is-tablet", "is-mobile");

    modal.hidden = false;
    document.body.classList.add("ba-lock");
    if (typeof window.wcpTrack === "function") window.wcpTrack("portfolio_interaction", { label: trigger.getAttribute("data-title") || "" });
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("ba-lock");
    frame.innerHTML = "";
    if (lastFocused) lastFocused.focus();
  }

  document.querySelectorAll("[data-portfolio-trigger]").forEach(function (trigger) {
    trigger.addEventListener("click", function () { openModal(trigger); });
  });
  modal.querySelectorAll("[data-portfolio-close]").forEach(function (el) {
    el.addEventListener("click", closeModal);
  });
  modal.querySelectorAll("[data-pm-device]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      modal.querySelectorAll("[data-pm-device]").forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");
      var device = btn.getAttribute("data-pm-device");
      frame.classList.remove("is-tablet", "is-mobile");
      if (device === "tablet") frame.classList.add("is-tablet");
      if (device === "mobile") frame.classList.add("is-mobile");
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });
})();

// Footer year
(function () { var y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear(); })();

// Scroll reveal — progressive enhancement only; elements with .reveal stay fully visible if this never runs
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  var targets = document.querySelectorAll('.reveal');
  if (!targets.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
    });
  }, { threshold: .15 });
  targets.forEach(function (el) { el.classList.add('reveal-ready'); io.observe(el); });
})();

// Conditional form fields — progressive enhancement. A wrapper with data-show-when="field=value"
// (e.g. data-show-when="has_website=yes") is shown only while that field has that value. Without
// JS every field stays visible, so the form still works. Hidden fields are disabled so they aren't
// submitted half-filled, and re-enabled when shown again.
(function () {
  var wrappers = document.querySelectorAll('[data-show-when]');
  if (!wrappers.length) return;
  wrappers.forEach(function (w) {
    var parts = w.getAttribute('data-show-when').split('=');
    var form = w.closest('form');
    if (!form || parts.length !== 2) return;
    function current() {
      var checked = form.querySelector('[name="' + parts[0] + '"]:checked');
      if (checked) return checked.value;
      var field = form.querySelector('select[name="' + parts[0] + '"]');
      return field ? field.value : '';
    }
    function sync() {
      var show = current() === parts[1];
      w.hidden = !show;
      w.querySelectorAll('input, select, textarea').forEach(function (f) { f.disabled = !show; });
    }
    form.querySelectorAll('[name="' + parts[0] + '"]').forEach(function (f) { f.addEventListener('change', sync); });
    sync();
  });
})();

// Instant website check (/free-visibility-report/). Progressive enhancement: without JS the full
// report form below still works. Calls /api/quick-check (fact-only, no contact details), renders
// the score, categories and findings with text labels (not colour alone), keeps the result in
// sessionStorage so a reload or a failed submission never loses it, and prefills the report form.
(function () {
  var form = document.querySelector('[data-quick-check]');
  if (!form) return;
  var input = form.querySelector('input[name="url"]');
  var btn = form.querySelector('button[type="submit"]');
  var status = form.querySelector('.qc-status');
  var box = document.querySelector('[data-qc-results]');
  var KEY = 'wcp_quick_check';
  var LABEL = { good: 'Working', improve: 'Worth fixing', info: 'For reference' };
  var ICON = { good: '✓', improve: '!', info: 'i' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(name, extra) { if (window.wcpTrack) window.wcpTrack(name, extra || {}); }
  function setStatus(kind, html) { status.hidden = !html; status.className = 'full qc-status qc-status--' + kind; status.innerHTML = html || ''; }
  function reportForm() { return document.querySelector('form[data-lead-form="visibility_assessment"]'); }
  function prefill(data) {
    var f = reportForm(); if (!f) return;
    var yes = f.querySelector('input[name="has_website"][value="yes"]');
    if (data && yes) { yes.checked = true; yes.dispatchEvent(new Event('change', { bubbles: true })); }
    var site = f.querySelector('input[name="website"]'); if (site && data) site.value = data.url;
    var ps = f.querySelector('input[name="preliminary_score"]'); if (ps && data && data.score) ps.value = (data.score.score == null ? 'not scored' : data.score.score + '/100') + ' (' + data.score.coverage.checksAssessed + ' automated checks)';
  }
  function render(data) {
    box.querySelector('[data-qc-score]').textContent = data.score.score == null ? '–' : data.score.score;
    box.querySelector('[data-qc-url]').textContent = data.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    var c = data.score.coverage;
    box.querySelector('[data-qc-coverage]').textContent = 'Based on ' + c.checksAssessed + ' automated checks across ' + c.categoriesAssessed + ' of ' + c.categoriesTotal + ' categories. Anything not checked is left out of the score, not counted against you.';
    box.querySelector('[data-qc-cats]').innerHTML = data.score.categories.map(function (k) {
      var txt = k.score == null ? 'Checked in your full report' : k.passed + ' of ' + k.assessed + ' checks passed';
      return '<li><span class="qc-cat-name">' + esc(k.name) + '</span><span class="qc-bar" aria-hidden="true"><i style="width:' + (k.score || 0) + '%"></i></span><span class="qc-cat-val">' + esc(txt) + '</span></li>';
    }).join('');
    box.querySelector('[data-qc-findings]').innerHTML = data.findings.map(function (f) {
      return '<li class="qc-f qc-f--' + esc(f.status) + '"><span class="qc-icon" aria-hidden="true">' + (ICON[f.status] || 'i') + '</span><div><strong>' + esc(f.label) + '</strong> <span class="qc-tag">' + (LABEL[f.status] || '') + '</span><br>' + esc(f.detail) + '</div></li>';
    }).join('');
    box.hidden = false;
    prefill(data);
  }
  try { var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (saved && saved.ok) { input.value = saved.url; render(saved); } } catch (e) {}

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var url = (input.value || '').trim();
    if (!url) { setStatus('error', 'Enter your website address, like yourbusiness.ca.'); input.focus(); return; }
    busy = true; btn.disabled = true; btn.dataset.label = btn.dataset.label || btn.textContent; btn.textContent = 'Checking…';
    setStatus('loading', 'Checking your homepage. This usually takes about 10 seconds…');
    track('report_check_started');
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
    fetch('/api/quick-check', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ url: url, _hp: form.querySelector('[name="_hp"]').value }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (data) {
        if (!data || !data.ok) { setStatus('error', esc((data && data.message) || 'Something went wrong running the check.') + ' <button type="button" class="linklike" data-qc-retry>Try again</button>'); track('report_check_failed', { reason: (data && data.error) || 'unknown' }); return; }
        setStatus('', '');
        try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
        render(data);
        track('report_check_completed');
        box.querySelector('[data-qc-score]').closest('.qc-score').scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
      .catch(function () { setStatus('error', 'We couldn\'t reach our checker. Check your connection. <button type="button" class="linklike" data-qc-retry>Try again</button>'); track('report_check_failed', { reason: 'network' }); })
      .then(function () { clearTimeout(timer); busy = false; btn.disabled = false; btn.textContent = btn.dataset.label; });
  });
  status.addEventListener('click', function (e) { if (e.target.closest('[data-qc-retry]')) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); });
  document.querySelectorAll('[data-qc-nosite]').forEach(function (a) {
    a.addEventListener('click', function () {
      var f = reportForm(); if (!f) return;
      var no = f.querySelector('input[name="has_website"][value="no"]'); if (no) { no.checked = true; no.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  });
})();
