/* ============================================================
   DingTalk Help Center — Mintlify 马来语映射和阿里云控件文案
   - Mintlify 自动加载根目录 .js，全站生效、页面可交互后运行。
   - 背景：Mintlify docs.json 的 language 是封闭 enum，不含 ms（马来语）。
     ms 语言块借用受支持码 uz 注册以过校验（URL 仍是 /ms/，由 pages 路径决定）。
     副作用：Mintlify 内置 chrome（语言切换器、搜索、「本页目录」、复制页面、
     AI 助手面板、跳过链接、上一页/下一页等）会渲染成乌兹别克语内置译文。
     本脚本把这些内置字符串就地改回马来语。
   - 四类覆盖：
       1) 语言切换器原生名 O'zbekcha / Oʻzbekcha → Bahasa Melayu
       2) 精确匹配的 chrome 文本节点（TEXT_MAP）
       3) aria-label / placeholder / title 属性（ATTR_MAP + 分页前缀 Keyingi/Oldingi）
       4) 语言切换器误禁用：Mintlify 2026-09-18 起按「语言码/页面路径」判定翻译是否存在，
          借码 uz 找不到 uz/... 而误判——zh/ja/id/en 页禁用马来语、ms 页禁用其余全部。
          五语导航完全镜像，故解除禁用并在点击时按路径前缀互换自行跳转。
   - Mintlify 是 Next.js SPA：MutationObserver 兜住路由切换 / 下拉重建后的
     DOM 重绘。所有改动幂等（只改文本，反复运行结果一致）。
   - 文档正文本身已是马来语译文，本脚本不碰正文，只改平台内置 chrome。
   - Mintlify 原生支持 ms 后可单独移除 uz 映射。
   ============================================================ */
