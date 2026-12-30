/* Blink developer pages: opens the next developer page in the same language without a full reload.
   Loads only developer pages of this same site. Stores nothing and connects nowhere else.
   If anything is unexpected, the browser opens the page the normal way. */
(function () {
  "use strict";
  var OK = /^(\/[a-z-]+)?\/(dev|api-reference)\/[a-z0-9-]+\/?$/, got = {}, turn = 0, here = location.pathname;
  var first = (OK.exec(here) || [])[2];
  function area(u) { var m = u.origin === location.origin && OK.exec(u.pathname); return m ? (m[1] || "") + "/" : ""; }
  function load(p) {
    return got[p] || (got[p] = fetch(p, { redirect: "error" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .catch(function (e) { delete got[p]; throw e; }));
  }
  function spot(hash) {
    var e = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (e) e.scrollIntoView(); else window.scrollTo(0, 0);
  }
  function open(u, push) {
    var mine = ++turn;
    load(u.pathname).then(function (t) {
      if (mine !== turn) return;
      var d = new DOMParser().parseFromString(t, "text/html"), parts = [".dev-first", ".dev-parts"];
      [".dev-side", ".dev-menu-list"].forEach(function (s) { if (!d.querySelector(s) || !document.querySelector(s)) throw new Error(s); });
      parts.forEach(function (s) { if (!d.querySelector(s) || !document.querySelector(s)) throw new Error(s); });
      if (first !== "dev" && d.querySelector("[data-live]")) throw new Error("live"); /* the tutorials code is on the guides only */
      if (push) history.pushState(null, "", u.href);
      here = u.pathname;
      var menu = function (x) { return (x.querySelector(".dev-topic") || document.body).getAttribute("data-topic"); };
      if (menu(d) !== menu(document)) { /* every topic has its own menu */
        [".dev-side", ".dev-menu-list"].forEach(function (s) { document.querySelector(s).replaceChildren.apply(document.querySelector(s), Array.from(document.adoptNode(d.querySelector(s)).childNodes)); });
        document.querySelector(".dev-side").scrollTop = 0;
      }
      parts.forEach(function (s) { document.querySelector(s).replaceWith(document.adoptNode(d.querySelector(s))); });
      document.title = d.title;
      document.querySelectorAll("a.lang-menu-link").forEach(function (a) {
        var b = d.querySelector('a.lang-menu-link[hreflang="' + a.hreflang + '"]'); if (b) a.setAttribute("href", b.getAttribute("href"));
      });
      document.querySelectorAll("a.dev-side-link").forEach(function (a) {
        if (a.pathname === here) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      if (document.querySelector(".dev-menu-mobile.is-open")) document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      spot(u.hash);
      document.dispatchEvent(new Event("blinkdev:page"));
    }).catch(function () { if (mine === turn) location.href = u.href; });
  }
  function target(e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.hasAttribute("download")) return null;
    var u = new URL(a.href); return area(u) && area(u) === area(location) && u.pathname !== here ? u : null;
  }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var u = target(e); if (u) { e.preventDefault(); open(u, true); }
  });
  document.addEventListener("pointerover", function (e) { var u = target(e); if (u) load(u.pathname).catch(function () {}); });
  window.addEventListener("popstate", function () { if (location.pathname !== here) open(new URL(location.href), false); });
})();
