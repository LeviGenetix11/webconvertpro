// Consent-gated tracking loader. Rendered only when at least one tracking ID is configured
// (src/_data/tracking.js). Until the visitor clicks "Accept", NO tracking script is loaded and no
// tracking cookie is set: GA4, Google Ads, Meta Pixel and TikTok Pixel all wait. Events fired
// before that (main.js track()) queue in dataLayer and are only sent if consent is given.
// Choice is remembered in localStorage ("wcp_consent" = granted | denied) and can be changed any
// time via any element with [data-consent-open] (e.g. the footer "Cookie settings" link).
(function () {
  var cfg = window.WCP_TRACKING || {};
  var KEY = "wcp_consent";
  var banner = document.getElementById("consent-banner");
  var loaded = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function addScript(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }

  function load() {
    if (loaded) return;
    loaded = true;
    if (typeof gtag === "function") {
      gtag("consent", "update", { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" });
      if (cfg.ga4 || cfg.ads) {
        addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.ga4 || cfg.ads));
        gtag("js", new Date());
        if (cfg.ga4) gtag("config", cfg.ga4);
        if (cfg.ads) gtag("config", cfg.ads);
      }
    }
    if (cfg.meta) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", cfg.meta);
      window.fbq("track", "PageView");
    }
    if (cfg.tiktok) {
      !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.load = function (e) { var i = "https://analytics.tiktok.com/i18n/pixel/events.js"; ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = i; ttq._t = ttq._t || {}; ttq._t[e] = +new Date; var a = d.createElement("script"); a.async = !0; a.src = i + "?sdkid=" + e + "&lib=" + t; var s = d.getElementsByTagName("script")[0]; s.parentNode.insertBefore(a, s) }; ttq.load(cfg.tiktok); ttq.page() }(window, document, "ttq");
    }
  }

  function show() { if (banner) banner.hidden = false; }
  function hide() { if (banner) banner.hidden = true; }

  if (banner) {
    banner.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-consent]");
      if (!btn) return;
      var choice = btn.getAttribute("data-consent") === "accept" ? "granted" : "denied";
      var previous = get();
      set(choice);
      hide();
      if (choice === "granted") load();
      // Withdrawing consent after scripts loaded: reload so nothing keeps running this session.
      else if (previous === "granted" && loaded) location.reload();
    });
  }
  document.querySelectorAll("[data-consent-open]").forEach(function (el) {
    el.addEventListener("click", function (e) { e.preventDefault(); show(); });
  });

  var current = get();
  if (current === "granted") load();
  else if (current !== "denied") show();
})();