(function () {
  if (typeof document === "undefined") return;

  var SWITCHER_TARGET = "Bahasa Melayu";
  // 匹配乌兹别克语原生名两种撇号变体：O'zbekcha / Oʻzbekcha（大小写不敏感）。
  var UZ_NATIVE_RE = /o.zbek/i;

  // 精确匹配的内置文本节点：乌兹别克语 → 马来语。
  var TEXT_MAP = {
    "Yordamchidan so'rash": "Tanya Pembantu AI",
    "Yordamchidan soʻrash": "Tanya Pembantu AI",
    "Yordamchi": "Pembantu AI",
    "Qidirish...": "Cari...",
    "Qidirish…": "Cari…",
    "Ushbu sahifada": "Pada halaman ini",
    "Sahifani nusxalash": "Salin halaman",
    "Asosiy tarkibga o'tish": "Pergi ke kandungan utama",
    "Asosiy tarkibga oʻtish": "Pergi ke kandungan utama",
    "Javoblar AI yordamida yaratilgan va xatolarga yo'l qo'yilishi mumkin.":
      "Jawapan dijana oleh AI dan mungkin mengandungi kesilapan.",
    "Javoblar AI yordamida yaratilgan va xatolarga yoʻl qoʻyilishi mumkin.":
      "Jawapan dijana oleh AI dan mungkin mengandungi kesilapan."
  };

  // 精确匹配的属性值：aria-label / placeholder / title。
  var ATTR_MAP = {
    "Sahifani nusxalash": "Salin halaman",
    "Qidiruvni ochish": "Buka carian",
    "Sarlavhaga o'tish": "Pergi ke tajuk",
    "Sarlavhaga oʻtish": "Pergi ke tajuk",
    "Savol bering...": "Tanya soalan...",
    "Savol bering…": "Tanya soalan…",
    "Xabar yuborish": "Hantar mesej",
    "Boshqa harakatlar": "Tindakan lain",
    "Yordamchi panelini kattalashtirish": "Besarkan panel pembantu",
    "Yordamchi panelini o'zgartirish": "Ubah panel pembantu",
    "Yordamchi panelini oʻzgartirish": "Ubah panel pembantu",
    "Yordamchi panelini yopish": "Tutup panel pembantu"
  };
  var ATTR_KEYS = ["aria-label", "placeholder", "title"];
  // 分页前缀（内置 aria-label 形如「Keyingi: <页名>」/「Oldingi: <页名>」，页名部分是马来语）。
  var PREFIX_MAP = { "Keyingi:": "Seterusnya:", "Oldingi:": "Sebelumnya:" };

  function mapText(txt) {
    if (UZ_NATIVE_RE.test(txt)) return SWITCHER_TARGET;
    if (Object.prototype.hasOwnProperty.call(TEXT_MAP, txt)) return TEXT_MAP[txt];
    return null;
  }

  function mapAttr(val) {
    if (Object.prototype.hasOwnProperty.call(ATTR_MAP, val)) return ATTR_MAP[val];
    for (var p in PREFIX_MAP) {
      if (Object.prototype.hasOwnProperty.call(PREFIX_MAP, p) && val.indexOf(p) === 0) {
        return PREFIX_MAP[p] + val.slice(p.length);
      }
    }
    return null;
  }

  // 借码 uz 会让 Mintlify 在 /ms/* 页面输出 <html lang="uz">，读屏软件因此把马来语
  // 正文当乌兹别克语朗读，也和 sitemap 的 hreflang="ms" 自相矛盾。就地改回 ms。
  function fixHtmlLang() {
    var p = location.pathname;
    if (p !== "/ms" && p.indexOf("/ms/") !== 0) return;
    var el = document.documentElement;
    if (el.getAttribute("lang") !== "ms") el.setAttribute("lang", "ms");
  }

  // 语言切换器项 id 为 localization-select-item-<code>；code → URL 前缀（en 无前缀，uz 实为 /ms/）。
  var ITEM_SELECTOR = '[data-component-part="localization-select-item"]';
  var ITEM_ID_PREFIX = "localization-select-item-";
  var FIXED_ATTR = "data-dt-locale-fixed";
  var LOCALE_PREFIX = { en: "", zh: "zh", ja: "ja", id: "id", uz: "ms" };

  // 当前路径去掉语言前缀后，拼上目标语言前缀；hash 是各语言自己的标题锚点，不带过去。
  function localizedPath(code) {
    var segs = location.pathname.split("/");
    var first = segs[1];
    var rest = segs.slice(first === "zh" || first === "ja" || first === "id" || first === "ms" ? 2 : 1);
    var prefix = LOCALE_PREFIX[code];
    return "/" + (prefix ? [prefix].concat(rest) : rest).join("/");
  }

  // 解除 Mintlify 对切换项的误禁用（只动被禁用的项，打标记供点击拦截识别）。
  function enableLocaleItems() {
    var items = document.querySelectorAll(ITEM_SELECTOR + "[data-disabled]");
    for (var i = 0; i < items.length; i++) {
      var code = items[i].id.slice(ITEM_ID_PREFIX.length);
      if (!Object.prototype.hasOwnProperty.call(LOCALE_PREFIX, code)) continue;
      items[i].removeAttribute("data-disabled");
      items[i].setAttribute("aria-disabled", "false");
      items[i].setAttribute(FIXED_ATTR, code);
    }
  }

  // 被解禁的项内部仍是 disabled 状态，不会触发 Mintlify 的切换，捕获阶段接管跳转。
  function onLocaleItemClick(e) {
    var item = e.target && e.target.closest ? e.target.closest("[" + FIXED_ATTR + "]") : null;
    if (!item) return;
    e.preventDefault();
    e.stopPropagation();
    location.assign(localizedPath(item.getAttribute(FIXED_ATTR)));
  }

  // 仅处理平台控件已知的默认文案，避免替换文章、代码和搜索结果中的同名文字。
  var CLOUD_LABELS = {
    "Copy the contents from the code block": {
      zh: "复制代码块内容", ja: "コードブロックの内容をコピー",
      id: "Salin isi blok kode", ms: "Salin kandungan blok kod"
    },
    "AI 助手快捷入口": {
      en: "AI assistant shortcut", ja: "AIアシスタントへのショートカット",
      id: "Pintasan Asisten AI", ms: "Akses pantas Pembantu AI"
    },
    "询问 AI": { en: "Ask AI", ja: "AI に質問", id: "Tanya AI", ms: "Tanya AI" },
    "发送给 AI": { en: "Send to AI", ja: "AI に送信", id: "Kirim ke AI", ms: "Hantar kepada AI" },
    "Dock the input in the lower right": {
      zh: "将输入框停靠在右下角", ja: "入力欄を右下に固定",
      id: "Sematkan kotak input di kanan bawah", ms: "Letakkan kotak input di sudut kanan bawah"
    }
  };
  var translated = new WeakMap();

  function cloudLabel(el, lang) {
    var current = el.getAttribute("aria-label");
    var previous = translated.get(el);
    var key = previous && previous.text === current ? previous.key : current;
    if (!Object.prototype.hasOwnProperty.call(CLOUD_LABELS, key)) return;
    var text = CLOUD_LABELS[key][lang] || key;
    if (current === text) return;
    el.setAttribute("aria-label", text);
    translated.set(el, { key: key, text: text });
  }

  function malaySearchHints() {
    var field = document.querySelector('[role="dialog"] input[type="search"][role="combobox"]');
    if (!field) return;
    var dialog = field.closest('[role="dialog"]');
    var hints = { "切换": "Tukar", "打开": "Buka", "关闭": "Tutup" };
    dialog.querySelectorAll('kbd[aria-hidden="true"] + span').forEach(function (el) {
      if (el.children.length || el.closest('[role="option"], [role="listbox"], a')) return;
      var key = el.textContent.trim();
      if (Object.prototype.hasOwnProperty.call(hints, key)) el.textContent = hints[key];
    });
    var clear = field.parentElement.querySelector('button[aria-label="Clear"]');
    if (clear) clear.setAttribute("aria-label", "Kosongkan carian");
  }

  function localizeCloudControls() {
    var shell = document.querySelector(".adoc-shell");
    if (!shell) return;
    var prefix = location.pathname.match(/^\/(zh|ja|id|ms)(?:\/|$)/);
    var lang = prefix ? prefix[1] : "en";
    var controls = 'article .code-block button[aria-label], #ai-assistant-dock[aria-label], #ai-assistant-dock [aria-label]';
    shell.querySelectorAll(controls).forEach(function (el) { cloudLabel(el, lang); });
    if (lang === "ms") malaySearchHints();
  }

  function relabelAll() {
    localizeCloudControls();
    // 0) <html lang>：uz → ms；切换器误禁用项解禁。
    fixHtmlLang();
    enableLocaleItems();
    // 1) 文本节点：走 TreeWalker，只改叶子文本，避开正文（正文不会命中 UZ 映射）。
    var walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var raw = node.textContent;
      if (!raw) continue;
      var trimmed = raw.trim();
      if (!trimmed) continue;
      var next = mapText(trimmed);
      if (next !== null && next !== trimmed) {
        node.textContent = raw.replace(trimmed, next);
      }
    }
    // 2) 属性：aria-label / placeholder / title。
    var withAttr = document.querySelectorAll("[aria-label],[placeholder],[title]");
    for (var i = 0; i < withAttr.length; i++) {
      var el = withAttr[i];
      for (var k = 0; k < ATTR_KEYS.length; k++) {
        var key = ATTR_KEYS[k];
        var v = el.getAttribute(key);
        if (!v) continue;
        var nv = mapAttr(v.trim());
        if (nv !== null && nv !== v) el.setAttribute(key, nv);
      }
    }
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    (window.requestAnimationFrame || window.setTimeout)(function () {
      scheduled = false;
      relabelAll();
    }, 0);
  }

  function start() {
    relabelAll();
    // 兜住 SPA 路由切换 + 下拉/面板动态挂载（内容区在打开时才渲染）。
    // data-disabled：切换器重渲染时 Mintlify 可能把禁用属性加回来，需要再次解禁。
    var obs = new MutationObserver(schedule);
    obs.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-disabled"]
    });
    document.addEventListener("click", onLocaleItemClick, true);
    // patch history，路由切换后立即重跑一次。
    ["pushState", "replaceState"].forEach(function (m) {
      var orig = history[m];
      if (typeof orig === "function") {
        history[m] = function () {
          var r = orig.apply(this, arguments);
          schedule();
          return r;
        };
      }
    });
    window.addEventListener("popstate", schedule);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
