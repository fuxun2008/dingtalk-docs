/* ============================================================
   DingTalk Help Center — 404 enhancements
   - Mintlify includes its own recommendations and navigation.
     The standalone 404 on Alibaba Cloud only offers a home link.
   - Scoped to the 404 page ONLY (never the .dt-home landing pages,
     which are also custom mode, nor normal doc pages), re-evaluated
     on SPA route changes so nothing leaks across pages:
       1. Tag <html> with `dt-404` so style.css can re-show the real
          #navbar (top bar + product tabs), which custom mode hides,
          and cap the over-tall gradient that made the short 404 scroll.
       2. Expand the framing sentence in #error-description (locale-aware).
          The recommended links themselves are Mintlify's own native
          suggestions, left untouched.
       3. Localize the chrome on a zh/ja/id/ms 404. Mintlify renders the 404
          in the DEFAULT (English) locale regardless of the URL
          prefix, so the navbar tabs, the language selector, the product
          menu and the "Page Not Found" title all come out English on a
          localized URL. Rewrite those labels to the current locale, and
          route navbar-tab clicks to the locale-prefixed page so a
          localized tab never lands on an English doc. (Recommendation
          links stay Mintlify-native English by design.)
   ============================================================ */
(function () {
  if (typeof document === "undefined") return;

  var CLS = "dt-404";

  // Localized framing sentence for the description block.
  var SENTENCE = {
    en: "We couldn't find the page. Maybe you were looking for one of these pages below?",
    zh: "找不到该页面。也许您想找的是以下页面之一？",
    ja: "ページが見つかりませんでした。お探しのページは以下のいずれかではありませんか？",
    id: "Kami tidak dapat menemukan halaman tersebut. Mungkin Anda mencari salah satu halaman di bawah ini?",
    ms: "Kami tidak menemui halaman tersebut. Mungkin anda sedang mencari salah satu halaman di bawah?",
  };

  // Localized "Page Not Found" title.
  var HEADING = { en: "Page Not Found", zh: "页面未找到", ja: "ページが見つかりません", id: "Halaman tidak ditemukan", ms: "Halaman tidak ditemui" };
  var CLOUD_COPY = {
    en: { message: "This page doesn't exist or has moved. Check the link or return to the help center.", home: "Back to Home" },
    zh: { message: "该页面不存在或已移动。请检查链接，或返回帮助中心首页。", home: "返回首页" },
    ja: { message: "ページが存在しないか、移動した可能性があります。リンクを確認するか、ヘルプセンターのホームに戻ってください。", home: "ホームに戻る" },
    id: { message: "Halaman ini tidak ada atau telah dipindahkan. Periksa tautan atau kembali ke beranda Pusat Bantuan.", home: "Kembali ke beranda" },
    ms: { message: "Halaman ini tidak wujud atau telah dipindahkan. Semak pautan atau kembali ke laman utama Pusat Bantuan.", home: "Kembali ke laman utama" },
  };
  var cloudHome = null;
  // A cached SPA card can reappear with the localized href already in place.
  var localizedHomes = new WeakMap();

  // Navbar label overrides, keyed by the English text Mintlify renders.
  // Covers the 11 Help Docs product tabs + the 3 Developer Docs tabs +
  // both product-menu names + the language selector's current value +
  // the Download CTA. Keys must match the EN labels docs.json renders
  // (Mintlify draws the 404 chrome in the default en locale). Order-
  // independent (matched by text).
  var NAV_LABELS = {
    Chats: { zh: "消息", ja: "メッセージ", id: "Pesan", ms: "Sembang" },
    Calendar: { zh: "日历", ja: "カレンダー", id: "Kalender", ms: "Kalendar" },
    Meetings: { zh: "会议", ja: "会議", id: "Rapat", ms: "Mesyuarat" },
    Contacts: { zh: "通讯录", ja: "連絡先", id: "Kontak", ms: "Kenalan" },
    Mail: { zh: "邮箱", ja: "メール", id: "Email", ms: "E-mel" },
    Docs: { zh: "文档", ja: "ドキュメント", id: "Dokumen", ms: "Dokumen" },
    Drive: { zh: "钉盘", ja: "ドライブ", id: "Drive", ms: "Drive" },
    "AI Table": { zh: "AI 表格", ja: "AI テーブル", id: "AI Table", ms: "AI Table" },
    "AI Minutes": { zh: "AI 听记", ja: "AI 議事録", id: "AI Minutes", ms: "AI Minutes" },
    Attendance: { zh: "考勤", ja: "勤怠", id: "Absensi", ms: "Kehadiran" },
    Approval: { zh: "审批", ja: "承認", id: "Persetujuan", ms: "Kelulusan" },
    YiDA: { zh: "宜搭", ja: "YiDA", id: "YiDA", ms: "YiDA" },
    "Admin Console": { zh: "管理控制台", ja: "管理コンソール", id: "Konsol Admin", ms: "Konsol Pentadbir" },
    "Developer Guide": { zh: "开发指南", ja: "開発ガイド", id: "Panduan pengembang", ms: "Panduan Pembangun" },
    "Server API": { zh: "服务端 API", ja: "サーバー API", id: "Server API", ms: "Server API" },
    "YiDA API": { zh: "宜搭 API", ja: "YiDA API", id: "YiDA API", ms: "YiDA API" },
    "Help Docs": { zh: "帮助文档", ja: "ヘルプドキュメント", id: "Pusat Bantuan", ms: "Pusat Bantuan" },
    "Developer Docs": { zh: "开发文档", ja: "開発ドキュメント", id: "Platform Terbuka", ms: "Platform Terbuka" },
    English: { zh: "中文", ja: "日本語", id: "Bahasa Indonesia", ms: "Bahasa Melayu" },
    Download: { zh: "下载", ja: "ダウンロード", id: "Unduh", ms: "Muat Turun" },
  };

  // First path segment of every product tab — used to spot a navbar-tab
  // click that must be re-pointed at the localized page.
  var TAB_ROOTS = {
    im: 1, calendar: 1, meetings: 1, contacts: 1, mail: 1,
    docs: 1, drive: 1, aitable: 1, "ai-minutes": 1,
    attendance: 1, approval: 1, yida: 1,
    oa: 1, open: 1,
  };

  function detectLang() {
    var p = location.pathname;
    if (p.indexOf("/zh/") === 0 || p === "/zh") return "zh";
    if (p.indexOf("/ja/") === 0 || p === "/ja") return "ja";
    if (p.indexOf("/id/") === 0 || p === "/id") return "id";
    if (p.indexOf("/ms/") === 0 || p === "/ms") return "ms";
    return "en";
  }

  // The Mintlify 404 page shows a big language-independent "404" number
  // inside <main>; landing pages carry .dt-home; doc pages are not in
  // custom mode. Require all three signals to avoid false positives.
  function isMint404() {
    if (document.querySelector(".dt-home")) return false;
    var main = document.querySelector("main");
    if (!main) return false;
    var nodes = main.querySelectorAll("*");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length === 0 && el.textContent.trim() === "404") return true;
    }
    return false;
  }

  function homePath(lang) {
    return lang === "en" ? "/" : "/" + lang + "/index";
  }

  // Normal articles also use mode "none". Require the full standalone
  // error card and only touch its own home link, never the /llms.txt link.
  function localizeCloud404(lang) {
    if (document.getElementById("adoc-layout") || document.querySelector(".adoc-shell, .dt-home, main, article")) return null;
    var titles = document.querySelectorAll("body > div > div > div:first-child + h1");
    if (titles.length !== 1) return null;
    var title = titles[0];
    var parts = title.parentElement.children;
    if (parts.length !== 4 || parts[0].children.length || parts[0].textContent.trim() !== "404") return null;
    var description = parts[2];
    if (title.children.length || description.tagName !== "P" || description.children.length) return null;
    var link = parts[3].querySelector(":scope > a[href]:only-child");
    if (!link) return null;
    var original = link.getAttribute("href");
    if (original !== "/" && original !== localizedHomes.get(link)) return null;

    var walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
    var label;
    while ((label = walker.nextNode())) {
      if (label.nodeValue.trim() && !label.parentElement.closest("svg")) break;
    }
    if (!label) return null;
    var copy = CLOUD_COPY[lang];
    var href = homePath(lang);
    if (title.textContent !== HEADING[lang]) title.textContent = HEADING[lang];
    if (description.textContent !== copy.message) description.textContent = copy.message;
    if (label.nodeValue !== copy.home) label.nodeValue = copy.home;
    if (original !== href) {
      link.setAttribute("href", href);
      localizedHomes.set(link, href);
    }
    return link;
  }

  // Swap ONLY the framing sentence — the first text node in
  // #error-description that isn't inside a suggestion link — so
  // Mintlify's native recommended links stay intact and nothing
  // flickers. Idempotent: skips once our sentence is in place.
  function enhanceDescription(lang) {
    var desc = document.getElementById("error-description");
    if (!desc) return;
    var sentence = SENTENCE[lang] || SENTENCE.en;

    var walker = document.createTreeWalker(desc, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (n.parentElement && n.parentElement.closest("a")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var node = walker.nextNode();
    if (!node) return;
    if (node.nodeValue.trim() === sentence) return;
    node.nodeValue = sentence;
  }

  // Rewrite the English navbar labels + the title to `lang`. English 404
  // is left exactly as Mintlify renders it. Matched by text so it's
  // independent of DOM nesting/order; idempotent once translated.
  function localizeChrome(lang) {
    if (lang === "en") return;

    var nav = document.getElementById("navbar");
    if (nav) {
      var walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          var t = n.nodeValue && n.nodeValue.trim();
          return t && NAV_LABELS[t] && NAV_LABELS[t][lang]
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        },
      });
      var pending = [], n;
      while ((n = walker.nextNode())) pending.push(n);
      pending.forEach(function (node) {
        node.nodeValue = NAV_LABELS[node.nodeValue.trim()][lang];
      });
    }

    var title = document.getElementById("error-title");
    if (title && HEADING[lang] && title.textContent.trim() !== HEADING[lang]) {
      title.textContent = HEADING[lang];
    }
  }

  // Both routers can retain the original English destination after the
  // href changes. Let embed-mode.js carry the share flag on its own.
  function on404Click(e) {
    if (!cloudHome && !document.documentElement.classList.contains(CLS)) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var lang = detectLang();
    if (lang === "en") return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    if (cloudHome) {
      if (a !== cloudHome || document.documentElement.classList.contains("dt-embed")) return;
      e.preventDefault();
      e.stopPropagation();
      location.assign(homePath(lang));
      return;
    }
    if (!a.closest("#navbar")) return;
    var url;
    try {
      url = new URL(a.getAttribute("href"), location.origin);
    } catch (_) {
      return;
    }
    if (url.origin !== location.origin) return;
    var segs = url.pathname.split("/").filter(Boolean);
    if (!segs.length || !TAB_ROOTS[segs[0]]) return; // not a product tab (or already prefixed)
    e.preventDefault();
    e.stopPropagation();
    location.assign("/" + lang + url.pathname + url.search + url.hash);
  }

  function sync() {
    var mode = document.documentElement.getAttribute("data-page-mode");
    cloudHome = mode === "none" ? localizeCloud404(detectLang()) : null;
    var on = mode === "custom" && isMint404();
    var has = document.documentElement.classList.contains(CLS);
    if (on) {
      if (!has) document.documentElement.classList.add(CLS);
      var lang = detectLang();
      enhanceDescription(lang);
      localizeChrome(lang);
    } else if (has) {
      document.documentElement.classList.remove(CLS);
    }
  }

  // Re-check on client-side navigation (Mintlify is a Next.js SPA):
  // patch the history API and debounce a MutationObserver that catches
  // the async content swap.
  function schedule() {
    if (schedule._t) return;
    schedule._t = setTimeout(function () {
      schedule._t = null;
      sync();
    }, 60);
  }

  ["pushState", "replaceState"].forEach(function (m) {
    var orig = history[m];
    if (typeof orig !== "function") return;
    history[m] = function () {
      var r = orig.apply(this, arguments);
      schedule();
      return r;
    };
  });
  window.addEventListener("popstate", schedule);
  document.addEventListener("click", on404Click, true);

  var obs = new MutationObserver(schedule);
  obs.observe(document.body || document.documentElement, { childList: true, subtree: true });

  sync();
})();
