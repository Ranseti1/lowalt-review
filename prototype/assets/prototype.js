/* 低空经济企业分类与复核平台 V2.0.1 共享组件与业务状态引擎
   全部统计由 data.js（V1.2.1 数据库只读导出）计算，核心页面不手写业务数字 */
(function () {
  const D = window.V2_DATA;
  const STORE_KEY = "v201_state";
  const DEFINITE = ["主要环节", "其他涉及环节", "核实后排除"];
  const DEFER = ["待核"];
  const DECISION_OPTIONS = [
    ["主要环节", "该企业低空业务的主要归属环节"],
    ["其他涉及环节", "存在关联，但非主要业务环节"],
    ["核实后排除", "经原始证据核实，不属于低空业务"],
    ["待核", "证据仍不足，暂缓判断并等待补充证据"],
  ];
  const NAV = [
    { key: "overview", label: "工作概览", href: "index.html", icon: "grid" },
    { key: "enterprises", label: "企业数据库", href: "enterprises.html", icon: "list" },
    { key: "workbench", label: "复核工作台", href: "workbench.html", icon: "layers", badge: () => D.stats.queues.priority.count },
    { key: "reviews", label: "复核记录", href: "reviews.html", icon: "clock" },
    { key: "guide", label: "使用说明", href: "guide.html", icon: "info" },
  ];
  const ICONS = {
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" stroke-linecap="round"/></svg>',
    layers: '<svg viewBox="0 0 24 24"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 4 9-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01" stroke-linecap="round"/></svg>',
    brand: '<svg class="brand-mark" viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#2446A8"/><circle cx="18" cy="18" r="10.5" stroke="#9FB8F6" stroke-width="1.3"/><path d="M9 23.5 18 11l9 12.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 23.5h9" stroke="#4FD1C5" stroke-width="2" stroke-linecap="round"/></svg>',
  };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function q(name, fallback) {
    const m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
    return m ? decodeURIComponent(m[1]) : (fallback == null ? "" : fallback);
  }
  function byCode(code) { return D.enterprises.find(e => e.demo_code === code) || null; }
  function byCand(rowNo) {
    for (const e of D.enterprises) {
      const c = e.candidates.find(x => String(x.source_row_no) === String(rowNo));
      if (c) return { ent: e, cand: c };
    }
    return null;
  }
  function queueCodes(key) {
    const q0 = D.stats.queues[key];
    return q0 ? q0.codes : D.stats.queues[D.stats.default_queue].codes;
  }
  function queueEnterprises(key) {
    const codes = queueCodes(key);
    return codes.map(byCode).filter(Boolean);
  }
  function queueOf(code) {
    for (const k of Object.keys(D.stats.queues)) {
      if (D.stats.queues[k].codes.includes(code) && k !== "all") return k;
    }
    return "all";
  }

  function defaultState() {
    return { decisions: {}, history: [], session: { current_code: "", current_cand: "", current_queue: D.stats.default_queue, draft_decision: "", draft_reason: "", skipped: [], visited: [] } };
  }
  function loadState() {
    try {
      const st = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!st || typeof st !== "object") return defaultState();
      st.decisions = st.decisions || {};
      st.history = st.history || [];
      st.session = Object.assign(defaultState().session, st.session || {});
      return st;
    } catch (e) { return defaultState(); }
  }
  function saveState(st) { localStorage.setItem(STORE_KEY, JSON.stringify(st)); }
  function resetState() { localStorage.removeItem(STORE_KEY); }
  function getDecision(rowNo) {
    const st = loadState();
    if (st.decisions[rowNo]) return st.decisions[rowNo].decision;
    for (const e of D.enterprises) {
      const c = e.candidates.find(x => String(x.source_row_no) === String(rowNo));
      if (c && c.review) return c.review;
    }
    return null;
  }
  function getDecisionRecord(rowNo) { return loadState().decisions[rowNo] || null; }
  function recordDecision(ent, cand, decision, reason) {
    const st = loadState();
    const prev = getDecision(cand.source_row_no);
    const rec = {
      decision, reason,
      reviewer: "演示复核员",
      reviewed_at: new Date().toISOString().slice(0, 19).replace("T", " "),
      evidence_version: "v1.2.1",
    };
    st.decisions[cand.source_row_no] = rec;
    st.history.push({
      history_id: st.history.length + 1,
      source_row_no: cand.source_row_no,
      demo_code: ent.demo_code,
      segment_code: cand.segment_code,
      segment_name: cand.segment_name,
      previous_decision: prev || "未复核",
      decision, reason,
      reviewer: rec.reviewer,
      reviewed_at: rec.reviewed_at,
      action_type: prev ? "修订" : "首次复核",
      evidence_version: rec.evidence_version,
    });
    saveState(st);
    return rec;
  }
  function updateSession(patch) {
    const st = loadState();
    st.session = Object.assign(st.session, patch);
    saveState(st);
  }
  function isDefinite(d) { return DEFINITE.includes(d); }
  function isDeferred(d) { return DEFER.includes(d); }

  function enterpriseStats(ent) {
    const total = ent.candidates.length;
    let processed = 0, completed = 0, deferred = 0;
    ent.candidates.forEach(c => {
      const d = getDecision(c.source_row_no);
      if (d) {
        processed++;
        if (isDefinite(d)) completed++;
        else if (isDeferred(d)) deferred++;
      }
    });
    let status = "未复核", cls = "neutral";
    if (processed === 0) { status = "未复核"; cls = "neutral"; }
    else if (completed === total) { status = "已完成"; cls = "ok"; }
    else if (deferred > 0 && completed + deferred === total) { status = "待补充证据"; cls = "warn"; }
    else { status = "复核中"; cls = "info"; }
    return { total, processed, completed, deferred, status, cls };
  }
  function globalStats() {
    let processed = 0, completed = 0, deferred = 0, touched = new Set();
    D.enterprises.forEach(e => {
      const s = enterpriseStats(e);
      processed += s.processed; completed += s.completed; deferred += s.deferred;
      if (s.processed > 0) touched.add(e.demo_code);
    });
    return { processed, completed, deferred, total: D.stats.candidate_total, enterprises: touched.size };
  }
  function queueStats(key) {
    const ents = queueEnterprises(key);
    const total = ents.reduce((a, e) => a + e.candidates.length, 0);
    let processed = 0, completed = 0;
    ents.forEach(e => { const s = enterpriseStats(e); processed += s.processed; completed += s.completed; });
    return { enterprises: ents.length, candidates: total, processed, completed };
  }
  function statusTag(ent) {
    const s = enterpriseStats(ent);
    return '<span class="tag ' + s.cls + '">' + s.status + "</span>";
  }
  function agreementTag(a) {
    const map = { "一致": ["ok", "一致"], "不一致": ["danger", "方法冲突"], "仅弱线索": ["warn", "仅弱线索"], "无关键词候选": ["neutral", "无关键词候选"] };
    const [cls, text] = map[a] || ["neutral", a || "未收录"];
    return '<span class="tag ' + cls + '">' + text + "</span>";
  }
  function labelTag(label, text) {
    return label === 0 ? '<span class="tag warn">待核</span>' : '<span class="tag info">' + esc(text || "") + "</span>";
  }
  function decisionTag(d) {
    const map = { "主要环节": "ok", "其他涉及环节": "info", "核实后排除": "danger", "待核": "warn" };
    return d ? '<span class="tag ' + (map[d] || "neutral") + '">' + esc(d) + "</span>" : '<span class="tag neutral">未复核</span>';
  }

  function highlightScope(ent) {
    const kw = ent.keyword_evidence || {};
    const kws = (kw.matched_keywords || []).slice().sort((a, b) => b.length - a.length);
    const ctxs = (kw.context_scope_words || []).slice().sort((a, b) => b.length - a.length);
    const all = [...kws, ...ctxs].filter(Boolean);
    if (!all.length) return esc(ent.business_scope);
    const re = new RegExp("(" + all.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "g");
    return esc(ent.business_scope).replace(re, m =>
      kws.includes(m) ? '<mark class="kw">' + m + "</mark>" : '<mark class="ctx">' + m + "</mark>");
  }

  function shell(active, crumb, extraTop) {
    const navHtml = NAV.map(n => {
      const badge = n.badge ? '<span class="nav-badge">' + n.badge() + "</span>" : "";
      return '<a class="nav-item ' + (n.key === active ? "active" : "") + '" href="' + n.href + '">' +
        ICONS[n.icon] + "<span>" + n.label + "</span>" + badge + "</a>";
    }).join("");
    const sidebar = '<aside class="sidebar">' +
      '<div class="brand">' + ICONS.brand + '<div><div class="brand-title">低空产业分类复核台</div><div class="brand-sub">个人科研作品集</div></div></div>' +
      '<nav class="nav"><div class="nav-group-label">工作台导航</div>' + navHtml + "</nav>" +
      '<div class="sidebar-foot"><b>演示环境</b> · 独立构造虚拟数据<br/>共 ' + D.stats.enterprise_total + ' 家企业 · ' + D.stats.candidate_total + ' 条候选</div></aside>';
    const topbar = '<header class="topbar"><div class="breadcrumb">' + crumb + '</div>' +
      '<div class="top-actions">' + (extraTop || "") +
      '<span class="env-pill">演示环境 · 虚拟数据</span>' +
      '<a class="top-link" href="guide.html">使用帮助</a></div></header>';
    document.body.insertAdjacentHTML("afterbegin", sidebar + topbar);
  }

  function toast(msg) {
    let el = document.getElementById("v2-toast");
    if (!el) { el = document.createElement("div"); el.id = "v2-toast"; el.className = "toast"; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("show");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 3000);
  }

  function packetModal(ent) {
    const p = {
      packet_type: "证据包预览",
      demo_code: ent.demo_code,
      enterprise_name: ent.name,
      auto_label: ent.label_text,
      agreement: ent.semantic ? ent.semantic.agreement : "",
      effective_threshold: ent.semantic ? ent.semantic.effective_threshold : "",
      reference_threshold: ent.semantic ? ent.semantic.reference_threshold : "",
      matched_keywords: ent.keyword_evidence.matched_keywords,
      candidate_count: ent.candidates.length,
      patent_count: ent.patents.length,
      candidate_reviews: ent.candidates.map(c => ({
        source_row_no: c.source_row_no,
        segment: c.segment_code + " " + c.segment_name,
        decision: getDecision(c.source_row_no) || "未复核",
      })),
    };
    let ov = document.getElementById("v2-overlay");
    if (!ov) { ov = document.createElement("div"); ov.id = "v2-overlay"; ov.className = "overlay"; document.body.appendChild(ov); }
    ov.innerHTML = '<div class="modal"><div class="modal-head"><div class="modal-title">证据包 · ' + esc(ent.demo_code) +
      '</div><button class="btn btn-sm" id="v2-close">关闭</button></div><div class="modal-body">' +
      '<pre class="json">' + esc(JSON.stringify(p, null, 2)) + "</pre></div></div>";
    ov.classList.add("open");
    ov.querySelector("#v2-close").onclick = () => ov.classList.remove("open");
    ov.onclick = e => { if (e.target === ov) ov.classList.remove("open"); };
  }

  window.V2 = {
    D, ICONS, NAV, DEFINITE, DEFER, DECISION_OPTIONS, esc, q, byCode, byCand,
    queueCodes, queueEnterprises, queueOf, defaultState, loadState, saveState, resetState,
    getDecision, getDecisionRecord, recordDecision, updateSession, isDefinite, isDeferred,
    enterpriseStats, globalStats, queueStats, statusTag, agreementTag, labelTag, decisionTag,
    highlightScope, shell, toast, packetModal
  };
  // 供自动化测试读取业务状态
  window.V2_TEST = {
    state: () => loadState(),
    enterpriseStats: code => enterpriseStats(byCode(code)),
    globalStats,
    queueStats,
    getDecision,
    highlightScope: code => highlightScope(byCode(code)),
  };
})();
