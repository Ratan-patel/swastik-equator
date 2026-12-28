(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyWithFeedback(btn, text, idleLabel, okLabel = "Copied ✓") {
    const show = (label, state) => {
      if (!btn) return;
      if (btn._copyTimer) clearTimeout(btn._copyTimer);
      btn.textContent = label;
      if (state) btn.dataset.copyState = state;
      else delete btn.dataset.copyState;
      btn._copyTimer = setTimeout(() => {
        btn.textContent = idleLabel;
        delete btn.dataset.copyState;
        btn._copyTimer = null;
      }, state === "err" ? 2600 : 1800);
    };
    const clip = navigator.clipboard;
    if (!clip || typeof clip.writeText !== "function") {
      show("Copy unavailable — select text", "err");
      return Promise.resolve(false);
    }
    return clip.writeText(text).then(
      () => { show(okLabel, "ok"); return true; },
      () => { show("Copy failed — select manually", "err"); return false; }
    );
  }

  /* Reusable WAI-ARIA tablist controller (Arrow/Home/End + roving tabindex + aria-selected/controls) */
  function initTablist(tablistEl, onSelect) {
    if (!tablistEl) return;
    const tabs = $$('[role="tab"]', tablistEl);
    if (!tabs.length) return;

    function activate(tab, moveFocus = false) {
      const targetPanelId = tab.getAttribute("aria-controls");
      const distinctPanels = new Set(tabs.map((t) => t.getAttribute("aria-controls")).filter(Boolean)).size > 1;
      tabs.forEach((t) => {
        const selected = t === tab;
        t.classList.toggle("active", selected);
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.setAttribute("tabindex", selected ? "0" : "-1");
        if (distinctPanels) {
          const pid = t.getAttribute("aria-controls");
          const panel = pid ? document.getElementById(pid) : null;
          if (panel) {
            panel.hidden = !selected;
            panel.classList.toggle("active", selected);
          }
        }
      });
      if (!distinctPanels && targetPanelId) {
        const shared = document.getElementById(targetPanelId);
        if (shared && tab.id) shared.setAttribute("aria-labelledby", tab.id);
      }
      if (moveFocus) tab.focus();
      onSelect(tab);
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          activate(tabs[nextIdx], true);
        }
      });
    });
  }

  /* -------- Announcement Bar Dismiss -------- */
  const promoBar = $("#promoBar");
  $("#promoClose")?.addEventListener("click", () => {
    promoBar?.remove();
  });

  /* -------- Theme Toggle -------- */
  const THEME_KEY = "swastik_equator_theme";
  let redrawEquatorCanvas = null;
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.setAttribute("data-theme", savedTheme);
    }
  } catch (_) { /* ignore storage restrictions */ }

  const themeBtn = $("#themeToggle");
  const SUN_SVG = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l1.41 1.41M19.07 4.93l1.41 1.41"/>';
  const MOON_SVG = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';

  function syncThemeIcon() {
    if (!themeBtn) return;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const icon = $("#themeIcon");
    if (icon) icon.innerHTML = isLight ? MOON_SVG : SUN_SVG;
    themeBtn.title = isLight ? "Switch to dark executive theme" : "Switch to light boardroom theme";
    themeBtn.setAttribute("aria-label", themeBtn.title);
  }
  syncThemeIcon();

  themeBtn?.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* ignore */ }
    syncThemeIcon();
    if (typeof redrawEquatorCanvas === "function") redrawEquatorCanvas();
  });

  /* -------- Mobile Menu -------- */
  const burger = $("#burger");
  const navLinks = $("#navLinks");
  burger?.addEventListener("click", () => {
    const open = navLinks?.classList.toggle("open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  $$("#navLinks a").forEach((a) =>
    a.addEventListener("click", () => {
      navLinks?.classList.remove("open");
      burger?.setAttribute("aria-expanded", "false");
    })
  );

  /* -------- Scroll-Spy Active Nav & Smart FAB Visibility -------- */
  const navAnchors = $$("#navLinks a");
  const navTargets = navAnchors
    .map((a) => ({ a, sec: $(a.getAttribute("href")) }))
    .filter((item) => item.sec);
  const fabAi = $("#fabAi");
  const aiSec = $("#ai-advisor");
  const toolsSec = $("#tools");

  function syncScrollUi() {
    const y = window.scrollY;
    if (y < 360) {
      navAnchors.forEach((x) => x.classList.remove("active"));
    } else {
      let current = null;
      for (const t of navTargets) {
        if (t.sec.getBoundingClientRect().top <= 180) current = t;
      }
      navAnchors.forEach((x) => x.classList.remove("active"));
      if (current) current.a.classList.add("active");
    }

    if (fabAi) {
      const vh = window.innerHeight || 800;
      const inAi = aiSec ? aiSec.getBoundingClientRect().top < vh * 0.85 && aiSec.getBoundingClientRect().bottom > 100 : false;
      const inTools = toolsSec ? toolsSec.getBoundingClientRect().top < vh * 0.8 && toolsSec.getBoundingClientRect().bottom > 180 : false;
      fabAi.classList.toggle("show", y > 420 && !inAi && !inTools);
    }
  }
  window.addEventListener("scroll", syncScrollUi, { passive: true });
  syncScrollUi();

  /* -------- Live HUD UTC Clock -------- */
  const hudClock = $("#hudClock");
  function tickClock() {
    if (!hudClock) return;
    hudClock.textContent = `UTC ${new Date().toISOString().slice(11, 19)}`;
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* -------- Orbital Equator Cyber-Globe Canvas -------- */
  const canvas = $("#equatorCanvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;
    let isPageVisible = !document.hidden;
    let isInView = true;
    let rafId = null;
    let angle = 0;
    let pulsePhase = 0;
    let width = 0;
    let height = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(260, rect.width);
      height = Math.max(240, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame();
    }

    const nodes = [
      { lat: 0.02, lon: 0.0, label: "EQUATOR · CORE", color: "#10b981" },
      { lat: 0.5, lon: 1.35, label: "DEL · HQ", color: "#22d3ee" },
      { lat: 0.72, lon: 0.25, label: "EU · GDPR", color: "#38bdf8" },
      { lat: 0.65, lon: -1.3, label: "NA · SOC2", color: "#22d3ee" },
      { lat: 0.06, lon: 1.82, label: "APAC · SG", color: "#10b981" },
      { lat: -0.45, lon: 0.5, label: "MEA · HUB", color: "#f59e0b" },
      { lat: -0.52, lon: 2.45, label: "AU · ANZ", color: "#38bdf8" },
      { lat: 0.12, lon: -0.82, label: "LATAM", color: "#22d3ee" }
    ];

    function project(lat, lon, r, cx, cy, tilt) {
      const x = Math.cos(lat) * Math.sin(lon);
      const y0 = Math.sin(lat);
      const z0 = Math.cos(lat) * Math.cos(lon);
      const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
      const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
      return { x: cx + x * r, y: cy - y * r, z };
    }

    function drawFrame() {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const r = Math.min(width, height) * 0.4;
      const tilt = 0.34;

      const glow = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.45);
      glow.addColorStop(0, isLight ? "rgba(2,132,199,0.14)" : "rgba(34,211,238,0.16)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Outer orbit ring
      ctx.beginPath();
      ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
      ctx.strokeStyle = isLight ? "rgba(2,132,199,0.18)" : "rgba(34,211,238,0.16)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Latitudes
      for (const deg of [-60, -30, 0, 30, 60]) {
        const lat = (deg * Math.PI) / 180;
        ctx.beginPath();
        for (let i = 0; i <= 72; i++) {
          const lon = (i / 72) * Math.PI * 2 + angle;
          const p = project(lat, lon, r, cx, cy, tilt);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle =
          deg === 0
            ? isLight ? "rgba(5,150,105,0.9)" : "rgba(16,185,129,0.88)"
            : isLight ? "rgba(15,23,42,0.11)" : "rgba(148,163,184,0.16)";
        ctx.lineWidth = deg === 0 ? 2 : 1;
        ctx.stroke();
      }

      // Longitudes
      for (let m = 0; m < 8; m++) {
        const lon = (m / 8) * Math.PI * 2 + angle;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const lat = -Math.PI / 2 + (i / 48) * Math.PI;
          const p = project(lat, lon, r, cx, cy, tilt);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = isLight ? "rgba(2,132,199,0.14)" : "rgba(56,189,248,0.16)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Rim
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = isLight ? "rgba(2,132,199,0.42)" : "rgba(34,211,238,0.45)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Arcs from DEL HQ
      const projected = nodes.map((n) => ({ ...n, ...project(n.lat, n.lon + angle, r, cx, cy, tilt) }));
      const hq = projected[1];
      projected.forEach((p, idx) => {
        if (idx === 1 || p.z < -0.15 || hq.z < -0.3) return;
        const mx = (hq.x + p.x) / 2;
        const my = (hq.y + p.y) / 2 - 22;
        ctx.beginPath();
        ctx.moveTo(hq.x, hq.y);
        ctx.quadraticCurveTo(mx, my, p.x, p.y);
        ctx.strokeStyle = isLight ? "rgba(2,132,199,0.26)" : "rgba(34,211,238,0.32)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Moving signal pulse along arc
        const t = (pulsePhase + idx * 0.17) % 1;
        const px = (1 - t) * (1 - t) * hq.x + 2 * (1 - t) * t * mx + t * t * p.x;
        const py = (1 - t) * (1 - t) * hq.y + 2 * (1 - t) * t * my + t * t * p.y;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? "#0284c7" : "#22d3ee";
        ctx.fill();
      });

      // Nodes & labels
      projected.forEach((p) => {
        if (p.z < -0.25) return;
        const alpha = Math.max(0.3, Math.min(1, (p.z + 0.5) / 1.4));
        ctx.globalAlpha = alpha;
        if (p.label === "DEL · HQ") {
          const haloR = 8 + Math.sin(pulsePhase * Math.PI * 2) * 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(34,211,238,0.5)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.label === "DEL · HQ" ? 4.8 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.font = "600 10px ui-monospace, Menlo, Consolas, monospace";
        ctx.fillStyle = isLight ? "#0b1220" : "#e2e8f0";
        ctx.fillText(p.label, p.x + 8, p.y + 3);
        ctx.globalAlpha = 1;
      });
    }

    function stepFrame() {
      rafId = null;
      if (reduced || !isPageVisible || !isInView) return;
      angle += 0.0036;
      pulsePhase = (pulsePhase + 0.007) % 1;
      drawFrame();
      rafId = requestAnimationFrame(stepFrame);
    }

    function syncLoop() {
      if (!reduced && isPageVisible && isInView) {
        if (rafId === null) rafId = requestAnimationFrame(stepFrame);
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    redrawEquatorCanvas = drawFrame;
    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => {
      isPageVisible = !document.hidden;
      syncLoop();
    });
    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", (ev) => {
        reduced = Boolean(ev.matches);
        drawFrame();
        syncLoop();
      });
    }
    if (typeof IntersectionObserver === "function") {
      const canvasIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.target === canvas) {
              isInView = Boolean(en.isIntersecting);
              syncLoop();
            }
          });
        },
        { threshold: 0.02 }
      );
      canvasIo.observe(canvas);
    }
    drawFrame();
    syncLoop();
  }

  /* -------- Live Evidence Terminal Tabs -------- */
  const TERM_SNIPPETS = {
    sarif: `{
  "$schema": "https://json.schemastore.org/sarif-2.1.0.json",
  "version": "2.1.0",
  "runs": [{
    "tool": { "driver": { "name": "Swastik-Equator-Engine" } },
    "results": [{
      "ruleId": "OWASP-ASI02-MCP-SSRF",
      "level": "error",
      "message": { "text": "Unrestricted outbound fetch in MCP tool." },
      "properties": {
        "cvss_v4": 8.7,
        "remediation": "Enforce domain allowlist + RFC1918 egress block."
      }
    }]
  }]
}`,
    asi03: `// Client-Side ASI03 Outbound Secret Guard
input:  "Debug auth header Bearer eyJhbGciOiJSUzI1NiIs..."
        "AWS key AKIA****************"
filter: [REDACTED:BEARER]
        [REDACTED:AWS_KEY]
audit:  { "redactedCount": 2, "bytesBlocked": 68, "egress": "SAFE" }

// Zero raw API tokens, PEM private keys, or GitHub PATs
// ever leave the browser session.`,
    roe: `SWASTIK EQUATOR :: AUTHORIZATION LEDGER (SAMPLE)
------------------------------------------------
engagement_id : SE-2026-Q4-019
scope_type    : Web + GraphQL API + LLM Copilot
allowed_hosts : staging-api.example.invalid
forbidden     : prod-db.*, third-party-payments.*
window_utc    : 2026-12-26T04:00Z .. 2027-01-09T18:00Z
chain_digest  : sha256:9f84c1d2...a3b0e1
status        : SIGNED_ROE_VERIFIED`
  };
  const termOut = $("#terminalOutput");
  function renderTerm(key) {
    if (!termOut) return;
    termOut.textContent = TERM_SNIPPETS[key] || TERM_SNIPPETS.sarif;
  }
  renderTerm("sarif");
  initTablist($(".term-tabs"), (tab) => renderTerm(tab.dataset.term));

  /* -------- Shared Modal System (Focus Trap + Scroll Lock + Focus Restore) -------- */
  const modal = $("#serviceModal");
  const modalBody = $("#modalBody");
  let lastModalTrigger = null;

  function getFocusableInModal() {
    if (!modal) return [];
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
      .filter((el) => !el.hidden && el.getAttribute("aria-hidden") !== "true");
  }

  function openModalHtml(html) {
    if (!modal || !modalBody) return;
    if (!modal.classList.contains("open")) {
      lastModalTrigger = document.activeElement;
    }
    modalBody.innerHTML = html;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("modal-open");
    document.body.classList.add("modal-open");
    const closeBtn = $("#closeModalBtn");
    closeBtn?.addEventListener("click", closeModal);
    const focusables = getFocusableInModal();
    if (closeBtn && typeof closeBtn.focus === "function") closeBtn.focus();
    else if (focusables[0] && typeof focusables[0].focus === "function") focusables[0].focus();
  }

  function closeModal() {
    if (!modal || !modal.classList.contains("open")) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("modal-open");
    document.body.classList.remove("modal-open");
    if (lastModalTrigger && typeof lastModalTrigger.focus === "function") {
      lastModalTrigger.focus();
    }
    lastModalTrigger = null;
  }

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (!modal || !modal.classList.contains("open")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === "Tab") {
      const focusables = getFocusableInModal();
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !modal.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !modal.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* -------- Services Modal -------- */
  const SERVICES = {
    soc: {
      title: "Managed Detection & Response (SOC / MDR)",
      subtitle: "Continuous telemetry engineering, detection-as-code & threat hunting",
      timeline: "Onboarding: 2–4 Weeks · Ongoing Retainer",
      frameworks: "NIST CSF 2.0 · MITRE ATT&CK v16 · Sigma · CERT-In 2022",
      deliverables: [
        "SIEM/log-pipeline architecture review and high-signal alert noise reduction",
        "MITRE ATT&CK-mapped Sigma detection rules tailored to cloud & identity logs",
        "Escalation runbooks aligned with India's CERT-In 6-hour reporting window",
        "Monthly executive posture scorecard & threat-hunting briefing"
      ]
    },
    vapt: {
      title: "Offensive Security, VAPT & Red Teaming",
      subtitle: "Manual-first penetration testing across web, API, mobile, network & cloud",
      timeline: "Typical Sprint: 1–3 Weeks + Retest",
      frameworks: "OWASP Top 10:2025 · API Top 10 · WSTG v4.2 · PTES · CVSS v4.0",
      deliverables: [
        "Business-logic, OAuth2/JWT, SSRF, injection & privilege-escalation testing",
        "Reproducible PoC evidence, CVSS v4.0 scoring & SARIF 2.1.0 CI/CD exports",
        "Written Rules of Engagement (RoE) enforcement with SHA-256 audit logging",
        "Executive remediation briefing + complimentary fix-verification retest"
      ]
    },
    ai: {
      title: "AI & Agentic Security (LLM Red Teaming)",
      subtitle: "Hardening copilots, RAG pipelines, MCP tool servers & autonomous agents",
      timeline: "Typical Assessment: 1–2 Weeks",
      frameworks: "OWASP Agentic Top 10 (2026) ASI01–ASI10 · OWASP LLM · NIST AI RMF",
      deliverables: [
        "Goal-hijack, direct/indirect prompt injection & RAG memory-poisoning tests",
        "MCP tool authorization, SSRF egress, secret-leak & excessive-agency audits",
        "Human-in-the-loop approval gate architecture & circuit-breaker design",
        "Prioritized hardening backlog using automated adversarial evaluation harnesses"
      ]
    },
    cloud: {
      title: "Cloud, DevSecOps & Zero-Trust Architecture",
      subtitle: "Securing AWS, Azure, GCP, Kubernetes, Terraform & CI/CD supply chains",
      timeline: "Typical Engagement: 2–4 Weeks",
      frameworks: "CIS Benchmarks · SLSA · NIST SP 800-207 (Zero Trust)",
      deliverables: [
        "IAM least-privilege review, cross-account trust & workload identity audit",
        "Kubernetes RBAC, network-policy, container image & SBOM supply-chain checks",
        "Secret-scanning gates, branch protection, signed releases & provenance review",
        "Hardened Terraform/IaC baselines & edge security headers/CSP architecture"
      ]
    },
    grc: {
      title: "GRC, ISO 27001, SOC 2 & DPDP Act Readiness",
      subtitle: "Practical governance & privacy engineering without shelfware binders",
      timeline: "Readiness Program: 4–12 Weeks",
      frameworks: "ISO/IEC 27001:2022 · SOC 2 Type II · DPDP Act 2023 · IT Act 2000/2008",
      deliverables: [
        "Control gap assessment mapped to evidence engineers already generate",
        "Risk register, asset inventory, access-review & vendor-risk frameworks",
        "DPDP Act consent, data-minimization, breach-notice & retention architecture",
        "Pre-audit walkthroughs & board-ready compliance status reporting"
      ]
    },
    ir: {
      title: "Incident Response, DFIR & Authorized Dark Web CTI",
      subtitle: "Rapid containment, credential-leak monitoring & forensic readiness",
      timeline: "24×7 Advisory Scoping · Quarterly Tabletops",
      frameworks: "NIST SP 800-61 Rev. 3 · CERT-In Directions · FIRST TLP",
      deliverables: [
        "Containment, eradication, key-rotation & forensic evidence playbooks",
        "Authorized brand, executive & credential-exposure CTI monitoring",
        "Quarterly breach tabletop simulations for leadership & engineering squads",
        "Post-incident root-cause narrative with durable Sigma detection rules"
      ]
    }
  };

  $$("[data-service]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const s = SERVICES[btn.dataset.service];
      if (!s) return;
      openModalHtml(`
        <div class="modal-head">
          <div>
            <span class="sec-kicker" style="margin-bottom:4px">Practice Specification</span>
            <h3 id="serviceModalTitle">${escapeHtml(s.title)}</h3>
            <p style="margin:6px 0 0;color:var(--muted);font-size:14px">${escapeHtml(s.subtitle)}</p>
          </div>
          <button type="button" class="icon-btn" id="closeModalBtn" aria-label="Close modal">×</button>
        </div>
        <div class="stat-box" style="margin:16px 0">
          <small>Timeline &amp; Alignment</small>
          <strong>${escapeHtml(s.timeline)}</strong>
          <div style="font-size:12px;color:var(--cyan);margin-top:4px;font-family:var(--font-mono)">${escapeHtml(s.frameworks)}</div>
        </div>
        <h4 style="margin:14px 0 8px;font-size:14px">Core Deliverables</h4>
        <ul>${s.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ul>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:22px">
          <a href="#contact" class="btn btn-primary btn-sm" id="modalScopeBtn">Request Scoping Brief →</a>
          <button type="button" class="btn btn-sm" id="modalAskAiBtn">Ask AI Advisor</button>
        </div>
      `);
      $("#modalScopeBtn")?.addEventListener("click", () => {
        closeModal();
        const sel = $("#reqService");
        if (sel) sel.value = s.title;
      });
      $("#modalAskAiBtn")?.addEventListener("click", () => {
        closeModal();
        askAdvisor(`Give me an executive scoping checklist and top 5 risks for: ${s.title} (${s.frameworks}).`);
      });
    })
  );

  /* -------- Platform Specs Modal -------- */
  const PLATFORMS = {
    superagent: {
      title: "SE Super Agent — Autonomous RoE Security Copilot",
      kicker: "Platform Architecture · 139 Modules",
      summary: "Self-hosted security operations copilot combining automated reconnaissance guardrails, mandatory Rules of Engagement (RoE) verification, human-in-the-loop approval gates, and immutable SHA-256 evidence chains.",
      bullets: [
        "Hard RoE boundary gate validates every target host before active module execution",
        "Human approval checkpoint required prior to high-impact validation steps",
        "Machine-readable exports: SARIF 2.1.0, Markdown executive brief & JSON",
        "Designed for self-hosted enterprise environments with zero forced cloud telemetry"
      ]
    },
    vajra: {
      title: "Operation Vajra — Red-Team & Authorized CTI Suite",
      kicker: "Platform Architecture · 48 Python Tools",
      summary: "Zero-dependency Python offensive/defensive and authorized Dark Web OSINT framework built for fast field assessments, passive HTTP/TLS posture inspection, and packaged audit evidence.",
      bullets: [
        "5 guided mission playbooks spanning recon, TLS/header verification & CTI snapshots",
        "Zero external runtime bloat for predictable air-gapped or staging execution",
        "Produces timestamped ZIP evidence archives for compliance & legal review",
        "Strictly scoped for authorized defensive engagements and asset owners"
      ]
    }
  };
  $$("[data-platform]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const p = PLATFORMS[btn.dataset.platform];
      if (!p) return;
      openModalHtml(`
        <div class="modal-head">
          <div>
            <span class="sec-kicker" style="margin-bottom:4px">${escapeHtml(p.kicker)}</span>
            <h3 id="serviceModalTitle">${escapeHtml(p.title)}</h3>
          </div>
          <button type="button" class="icon-btn" id="closeModalBtn" aria-label="Close modal">×</button>
        </div>
        <p style="margin:14px 0;color:var(--text-soft);font-size:14.5px">${escapeHtml(p.summary)}</p>
        <h4 style="margin:14px 0 8px;font-size:14px">Key Architectural Controls</h4>
        <ul>${p.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:22px">
          <a href="#contact" class="btn btn-primary btn-sm" id="platScopeBtn">Request Platform Demo →</a>
          <a href="https://github.com/Ratan-patel/swastik-equator" target="_blank" rel="noopener" class="btn btn-sm">View GitHub ↗</a>
        </div>
      `);
      $("#platScopeBtn")?.addEventListener("click", closeModal);
    })
  );

  /* -------- Research Briefings Modal -------- */
  const ARTICLES = {
    mcp: {
      kicker: "Research Briefing · AI Security",
      title: "Hardening MCP Tool Servers Against OWASP ASI02 & ASI05",
      body: `
        <p>Enterprise AI agents increasingly execute real workflows via Model Context Protocol (MCP) servers. Without strict architectural boundaries, indirect prompt injection inside retrieved emails, tickets, or documents can hijack tool calls and leak sensitive credentials.</p>
        <h4>1. Least-Privilege Tool Scoping (ASI02)</h4>
        <p>Never grant an LLM agent wildcard filesystem, shell, or database credentials. Split read-only retrieval tools from mutating actions and require explicit user confirmation gates for destructive or external-egress operations.</p>
        <h4>2. Egress Allowlisting &amp; SSRF Protection</h4>
        <pre>allowlist = ["api.approved-vendor.example"]
deny_cidrs = ["127.0.0.0/8", "10.0.0.0/8", "169.254.169.254/32"]</pre>
        <h4>3. Outbound Secret Redaction (ASI03)</h4>
        <p>Inspect prompts and tool responses with deterministic regex + entropy filters before leaving trust boundaries to mask AWS keys, GitHub PATs, PEM private keys, and Bearer JWTs.</p>`
    },
    dpdp: {
      kicker: "Research Briefing · Governance & IR",
      title: "DPDP Act 2023 & CERT-In 6-Hour Incident Readiness Blueprint",
      body: `
        <p>Engineering leaders operating in India face dual imperatives: protecting personal data under the DPDP Act 2023 and meeting CERT-In's 6-hour mandatory reporting window for covered cyber incidents.</p>
        <h4>1. Telemetry &amp; 180-Day Log Retention</h4>
        <p>Centralize cloud control-plane, identity/SSO, DNS, and firewall logs in immutable storage inside the required retention window with NTP-synchronized timestamps across every production node.</p>
        <h4>2. Pre-Built Escalation Playbooks</h4>
        <p>Maintain a single-page contact matrix linking Engineering On-Call, Security Lead, Legal Counsel, and DPO so triage decisions happen within the first 60 minutes — not during a crisis.</p>
        <h4>3. Privacy by Architecture</h4>
        <p>Map personal data flows, enforce encryption at rest/in transit, automate consent withdrawal pipelines, and run quarterly tabletop drills verifying recovery RTO/RPO targets.</p>`
    },
    zerotrust: {
      kicker: "Research Briefing · Cloud Zero-Trust",
      title: "Multi-Cloud IAM & Kubernetes Lateral-Movement Defense",
      body: `
        <p>Over-permissioned service accounts and flat Kubernetes clusters routinely turn minor SSRF or supply-chain flaws into full cloud-account compromise.</p>
        <h4>1. Eliminate Long-Lived Keys</h4>
        <p>Replace static IAM access keys with OIDC workload identity federation, short-lived STS tokens, and phishing-resistant hardware MFA for human admin access.</p>
        <h4>2. Default-Deny Namespace Policies</h4>
        <pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny-egress }
spec:
  podSelector: {}
  policyTypes: ["Egress"]</pre>
        <h4>3. Artifact Provenance &amp; Supply Chain</h4>
        <p>Generate SBOMs in CI, scan container images before registry promotion, enforce signed commits, and block untrusted base images at admission control.</p>`
    }
  };
  $$("[data-article]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const a = ARTICLES[btn.dataset.article];
      if (!a) return;
      openModalHtml(`
        <div class="modal-head">
          <div>
            <span class="sec-kicker" style="margin-bottom:4px">${escapeHtml(a.kicker)}</span>
            <h3 id="serviceModalTitle">${escapeHtml(a.title)}</h3>
          </div>
          <button type="button" class="icon-btn" id="closeModalBtn" aria-label="Close modal">×</button>
        </div>
        <div class="modal-article" style="margin-top:16px">${a.body}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px">
          <a href="#contact" class="btn btn-primary btn-sm" id="artScopeBtn">Discuss With Advisory Desk →</a>
        </div>
      `);
      $("#artScopeBtn")?.addEventListener("click", closeModal);
    })
  );

  /* -------- Industry Verticals Tabs -------- */
  const INDUSTRIES = {
    bfsi: {
      title: "BFSI, FinTech & Digital Payments",
      desc: "API-heavy banking, lending, UPI, and wallet ecosystems demand zero tolerance for auth bypass, race conditions, webhook replay, and leaked secrets.",
      ttps: ["T1190 · Public App Exploit", "T1078 · Valid Accounts", "API1 · BOLA / IDOR"],
      risks: [
        "BOLA / IDOR, payment-flow tampering & concurrent double-spend races",
        "Third-party fintech SDK & vendor supply-chain credential exposure",
        "Compressed reporting timelines across CERT-In, RBI & DPDP Act 2023"
      ],
      focus: "API VAPT · Cloud Zero-Trust · Managed SOC/MDR",
      standard: "OWASP API Top 10 · PCI-DSS 4.0 · ISO 27001 · DPDP"
    },
    saas: {
      title: "SaaS & AI-Native Platforms",
      desc: "Ship product velocity without leaking tenant data or exposing LLM agents and MCP servers to indirect prompt injection and privilege escalation.",
      ttps: ["ASI01 · Goal Hijack", "ASI02 · Tool Misuse", "T1552 · Unsecured Creds"],
      risks: [
        "Cross-tenant isolation flaws & JWT / OAuth2 misconfigurations",
        "Agentic tool abuse, secret exfiltration & RAG memory poisoning",
        "Multi-region cloud IAM sprawl & unverified CI/CD release artifacts"
      ],
      focus: "AI & Agentic Audit · DevSecOps · SOC 2 Readiness",
      standard: "OWASP ASI01–ASI10 · SOC 2 Type II · SLSA"
    },
    health: {
      title: "Healthcare & Life Sciences",
      desc: "Safeguard sensitive patient records, telemedicine APIs, and clinical networks against ransomware disruption and unauthorized disclosure.",
      ttps: ["T1486 · Ransomware", "T1021 · Remote Services", "T1530 · Cloud Storage"],
      risks: [
        "Ransomware lateral movement across legacy endpoints and cloud workloads",
        "Sensitive health data exposed via misconfigured object storage or APIs",
        "Unrehearsed recovery procedures impacting critical care continuity"
      ],
      focus: "IR Readiness · VAPT · Network Segmentation",
      standard: "NIST CSF 2.0 · ISO 27001 · DPDP Act 2023"
    },
    ecom: {
      title: "E-Commerce & Digital Retail",
      desc: "Protect checkout flows, mobile apps, customer accounts, and peak-season storefronts from automated fraud, skimming, and credential stuffing.",
      ttps: ["T1110 · Credential Stuffing", "T1189 · Script Injection", "API6 · Business Flow"],
      risks: [
        "Account takeover, coupon/pricing abuse & checkout logic tampering",
        "Exposed admin consoles, CDN/CORS misconfigs & third-party script tampering",
        "Leaked customer credentials surfacing across breach dumps and CTI feeds"
      ],
      focus: "Web/Mobile VAPT · Dark Web CTI · CSP Hardening",
      standard: "OWASP Top 10:2025 · PCI-DSS 4.0 · WSTG v4.2"
    },
    infra: {
      title: "Critical Cloud & Infrastructure",
      desc: "Harden remote access perimeters, identity planes, and immutable backup recovery workflows across hybrid and multi-cloud estates.",
      ttps: ["T1133 · External Remote", "T1098 · Account Manip", "T1490 · Inhibit Recovery"],
      risks: [
        "Internet-exposed VPN gateways, admin panels & stale service tokens",
        "Flat internal networks enabling fast post-compromise pivoting",
        "Delayed detection telemetry & untested incident containment runbooks"
      ],
      focus: "Red Team Emulation · SIEM/SOAR · Tabletop Drills",
      standard: "MITRE ATT&CK v16 · NIST SP 800-61 Rev. 3"
    },
    gov: {
      title: "Enterprise, Education & Public Sector",
      desc: "Establish defensible cyber governance, trained SecOps personnel, and verifiable audit trails across large multi-department IT footprints.",
      ttps: ["T1566 · Phishing", "T1210 · Lateral Services", "T1059 · Script Execution"],
      risks: [
        "Shadow IT asset sprawl & inconsistent patch verification hygiene",
        "Phishing susceptibility & missing phishing-resistant MFA",
        "Skills gaps across incident response, DevSecOps & secure coding teams"
      ],
      focus: "GRC Readiness · Corporate Academy · VAPT Programs",
      standard: "CERT-In 2022 · IT Act 2000/2008 · NIST CSF 2.0"
    }
  };

  function renderIndustry(key) {
    const data = INDUSTRIES[key];
    const panel = $("#industryPanel");
    if (!data || !panel) return;
    panel.innerHTML = `
      <div>
        <span class="sec-kicker" style="margin-bottom:6px">Sector Playbook</span>
        <h3 style="margin:0 0 10px;font-size:24px">${escapeHtml(data.title)}</h3>
        <p style="margin:0 0 14px;color:var(--muted);font-size:15px">${escapeHtml(data.desc)}</p>
        <div class="card-tags" style="margin-bottom:10px">${data.ttps.map((t) => `<span class="tag cyan">${escapeHtml(t)}</span>`).join("")}</div>
        <ul class="industry-list">${data.risks.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
      </div>
      <div>
        <div class="stat-box"><small>Recommended Services</small><strong>${escapeHtml(data.focus)}</strong></div>
        <div class="stat-box"><small>Primary Standards</small><strong>${escapeHtml(data.standard)}</strong></div>
        <a href="#contact" class="btn btn-primary btn-sm" style="margin-top:6px">Schedule Sector Briefing →</a>
      </div>
    `;
  }
  renderIndustry("bfsi");
  initTablist($("#industries .tabs"), (tab) => renderIndustry(tab.dataset.ind));

  /* -------- Engagement Methodology Stepper -------- */
  const STEPS = [
    { title: "01 · Scope & Written RoE", desc: "Define approved assets, forbidden hosts, testing windows, emergency contacts, and signed Rules of Engagement before a single packet moves.", out: "Signed RoE + Asset Matrix" },
    { title: "02 · Discover & Threat Model", desc: "Map attack surfaces, identities, APIs, cloud trusts, LLM/MCP data flows, and high-impact business logic paths.", out: "Threat Model + Attack Surface Map" },
    { title: "03 · Assess & Adversary Simulation", desc: "Combine baseline validation with deep manual exploitation, red-team chains, and OWASP ASI01–ASI10 AI security evaluations.", out: "Verified Findings + SARIF / PoCs" },
    { title: "04 · Remediate & Verify", desc: "Deliver executive risk narratives, developer-ready fixes, and a complimentary retest confirming critical and high closure.", out: "Executive Report + Retest Attestation" },
    { title: "05 · Continuous Resilience", desc: "Operationalize Sigma detections, CI/CD security gates, tabletop drills, and periodic credential-exposure CTI reviews.", out: "SOC Runbooks + Maturity Roadmap" }
  ];
  function renderStep(i) {
    const s = STEPS[i];
    const box = $("#stepDetail");
    if (!s || !box) return;
    box.innerHTML = `
      <div style="max-width:680px">
        <span class="sec-kicker" style="margin-bottom:4px">Gate Artifact: ${escapeHtml(s.out)}</span>
        <h3 style="margin:0 0 6px;font-size:20px">${escapeHtml(s.title)}</h3>
        <p style="margin:0;color:var(--text-soft);font-size:14.5px">${escapeHtml(s.desc)}</p>
      </div>
      <a href="#contact" class="btn btn-emerald btn-sm">Start Phase 01 →</a>
    `;
  }
  renderStep(0);
  $$("[data-step]").forEach((btn) =>
    btn.addEventListener("click", () => {
      $$("[data-step]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      renderStep(Number(btn.dataset.step));
    })
  );

  /* -------- Interactive Security Tools Tabs -------- */
  initTablist($("#tools .tool-tabs"), () => { /* panels toggled by initTablist */ });

  /* -------- Tool 1: NIST CSF 2.0 Security Posture Self-Assessment -------- */
  const DOMAINS = [
    { id: "iam", name: "Identity, MFA & Least Privilege", nist: "PR.AA", tip: "Enforce phishing-resistant MFA, SSO, short-lived tokens & quarterly access reviews." },
    { id: "cloud", name: "Cloud & Zero-Trust Segmentation", nist: "PR.IR", tip: "Lock IAM roles, isolate Kubernetes namespaces, verify public storage & CSP headers." },
    { id: "vapt", name: "Web, API & Mobile VAPT Cadence", nist: "ID.RA", tip: "Run manual-first VAPT before major releases and at least annually with verified retests." },
    { id: "ai", name: "AI / LLM & Agentic Guardrails (ASI01–ASI10)", nist: "GV.RM", tip: "Isolate untrusted RAG data, redact secrets outbound & gate risky tools behind approvals." },
    { id: "soc", name: "Centralized Logging, SIEM & Alerting", nist: "DE.CM", tip: "Aggregate cloud/auth/endpoint logs with high-signal MITRE ATT&CK detections." },
    { id: "ir", name: "Incident Response & CERT-In 6h Readiness", nist: "RS.MA", tip: "Maintain tested IR playbooks, immutable backups & rehearsed tabletop exercises." },
    { id: "supply", name: "DevSecOps, Secrets & SBOM Hygiene", nist: "GV.SC", tip: "Block secret commits, scan dependencies/containers & sign release artifacts." },
    { id: "grc", name: "Governance, ISO 27001 / SOC 2 / DPDP", nist: "GV.OV", tip: "Track data inventory, retention, consent notices & vendor security questionnaires." }
  ];
  const state = Object.fromEntries(DOMAINS.map((d) => [d.id, 1]));
  const domainsEl = $("#assessDomains");

  function syncDomainPills(domId) {
    if (!domainsEl) return;
    $$(`[data-dom="${domId}"]`, domainsEl).forEach((pill) => {
      const selected = Number(pill.dataset.val) === state[domId];
      pill.classList.toggle("sel", selected);
      pill.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }

  function renderDomains() {
    if (!domainsEl) return;
    domainsEl.innerHTML = DOMAINS.map((d) => `
      <div class="domain-row">
        <div class="domain-meta">
          <strong>${escapeHtml(d.name)}</strong>
          <small>NIST CSF 2.0: <code>${escapeHtml(d.nist)}</code></small>
        </div>
        <div class="score-pills" role="group" aria-label="${escapeHtml(d.name)}">
          ${[[0, "Ad-hoc"], [1, "Partial"], [2, "Defined"], [3, "Optimized"]]
            .map(([val, lbl]) => {
              const selected = state[d.id] === val;
              return `<button type="button" class="score-pill ${selected ? "sel" : ""}" aria-pressed="${selected ? "true" : "false"}" data-dom="${d.id}" data-val="${val}">${lbl}</button>`;
            })
            .join("")}
        </div>
      </div>
    `).join("");
    $$("[data-dom]", domainsEl).forEach((b) =>
      b.addEventListener("click", () => {
        const domId = b.dataset.dom;
        state[domId] = Number(b.dataset.val);
        syncDomainPills(domId);
        updateScore();
      })
    );
  }

  function buildAssessmentSummary() {
    const total = Object.values(state).reduce((a, b) => a + b, 0);
    const pct = Math.round((total / (DOMAINS.length * 3)) * 100);
    let tier = "Critical Exposure";
    let color = "var(--red)";
    if (pct >= 80) { tier = "Resilient / Audit-Ready"; color = "var(--emerald)"; }
    else if (pct >= 58) { tier = "Developing Maturity"; color = "var(--cyan)"; }
    else if (pct >= 35) { tier = "Elevated Risk"; color = "var(--amber)"; }
    const gaps = DOMAINS.filter((d) => state[d.id] <= 1).sort((a, b) => state[a.id] - state[b.id]);
    const roadmap = gaps.length
      ? gaps.slice(0, 4).map((g, i) => `Day ${i < 2 ? "1–30" : i === 2 ? "31–60" : "61–90"}: ${g.name} — ${g.tip}`)
      : ["Maintain quarterly red-team simulations, continuous SIEM tuning & agentic AI regression tests."];
    return { pct, tier, color, gaps, roadmap };
  }

  function updateScore() {
    const res = buildAssessmentSummary();
    const scoreEl = $("#scoreValue");
    const tierEl = $("#scoreTier");
    const gauge = $("#gaugeCircle");
    const roadEl = $("#scoreRoadmap");
    if (scoreEl) { scoreEl.textContent = String(res.pct); scoreEl.style.color = res.color; }
    if (tierEl) { tierEl.textContent = res.tier; tierEl.style.color = res.color; }
    if (gauge) {
      const circ = 2 * Math.PI * 50;
      gauge.style.strokeDashoffset = String(circ * (1 - res.pct / 100));
      gauge.style.stroke = res.color;
    }
    if (roadEl) roadEl.innerHTML = res.roadmap.map((r) => `<li>${escapeHtml(r)}</li>`).join("");
  }
  renderDomains();
  updateScore();

  $("#btnExportMd")?.addEventListener("click", () => {
    const res = buildAssessmentSummary();
    const lines = [
      "# Swastik Equator — Security Posture Self-Assessment",
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Maturity Score: ${res.pct}/100 (${res.tier})`,
      "",
      "## Domain Ratings (0=Ad-hoc, 1=Partial, 2=Defined, 3=Optimized)",
      ...DOMAINS.map((d) => `- **${d.name}** (${d.nist}): ${state[d.id]}/3`),
      "",
      "## Priority 30/60/90-Day Roadmap",
      ...res.roadmap.map((r) => `- ${r}`),
      "",
      "---",
      "Generated 100% client-side at https://swastik-equator.vercel.app (zero data transmitted)."
    ];
    downloadFile("swastik-equator-posture-report.md", lines.join("\n"), "text/markdown;charset=utf-8");
  });

  $("#btnExportJson")?.addEventListener("click", () => {
    const res = buildAssessmentSummary();
    const payload = {
      organization: "Swastik Equator",
      generatedAt: new Date().toISOString(),
      scorePercent: res.pct,
      maturityTier: res.tier,
      domains: DOMAINS.map((d) => ({ id: d.id, name: d.name, nist: d.nist, score: state[d.id], max: 3 })),
      roadmap: res.roadmap
    };
    downloadFile("swastik-equator-posture-report.json", JSON.stringify(payload, null, 2), "application/json");
  });

  $("#btnPrintReport")?.addEventListener("click", () => window.print());

  $("#btnSendAssessToAi")?.addEventListener("click", () => {
    const res = buildAssessmentSummary();
    const scores = DOMAINS.map((d) => `${d.name}: ${state[d.id]}/3`).join("; ");
    askAdvisor(`Our Security Posture Self-Assessment scored ${res.pct}/100 (${res.tier}). Ratings: ${scores}. Build a prioritized executive 30/60/90-day remediation plan.`);
  });

  /* -------- Tool 2: HTTP Security Headers & CSP Auditor -------- */
  const HEADER_PRESETS = {
    hardened: `HTTP/2 200
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; upgrade-insecure-requests
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin`,
    partial: `HTTP/1.1 200 OK
Server: nginx/1.18.0
Strict-Transport-Security: max-age=86400
X-Frame-Options: SAMEORIGIN
X-Content-Type-Options: nosniff`,
    weak: `HTTP/1.1 200 OK
Server: Apache/2.4.49 (Ubuntu)
X-Powered-By: PHP/7.4.3
Content-Security-Policy: default-src * 'unsafe-inline' 'unsafe-eval'; frame-ancestors *`
  };

  const HARDENED_NGINX = `add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests;" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
add_header Cross-Origin-Resource-Policy "same-origin" always;
server_tokens off;`;

  /* Parse a single CSP header into directive -> tokens[] (first occurrence wins per CSP spec) */
  function parseCspPolicy(str) {
    const directives = Object.create(null);
    String(str || "").split(";").forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const tokens = trimmed.split(/\s+/);
      const name = tokens.shift().toLowerCase();
      if (!directives[name]) directives[name] = tokens;
    });
    return directives;
  }

  function effectiveCspTokens(policy, name) {
    if (name === "script-src-elem") return policy["script-src-elem"] || policy["script-src"] || policy["default-src"] || null;
    if (name === "script-src") return policy["script-src"] || policy["default-src"] || null;
    return policy[name] || null;
  }

  function cspTokensAllowUnsafeInline(tokens) {
    if (!tokens) return true;
    const lower = tokens.map((t) => t.toLowerCase());
    if (lower.some((t) => /^'(?:nonce-|sha(?:256|384|512)-)/.test(t) || t === "'strict-dynamic'")) return false;
    return lower.includes("'unsafe-inline'");
  }

  function cspTokensAllowUnsafeEval(tokens) {
    if (!tokens) return true;
    return tokens.some((t) => t.toLowerCase() === "'unsafe-eval'");
  }

  function cspTokensHaveWildcard(tokens) {
    if (!tokens) return false;
    return tokens.some((t) => {
      const l = t.toLowerCase();
      return l === "*" || l === "http:" || l === "https:" || l === "data:";
    });
  }

  function evaluateCspPolicies(cspValues) {
    if (!cspValues.length) {
      return {
        st: "fail", pts: 0, msg: "Missing CSP. High XSS and injection exposure.",
        blocksFraming: false, wildcardFrameAncestors: false
      };
    }
    const policies = cspValues.map(parseCspPolicy).filter((p) => Object.keys(p).length > 0);
    if (!policies.length) {
      return {
        st: "fail", pts: 0, msg: "Empty Content-Security-Policy header.",
        blocksFraming: false, wildcardFrameAncestors: false
      };
    }

    // CSP Level 3: multiple headers intersect — a source/keyword is allowed ONLY if EVERY header permits it
    const governsScripts = policies.some((p) => effectiveCspTokens(p, "script-src") !== null || effectiveCspTokens(p, "script-src-elem") !== null);
    const evalAllowed = governsScripts && policies.every((p) => {
      const s = effectiveCspTokens(p, "script-src");
      const se = effectiveCspTokens(p, "script-src-elem");
      return cspTokensAllowUnsafeEval(s) || (se !== null && cspTokensAllowUnsafeEval(se));
    });
    const inlineAllowed = governsScripts && policies.every((p) => {
      const s = effectiveCspTokens(p, "script-src");
      const se = effectiveCspTokens(p, "script-src-elem");
      return cspTokensAllowUnsafeInline(s) || (se !== null && cspTokensAllowUnsafeInline(se));
    });
    const scriptWildcard = governsScripts && policies.every((p) => {
      const s = effectiveCspTokens(p, "script-src");
      return s === null || cspTokensHaveWildcard(s);
    });
    const fallbackUsedUnsafe = policies.some((p) => !p["script-src"] && p["default-src"] && cspTokensAllowUnsafeInline(p["default-src"]));

    // frame-ancestors intersection: blocked if at least one policy specifies non-wildcard frame-ancestors
    let blocksFraming = false;
    let sawFrameAncestors = false;
    let sawWildcardFa = false;
    for (const p of policies) {
      const fa = effectiveCspTokens(p, "frame-ancestors");
      if (fa) {
        sawFrameAncestors = true;
        if (fa.some((t) => t === "*" || t.toLowerCase() === "http:" || t.toLowerCase() === "https:")) {
          sawWildcardFa = true;
        } else {
          blocksFraming = true;
        }
      }
    }
    const wildcardFrameAncestors = sawFrameAncestors && sawWildcardFa && !blocksFraming;

    const multiNote = policies.length > 1 ? ` (CSP L3 intersection across ${policies.length} headers)` : "";
    if (!governsScripts) {
      return {
        st: "warn", pts: 8, msg: `CSP lacks script-src/default-src directive${multiNote}.`,
        blocksFraming, wildcardFrameAncestors
      };
    }
    if (evalAllowed || scriptWildcard) {
      return {
        st: "warn", pts: 8,
        msg: `Permissive effective CSP ('unsafe-eval' or wildcard script/default-src)${multiNote}.`,
        blocksFraming, wildcardFrameAncestors
      };
    }
    if (inlineAllowed) {
      const fb = fallbackUsedUnsafe ? " via default-src fallback" : "";
      return {
        st: "warn", pts: 14,
        msg: `Effective CSP permits 'unsafe-inline'${fb}; prefer nonces, hashes, or 'self'${multiNote}.`,
        blocksFraming, wildcardFrameAncestors
      };
    }
    if (wildcardFrameAncestors) {
      return {
        st: "warn", pts: 18,
        msg: `Script CSP is strict, but frame-ancestors * allows framing by any origin${multiNote}.`,
        blocksFraming: false, wildcardFrameAncestors: true
      };
    }
    return {
      st: "pass", pts: 25,
      msg: `Strict CSP restricting script execution${multiNote}.`,
      blocksFraming, wildcardFrameAncestors: false
    };
  }

  function validatePermissionsPolicy(rawVal) {
    const val = String(rawVal || "").trim();
    if (!val) return { st: "fail", pts: 0, msg: "Restrict camera, microphone, geolocation & payment APIs." };
    // Split directives on commas outside quotes
    const parts = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < val.length; i += 1) {
      const ch = val[i];
      if (ch === '"' && val[i - 1] !== "\\") inQuotes = !inQuotes;
      if (ch === "," && !inQuotes) {
        parts.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    parts.push(cur.trim());
    if (parts.some((p) => !p)) {
      return { st: "warn", pts: 3, msg: "Malformed Permissions-Policy syntax (empty directive entry)." };
    }
    const dirRx = /^[a-z][a-z0-9-]*\s*=\s*\((?:\s*(?:self|\*|"[a-zA-Z0-9.:/*_-]+")(?:\s+(?:self|\*|"[a-zA-Z0-9.:/*_-]+"))*\s*)?\)$/i;
    const bad = parts.filter((p) => !dirRx.test(p));
    if (bad.length) {
      return { st: "warn", pts: 3, msg: `Invalid Permissions-Policy directive syntax: ${bad[0].slice(0, 48)}.` };
    }
    const wildcarded = parts.filter((p) => /\(\s*\*\s*\)/.test(p));
    if (wildcarded.length) {
      return { st: "warn", pts: 6, msg: `Permissions-Policy uses wildcard (*) for ${wildcarded[0].split("=")[0].trim()}.` };
    }
    return { st: "pass", pts: 10, msg: `Valid Permissions-Policy syntax (${parts.length} directive(s) bounded).` };
  }

  const HEADER_CHECKS = [
    {
      name: "Strict-Transport-Security",
      fn: (vals) => {
        const v = vals[vals.length - 1] || "";
        if (!v) return { st: "fail", pts: 0, msg: "Missing HSTS. Vulnerable to SSL stripping / downgrade." };
        const m = v.match(/max-age=(\d+)/i);
        const age = m ? Number(m[1]) : 0;
        if (age >= 31536000 && /includeSubDomains/i.test(v)) return { st: "pass", pts: 20, msg: "Strong HSTS (>= 1 year + includeSubDomains)." };
        return { st: "warn", pts: 10, msg: "Weak max-age or missing includeSubDomains." };
      }
    },
    {
      name: "Content-Security-Policy",
      fn: (vals) => evaluateCspPolicies(vals)
    },
    {
      name: "X-Content-Type-Options",
      fn: (vals) => vals.some((v) => /^nosniff$/i.test(v.trim()))
        ? { st: "pass", pts: 12, msg: "MIME-sniffing protection enabled (nosniff)." }
        : { st: "fail", pts: 0, msg: "Set X-Content-Type-Options: nosniff." }
    },
    {
      name: "X-Frame-Options",
      fn: (vals, allLists) => {
        const cspEval = evaluateCspPolicies(allLists["content-security-policy"] || []);
        const validXfo = vals.length > 0 && vals.every((v) => /^(deny|sameorigin)$/i.test(v.trim()));
        if (validXfo || cspEval.blocksFraming) {
          return { st: "pass", pts: 13, msg: "Clickjacking protection verified (anchored XFO or safe frame-ancestors)." };
        }
        if (cspEval.wildcardFrameAncestors) {
          return { st: "fail", pts: 0, msg: "Insecure frame-ancestors * allows clickjacking; set 'none' or 'self'." };
        }
        if (vals.length > 0) {
          return { st: "fail", pts: 0, msg: `Invalid X-Frame-Options value (${vals.join(", ").slice(0, 48)}); use DENY or SAMEORIGIN.` };
        }
        return { st: "fail", pts: 0, msg: "Missing clickjacking defense (DENY, SAMEORIGIN, or safe frame-ancestors)." };
      }
    },
    {
      name: "Referrer-Policy",
      fn: (vals) => {
        const safeSet = new Set(["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"]);
        const raw = vals[vals.length - 1] || "";
        const tokens = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
        const recognized = tokens.filter((t) =>
          safeSet.has(t) || ["no-referrer-when-downgrade", "origin", "origin-when-cross-origin", "unsafe-url"].includes(t)
        );
        const effective = recognized[recognized.length - 1] || "";
        if (safeSet.has(effective)) return { st: "pass", pts: 10, msg: `Referrer leakage restricted (${effective}).` };
        if (effective) return { st: "warn", pts: 4, msg: `Permissive Referrer-Policy (${effective}); prefer strict-origin-when-cross-origin.` };
        return { st: "fail", pts: 0, msg: "Recommended: strict-origin-when-cross-origin." };
      }
    },
    {
      name: "Permissions-Policy",
      fn: (vals) => validatePermissionsPolicy(vals.join(", "))
    },
    {
      name: "Cross-Origin-Opener-Policy",
      fn: (vals) => {
        const v = (vals[vals.length - 1] || "").trim().toLowerCase();
        if (v === "same-origin") return { st: "pass", pts: 10, msg: "Cross-origin window isolation active (same-origin)." };
        if (v === "same-origin-allow-popups") return { st: "warn", pts: 6, msg: "Partial COOP (same-origin-allow-popups); prefer same-origin where feasible." };
        return { st: "warn", pts: 0, msg: "Add Cross-Origin-Opener-Policy: same-origin to harden against XS-Leaks." };
      }
    }
  ];

  const headersInput = $("#headersInput");
  function runHeaderAudit() {
    if (!headersInput) return;
    const raw = headersInput.value || "";
    const map = Object.create(null);
    raw.split(/\r?\n/).forEach((line) => {
      const idx = line.indexOf(":");
      if (idx > 0 && !line.trim().startsWith("HTTP/")) {
        const key = line.slice(0, idx).trim().toLowerCase();
        const val = line.slice(idx + 1).trim();
        if (!map[key]) map[key] = [];
        map[key].push(val);
      }
    });

    let score = 0;
    let passed = 0;
    const rows = HEADER_CHECKS.map((chk) => {
      const res = chk.fn(map[chk.name.toLowerCase()] || [], map);
      score += res.pts;
      if (res.st === "pass") passed += 1;
      return { name: chk.name, ...res };
    });

    if (map["x-powered-by"]?.length) {
      score = Math.max(0, score - 5);
      rows.push({ name: "X-Powered-By (Leak)", st: "warn", msg: `Discloses backend stack (${map["x-powered-by"].join(", ")}). Remove header.` });
    }
    const serverVals = map["server"] || [];
    if (serverVals.some((s) => /\d+\.\d+/.test(s))) {
      score = Math.max(0, score - 5);
      rows.push({ name: "Server Version Leak", st: "warn", msg: `Version exposed (${serverVals.join(", ")}). Disable server_tokens.` });
    }

    let grade = "F", color = "var(--red)", bg = "var(--red-soft)", verdict = "Critical Header Gaps";
    if (score >= 95) { grade = "A+"; color = "var(--emerald)"; bg = "var(--emerald-soft)"; verdict = "Enterprise Hardened"; }
    else if (score >= 85) { grade = "A"; color = "var(--emerald)"; bg = "var(--emerald-soft)"; verdict = "Strong Edge Posture"; }
    else if (score >= 70) { grade = "B"; color = "var(--cyan)"; bg = "var(--cyan-soft)"; verdict = "Moderate Protection"; }
    else if (score >= 50) { grade = "C"; color = "var(--amber)"; bg = "var(--amber-soft)"; verdict = "Partial — Needs Hardening"; }
    else if (score >= 25) { grade = "D"; color = "var(--amber)"; bg = "var(--amber-soft)"; verdict = "High Exposure"; }

    const gEl = $("#headerGrade");
    if (gEl) { gEl.textContent = grade; gEl.style.color = color; gEl.style.borderColor = color; gEl.style.background = bg; }
    const vEl = $("#headerVerdict");
    if (vEl) vEl.textContent = verdict;
    const sEl = $("#headerScoreText");
    if (sEl) sEl.textContent = `${passed} / ${HEADER_CHECKS.length} controls passed · Score ${score}/100`;

    const resBox = $("#headerResults");
    if (resBox) {
      resBox.innerHTML = rows.map((r) => `
        <div class="audit-row">
          <div>
            <strong>${escapeHtml(r.name)}</strong>
            <span>${escapeHtml(r.msg)}</span>
          </div>
          <span class="status-chip st-${r.st}">${r.st.toUpperCase()}</span>
        </div>
      `).join("");
    }
  }
  if (headersInput) {
    headersInput.value = HEADER_PRESETS.hardened;
    runHeaderAudit();
  }
  $("#btnAuditHeaders")?.addEventListener("click", runHeaderAudit);
  $$("[data-preset]").forEach((btn) =>
    btn.addEventListener("click", () => {
      if (headersInput && HEADER_PRESETS[btn.dataset.preset]) {
        headersInput.value = HEADER_PRESETS[btn.dataset.preset];
        runHeaderAudit();
      }
    })
  );
  $("#btnCopyHardened")?.addEventListener("click", () => {
    copyWithFeedback($("#btnCopyHardened"), HARDENED_NGINX, "Copy Hardened Nginx Snippet", "Copied Nginx Config ✓");
  });

  /* -------- Live Built-In Corporate AI Security Advisor -------- */
  const VERCEL_ENDPOINTS = [
    "https://free-super-agent-ratan.vercel.app/api/chat",
    "https://ratan-patel.vercel.app/api/chat"
  ];
  const POLL_URL = "https://text.pollinations.ai/openai/v1/chat/completions";
  const AI_TIMEOUT_MS = 12000;
  const SECRET_RULES = [
    ["AWS_KEY", /\bAKIA[0-9A-Z]{16}\b/g],
    ["GH_TOKEN", /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,})\b/g],
    ["SK_KEY", /\bsk-(?:proj-|or-v1-)?[A-Za-z0-9_-]{20,}\b/g],
    ["GROQ_KEY", /\bgsk_[A-Za-z0-9]{20,}\b/g],
    ["HF_TOKEN", /\bhf_[A-Za-z0-9]{20,}\b/g],
    ["GOOGLE_KEY", /\bAIza[0-9A-Za-z_-]{32,}\b/g],
    ["PEM_KEY", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g],
    ["BEARER", /(Bearer\s+)[A-Za-z0-9._\-]{24,}/gi]
  ];
  function redact(text) {
    let out = String(text || "");
    let count = 0;
    for (const [label, rx] of SECRET_RULES) {
      rx.lastIndex = 0;
      out = out.replace(rx, () => { count += 1; return `[REDACTED:${label}]`; });
    }
    return { out, count };
  }

  /* Safe DOM markdown renderer with fenced code blocks (zero innerHTML XSS exposure) */
  function appendInlineSafe(parent, text) {
    const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    parts.forEach((part) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        const s = document.createElement("strong");
        s.textContent = part.slice(2, -2);
        parent.appendChild(s);
      } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        const c = document.createElement("code");
        c.textContent = part.slice(1, -1);
        parent.appendChild(c);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  function appendCodeBlockSafe(container, lines, lang) {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    if (lang && /^[a-z0-9_+-]{1,20}$/i.test(lang)) {
      code.className = `language-${lang.toLowerCase()}`;
      code.setAttribute("data-lang", lang.toLowerCase());
    }
    code.textContent = lines.join("\n");
    pre.appendChild(code);
    container.appendChild(pre);
  }

  function renderSafeMarkdown(container, rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    let currentList = null;
    let inFence = false;
    let fenceLang = "";
    let fenceLines = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!inFence) {
        const openMatch = trimmed.match(/^```([a-z0-9_+-]{0,20})\s*$/i);
        if (openMatch) {
          currentList = null;
          inFence = true;
          fenceLang = openMatch[1] || "";
          fenceLines = [];
          return;
        }
      } else {
        if (/^```\s*$/.test(trimmed)) {
          appendCodeBlockSafe(container, fenceLines, fenceLang);
          inFence = false;
          fenceLang = "";
          fenceLines = [];
          return;
        }
        fenceLines.push(line);
        return;
      }

      if (!trimmed) { currentList = null; return; }
      if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        if (!currentList) {
          currentList = document.createElement("ul");
          container.appendChild(currentList);
        }
        const li = document.createElement("li");
        appendInlineSafe(li, trimmed.replace(/^([-*•]|\d+\.)\s+/, ""));
        currentList.appendChild(li);
      } else {
        currentList = null;
        const p = document.createElement("p");
        appendInlineSafe(p, trimmed.replace(/^#+\s*/, ""));
        container.appendChild(p);
      }
    });

    if (inFence && fenceLines.length) {
      appendCodeBlockSafe(container, fenceLines, fenceLang);
    }
  }

  const aiMessages = $("#aiMessages");
  const aiInput = $("#aiInput");
  const aiForm = $("#aiForm");
  const aiSend = $("#aiSend");
  const aiStatus = $("#aiStatus");
  let history = [];

  function addMsg(role, text, meta = "", allowCopy = false) {
    if (!aiMessages) return;
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    if (role === "bot") renderSafeMarkdown(div, text);
    else div.textContent = text;
    if (meta || allowCopy) {
      const m = document.createElement("div");
      m.className = "msg-meta";
      const sp = document.createElement("span");
      sp.textContent = meta;
      m.appendChild(sp);
      if (allowCopy) {
        const cp = document.createElement("button");
        cp.type = "button";
        cp.className = "msg-copy";
        cp.textContent = "Copy";
        cp.addEventListener("click", () => copyWithFeedback(cp, text, "Copy"));
        m.appendChild(cp);
      }
      div.appendChild(m);
    }
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return div;
  }

  async function fetchWithTimeout(url, options, timeoutMs = AI_TIMEOUT_MS) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, controller ? { ...options, signal: controller.signal } : options);
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async function callCorporateAi(hist) {
    const recent = hist.slice(-10);
    let lastErr = null;
    for (const url of VERCEL_ENDPOINTS) {
      try {
        const res = await fetchWithTimeout(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "security",
            messages: recent.map((m) => ({ role: m.role, parts: [{ type: "text", text: m.content }] }))
          })
        }, AI_TIMEOUT_MS);
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.text) {
          return { text: String(data.text).trim(), provider: data.provider || "Swastik Auto AI" };
        }
      } catch (err) {
        lastErr = err?.name === "AbortError" ? new Error("Endpoint timed out after 12s") : err;
      }
    }
    try {
      const res = await fetchWithTimeout(POLL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openai",
          messages: [
            {
              role: "system",
              content: "You are the Swastik Equator Corporate AI Security Advisor. Provide concise, actionable, authorized defensive cybersecurity guidance aligned with OWASP, NIST CSF 2.0, DPDP Act 2023, and CERT-In 2022. Match user language (English or Hinglish)."
            },
            ...recent
          ],
          temperature: 0.2
        })
      }, AI_TIMEOUT_MS);
      const data = await res.json().catch(() => ({}));
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (!res.ok || !text) throw new Error(data?.error?.message || "All AI endpoints temporarily busy.");
      return { text, provider: "pollinations-free" };
    } catch (err) {
      if (err?.name === "AbortError") throw new Error("All AI endpoints timed out after 12s.");
      throw lastErr || err;
    }
  }

  async function askAdvisor(promptText) {
    const raw = String(promptText || "").trim();
    if (!raw || (aiSend && aiSend.disabled)) return;
    $("#ai-advisor")?.scrollIntoView({ behavior: "smooth", block: "center" });
    const { out, count } = redact(raw);
    addMsg("user", out, count ? `ASI03 redacted ${count} secret(s)` : "");
    history.push({ role: "user", content: out });
    if (aiInput) aiInput.value = "";
    if (aiSend) aiSend.disabled = true;
    if (aiStatus) aiStatus.textContent = "Analyzing...";
    const thinking = addMsg("bot", "Analyzing security posture and compiling recommendation...");
    try {
      const reply = await callCorporateAi(history);
      history.push({ role: "assistant", content: reply.text });
      thinking?.remove();
      addMsg("bot", reply.text, `Live · ${reply.provider}`, true);
      if (aiStatus) aiStatus.textContent = "Ready · Auto-Failover";
    } catch (err) {
      thinking?.remove();
      addMsg("bot", `Advisor temporarily unavailable: ${err.message}. Please retry shortly or use the Scoping Form below.`);
      if (aiStatus) aiStatus.textContent = "Retry ready";
    } finally {
      if (aiSend) aiSend.disabled = false;
    }
  }

  aiForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    askAdvisor(aiInput?.value || "");
  });
  $$("[data-prompt]").forEach((btn) => btn.addEventListener("click", () => askAdvisor(btn.dataset.prompt)));
  $("#btnClearAi")?.addEventListener("click", () => {
    history = [];
    if (aiMessages) {
      aiMessages.innerHTML = "";
      addMsg("bot", "Session cleared. Ask any authorized defensive cybersecurity question in English or Hinglish.", "Zero login required · ASI03 redaction active");
    }
  });
  $("#fabAi")?.addEventListener("click", () => {
    $("#ai-advisor")?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => aiInput?.focus(), 420);
  });

  /* -------- Engagement Tier Prefill -------- */
  $$("[data-plan]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const sel = $("#reqService");
      if (sel) sel.value = btn.dataset.plan;
      $("#contact")?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => $("#reqOrg")?.focus(), 450);
    })
  );

  /* -------- Contact / Assessment Brief Builder (ASI03 Redacted) -------- */
  const briefBox = $("#briefBox");
  const briefRedactionNote = $("#briefRedactionNote");
  const reqForm = $("#reqForm");
  let lastBrief = "";

  function makeBrief() {
    const rOrg = redact(($("#reqOrg")?.value || "").trim());
    const rEmail = redact(($("#reqEmail")?.value || "").trim());
    const rScope = redact(($("#reqScope")?.value || "").trim());
    const totalRedacted = rOrg.count + rEmail.count + rScope.count;
    const region = $("#reqRegion")?.value || "International (Remote · USD)";
    const sector = $("#reqSector")?.value || "General Enterprise";
    const service = $("#reqService")?.value || "General Advisory";
    const timeline = $("#reqTimeline")?.value || "Within 30 days";
    const wantNda = $("#reqNda")?.checked;
    const lines = [
      "SWASTIK EQUATOR — INTERNATIONAL SECURITY BRIEF",
      "----------------------------------------------",
      `Date (UTC):   ${new Date().toISOString().slice(0, 10)}`,
      `Organization: ${rOrg.out}`,
      `Work Email:   ${rEmail.out}`,
      `Region/Bill:  ${region}`,
      `Sector:       ${sector}`,
      `Capability:   ${service}`,
      `Timeline:     ${timeline}`,
      `NDA/RoE Pack: ${wantNda ? "Yes — please send Mutual NDA + RoE template first" : "To be confirmed on call"}`,
      `Scope Notes:  ${rScope.out || "To be finalized during scoping call"}`
    ];
    if (totalRedacted > 0) {
      lines.push(`ASI03 Guard:  ${totalRedacted} sensitive pattern(s) redacted client-side before brief export`);
    }
    lines.push("", "Authorization Mandate: Written Rules of Engagement (RoE) required strictly before active testing.");
    return { brief: lines.join("\n"), orgSafe: rOrg.out, redactedCount: totalRedacted };
  }

  reqForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const { brief, orgSafe, redactedCount } = makeBrief();
    lastBrief = brief;
    if (briefRedactionNote) {
      if (redactedCount > 0) {
        briefRedactionNote.hidden = false;
        briefRedactionNote.textContent = `ASI03 Guard: ${redactedCount} secret-like pattern(s) were automatically redacted from Organization, Email, or Scope before generating the brief.`;
      } else {
        briefRedactionNote.hidden = true;
        briefRedactionNote.textContent = "";
      }
    }
    if (briefBox) {
      briefBox.style.display = "block";
      briefBox.textContent = lastBrief;
    }
    const subject = encodeURIComponent(`Swastik Equator Assessment Brief — ${orgSafe}`);
    const body = encodeURIComponent(lastBrief);
    const mailBtn = $("#btnSendMail");
    const waBtn = $("#btnSendWa");
    if (mailBtn) mailBtn.href = `mailto:patelratan460@gmail.com?subject=${subject}&body=${body}`;
    if (waBtn) waBtn.href = `https://wa.me/918700914564?text=${body}`;
    const actions = $("#briefActions");
    if (actions) actions.style.display = "flex";
  });

  $("#btnCopyBrief")?.addEventListener("click", () => {
    if (!lastBrief) return;
    copyWithFeedback($("#btnCopyBrief"), lastBrief, "Copy Brief");
  });

  $("#btnDownloadBrief")?.addEventListener("click", () => {
    if (!lastBrief) return;
    downloadFile("swastik-equator-scoping-brief.txt", lastBrief, "text/plain;charset=utf-8");
  });

  /* -------- Scroll Reveal -------- */
  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("visible");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.06 }
    );
    $$(".reveal").forEach((el) => io.observe(el));
  } else {
    $$(".reveal").forEach((el) => el.classList.add("visible"));
  }

  /* -------- Readiness Lab v2.1 (PQC, MCP 2026-07-28, CycloneDX 1.6 CBOM & SRI/JWT) -------- */
  initTablist($("#readiness-lab .tabs"), () => { /* tabpanel toggling handled by initTablist */ });

  /* String-aware comment stripper preserving URLs (://) and quoted literals */
  function stripComments(raw, { stripHash = true } = {}) {
    const src = String(raw || "");
    let out = "";
    let i = 0;
    let quote = null;
    while (i < src.length) {
      const ch = src[i];
      const next = src[i + 1];
      if (quote) {
        out += ch;
        if (ch === "\\" && i + 1 < src.length) {
          out += next;
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        out += ch;
        i += 1;
        continue;
      }
      if (ch === "/" && next === "*") {
        i += 2;
        out += " ";
        while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
          if (src[i] === "\n") out += "\n";
          i += 1;
        }
        i += 2;
        continue;
      }
      if (ch === "/" && next === "/" && src[i - 1] !== ":") {
        while (i < src.length && src[i] !== "\n") i += 1;
        continue;
      }
      if (stripHash && ch === "#") {
        const prev = i === 0 ? "\n" : src[i - 1];
        if (prev === "\n" || prev === "\r" || prev === " " || prev === "\t" || prev === ";") {
          while (i < src.length && src[i] !== "\n") i += 1;
          continue;
        }
      }
      out += ch;
      i += 1;
    }
    return out;
  }

  function isNegatedAt(text, startIdx, endIdx) {
    const lineStart = Math.max(0, text.lastIndexOf("\n", startIdx - 1) + 1);
    let lineEnd = text.indexOf("\n", endIdx);
    if (lineEnd === -1) lineEnd = text.length;

    const beforeRaw = text.slice(Math.max(lineStart, startIdx - 48), startIdx);
    // Keep only text after last statement delimiter on the same line
    const delimIdx = Math.max(beforeRaw.lastIndexOf(";"), beforeRaw.lastIndexOf(","));
    const before = delimIdx >= 0 ? beforeRaw.slice(delimIdx + 1) : beforeRaw;

    // Immediate token prefix like !RC4, -TLSv1.1, ~DES
    if (/(?:^|[\s:({])[-!~]$/.test(before)) return true;

    // Immediate negation word right before the matched primitive
    if (/\b(?:no|not|without|disable[ds]?|deny|denied|exclude[ds]?|remove[ds]?|forbid(?:den)?|block(?:ed)?|reject(?:ed)?|avoid|never|prohibit(?:ed)?|ban(?:ned)?)\s+(?:the\s+|any\s+|use\s+of\s+|legacy\s+|header\s+)?$/i.test(before)) {
      return true;
    }

    // Trailing negation like "ml-kem: false", "ml-kem = off", "Mcp-Session-Id: none"
    const after = text.slice(endIdx, Math.min(lineEnd, endIdx + 24));
    if (/^\s*(?:[:=]\s*(?:false|0|off|no|none|disabled|null)\b|\b(?:disabled|off)\b|\(disabled\)|\bnot\s+enabled\b)/i.test(after)) {
      return true;
    }
    return false;
  }

  function scanTokenMatches(text, regex) {
    const rx = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : `${regex.flags}g`);
    const active = [];
    const negated = [];
    let m;
    while ((m = rx.exec(text)) !== null) {
      if (isNegatedAt(text, m.index, m.index + m[0].length)) negated.push(m[0]);
      else active.push(m[0]);
      if (m[0].length === 0) rx.lastIndex += 1;
    }
    return { active, negated };
  }

  const PQC_SAMPLE = "ssl_protocols TLSv1.1 TLSv1.3;\nssl_ciphers RC4-SHA:AES-256-GCM;\n# Try adding: X25519MLKEM768 ML-DSA-65";
  const MCP_SAMPLE = "Mcp-Session-Id: legacy-123\nAccept: */*\nauth: implicit\nMcp-Method: tools/call\nallow_all: true\n/* wildcard * inside comment */";
  const MCP_JSON_SAMPLE = JSON.stringify({
    auth: "oauth 2.1",
    pkce: true,
    iss: "https://auth.example.com",
    headers: { "Mcp-Method": "tools/call", "Mcp-Name": "search_docs", "Accept": "*/*" },
    scopes: ["docs:read"]
  }, null, 2);
  const CBOM_SAMPLE = "X25519MLKEM768, ML-KEM-512, ML-KEM-1024, ML-DSA-44, ML-DSA-65, ML-DSA-87, AES-256-GCM, AES-256-CBC, SHA-384, RSA-2048";

  function analyzePqc(rawInput) {
    const stripped = stripComments(rawInput, { stripHash: true }).trim();
    if (!stripped) {
      return "Please paste a TLS / SSH / crypto configuration snippet (comments-only or empty input cannot be scored). Click 'Load Sample' to try an example.";
    }
    const cryptoDomainRx = /\b(?:tls|ssl|cipher|rsa|ecdsa|ecdhe?|x25519|ed25519|p-?256|p-?384|p-?521|secp\d+r\d+|prime256v1|dhparam|dhe|md[45]|sha-?\d+|rc4|3des|des|ecb|cbc|gcm|aes|chacha20|ml-?kem|ml-?dsa|slh-?dsa|kyber|dilithium|ssh|kex|curve)\b/i;
    if (!cryptoDomainRx.test(stripped)) {
      return "Score: N/A\nNo cryptographic primitives, cipher suites, or TLS/SSH protocol directives were detected in the active (non-comment) text.";
    }

    const checks = [
      ["MD4", /\bmd4\b/gi, "CRITICAL", "Replace with SHA-256 / SHA-384"],
      ["MD5", /\bmd5\b/gi, "CRITICAL", "Replace with SHA-256 / SHA-384"],
      ["SHA-1", /\bsha-?1\b/gi, "CRITICAL", "Replace with SHA-256 / SHA-384"],
      ["RC4", /\brc4(?:[-_][a-z0-9]+)*/gi, "CRITICAL", "Replace with AES-256-GCM / ChaCha20-Poly1305"],
      ["3DES", /\b(?:3des|des[-_]ede3?(?:[-_][a-z0-9]+)*)\b/gi, "CRITICAL", "Replace with AES-256-GCM / ChaCha20-Poly1305"],
      ["DES", /\bdes(?:[-_](?:cbc|ecb|cfb|ofb))?\b/gi, "CRITICAL", "Replace broken DES with AES-256-GCM / ChaCha20-Poly1305"],
      ["ECB Mode", /\b(?:aes[-_]?(?:128|192|256)[-_]?ecb|ecb)\b/gi, "CRITICAL", "Replace deterministic ECB mode with AEAD (AES-256-GCM)"],
      ["SSLv2/SSLv3", /\bssl\s*v?[23]\b/gi, "CRITICAL", "Disable SSLv2/SSLv3 completely; enforce TLS 1.3"],
      ["Legacy TLS (<1.2)", /\btls\s*v?1(?:\.[01])?(?!\.\d|\d)\b/gi, "CRITICAL", "Enforce TLS 1.3 with hybrid PQC key exchange"],
      ["RSA-1024/2048", /\brsa[-_ ]?(?:1024|2048)\b/gi, "HIGH", "Plan migration to FIPS 204 ML-DSA-65/87"],
      ["RSA-3072/4096", /\brsa[-_ ]?(?:3072|4096)\b/gi, "HIGH", "Quantum-vulnerable to Shor's algorithm; plan ML-DSA-65/87 migration"],
      ["Standalone X25519", /\bx25519\b(?!\s*[-_+]\s*(?:ml-?kem|kyber))/gi, "HIGH", "Upgrade standalone X25519 to hybrid X25519MLKEM768"],
      ["Ed25519", /\bed25519\b/gi, "HIGH", "Quantum-vulnerable signature; plan FIPS 204 ML-DSA migration"],
      ["Classic NIST Curve (P-256/secp256r1)", /\b(?:p-?256|secp256r1|prime256v1|p-?384|secp384r1)\b/gi, "HIGH", "Pair classical ECC with hybrid X25519MLKEM768 / ML-DSA"],
      ["Classic ECC/DH", /\b(?:ecdsa|ecdhe?|dhparam|dhe[-_ ]rsa)\b/gi, "HIGH", "Enable hybrid X25519MLKEM768 key exchange"],
      ["AES-CBC Mode", /\baes[-_]?(?:128|192|256)[-_]?cbc\b/gi, "MEDIUM", "CBC lacks AEAD & risks padding-oracle flaws; prefer AES-256-GCM"]
    ];

    const hits = [];
    const suppressed = [];
    for (const [label, rx, sev, fix] of checks) {
      const res = scanTokenMatches(stripped, rx);
      if (res.active.length) hits.push([label, sev, fix, [...new Set(res.active)]]);
      if (res.negated.length) suppressed.push(`${label} (${[...new Set(res.negated)].join(", ")})`);
    }

    const kemRes = scanTokenMatches(stripped, /\b(?:x25519[-_+]?ml-?kem[-_]?768|ml-?kem[-_]?(?:512|768|1024)|ml-?kem|kyber[-_]?(?:512|768|1024)?)\b/gi);
    const sigRes = scanTokenMatches(stripped, /\b(?:ml-?dsa[-_]?(?:44|65|87)|ml-?dsa|slh-?dsa[-_a-z0-9]*|dilithium[-_]?[235]?)\b/gi);
    const tls13Res = scanTokenMatches(stripped, /\btls\s*v?1\.3\b/gi);

    const hasKem = kemRes.active.length > 0;
    const hasSig = sigRes.active.length > 0;
    const hasTls13 = tls13Res.active.length > 0;
    const negatedPqc = [...new Set([...kemRes.negated, ...sigRes.negated])];

    if (negatedPqc.length) {
      hits.push(["PQC Explicitly Disabled", "HIGH", "Re-enable hybrid PQC algorithms instead of disabling them", negatedPqc]);
    }
    if (hasKem && !hasTls13) {
      hits.push(["Hybrid KEM Without TLS 1.3", "HIGH", "Hybrid ML-KEM key exchange requires TLS 1.3 (RFC 8446); declare TLSv1.3 explicitly", kemRes.active]);
    }

    const penalty = hits.reduce((sum, h) => sum + (h[1] === "CRITICAL" ? 28 : h[1] === "HIGH" ? 14 : 8), 0);
    const bonus = (hasKem && hasTls13) || hasSig ? 10 : 0;
    const score = Math.max(0, Math.min(100, 100 - penalty + bonus));
    const lines = [
      "NIST FIPS 203 (ML-KEM) / FIPS 204 (ML-DSA) READINESS",
      `Score: ${score}/100 | Hybrid PQC Detected: ${hasKem || hasSig ? "YES" : "NO"} | TLS 1.3 Active: ${hasTls13 ? "YES" : "NO"}`,
      hits.length
        ? "\nFindings:\n" + hits.map((h) => ` - [${h[1]}] ${h[0]} (${h[3].slice(0, 3).join(", ")}) -> ${h[2]}`).join("\n")
        : "\nNo quantum-vulnerable or legacy primitives matched in active directives."
    ];
    if (suppressed.length) {
      lines.push(`\nIgnored negated/disabled legacy directives: ${suppressed.join("; ")}`);
    }
    return lines.join("\n");
  }

  function hasWildcardScopeToken(val) {
    const tokens = Array.isArray(val)
      ? val.map((x) => String(x).trim())
      : String(val || "").split(/[\s,]+/).map((x) => x.trim());
    return tokens.some((tok) => {
      if (!tok || /^[^/\s]+\/[^/\s]+$/.test(tok)) return false; // ignore HTTP media types like */* or text/*
      return tok === "*" || tok === "*.*" || /^(?:all|tools|shell|admin|\*):\*$/i.test(tok);
    });
  }

  function analyzeMcpJson(obj) {
    const issues = [];
    let hasSessionViolation = false;
    let hasOAuth21 = false;
    let hasPkce = false;
    let hasIss = false;
    let hasMethod = false;
    let hasName = false;
    let hasLegacyGrant = false;
    let hasWildcardOrShell = false;

    const sessionFalseVals = new Set(["", "none", "disabled", "off", "false", "null"]);
    const pkceOkVals = new Set(["true", "required", "enabled", "s256"]);

    function walk(node, parentKey = "") {
      if (node === null || node === undefined) return;
      if (Array.isArray(node)) {
        if (/^(?:scopes?|permissions?|allowed_?tools?|tools?)$/i.test(parentKey) && hasWildcardScopeToken(node)) {
          hasWildcardOrShell = true;
        }
        if (/^(?:grant_?types?|flows?)$/i.test(parentKey) && node.some((v) => /\b(?:implicit|password)\b/i.test(String(v)))) {
          hasLegacyGrant = true;
        }
        if (/^(?:required_?headers?|headers?)$/i.test(parentKey)) {
          node.forEach((v) => {
            const sv = String(v).trim().toLowerCase();
            if (sv === "mcp-method") hasMethod = true;
            if (sv === "mcp-name") hasName = true;
          });
        }
        node.forEach((item) => { if (item && typeof item === "object") walk(item, parentKey); });
        return;
      }
      if (typeof node !== "object") return;

      for (const [rawKey, val] of Object.entries(node)) {
        const k = rawKey.trim().toLowerCase();
        if (k === "accept") continue;

        if (k === "mcp-session-id" || k === "mcp_session_id") {
          if (val === true || (typeof val === "number" && val !== 0)) hasSessionViolation = true;
          else if (typeof val === "string" && !sessionFalseVals.has(val.trim().toLowerCase())) hasSessionViolation = true;
        }
        if (k === "oauth" || k === "oauth2" || k === "oauth_version" || k === "auth" || k === "auth_type" || k === "protocol") {
          if (typeof val === "string") {
            if (/oauth\s*2\.1|^2\.1$/i.test(val.trim())) hasOAuth21 = true;
            if (/\b(?:implicit|password)\b/i.test(val)) hasLegacyGrant = true;
          } else if (val && typeof val === "object" && /^2\.1$/i.test(String(val.version || "").trim())) {
            hasOAuth21 = true;
          }
        }
        if (k === "pkce") {
          if (val === true || (typeof val === "string" && pkceOkVals.has(val.trim().toLowerCase()))) hasPkce = true;
        }
        if (k === "code_challenge_method" && typeof val === "string" && val.trim().toUpperCase() === "S256") {
          hasPkce = true;
        }
        if (k === "iss" || k === "issuer" || k === "rfc9207" || k === "rfc_9207" || k === "validate_issuer" || k === "issuer_validation") {
          if (val === true) hasIss = true;
          else if (typeof val === "string" && !sessionFalseVals.has(val.trim().toLowerCase())) hasIss = true;
        }
        if (k === "mcp-method" || k === "mcp_method") {
          if (val === true || (typeof val === "string" && !sessionFalseVals.has(val.trim().toLowerCase()))) hasMethod = true;
        }
        if (k === "mcp-name" || k === "mcp_name") {
          if (val === true || (typeof val === "string" && !sessionFalseVals.has(val.trim().toLowerCase()))) hasName = true;
        }
        if (/^(?:grant_?types?|flow|auth_?flow)$/i.test(k)) {
          if (typeof val === "string" && /\b(?:implicit|password)\b/i.test(val)) hasLegacyGrant = true;
        }
        if (/^(?:allow_?all|shell|exec|unrestricted)$/i.test(k) && val === true) {
          hasWildcardOrShell = true;
        }
        if (/^(?:scopes?|permissions?|allowed_?tools?|tools?)$/i.test(k) && typeof val === "string" && hasWildcardScopeToken(val)) {
          hasWildcardOrShell = true;
        }
        if (val && typeof val === "object") walk(val, k);
      }
    }

    walk(obj);

    if (hasSessionViolation) issues.push("[HIGH] MCP-2026-STATELESS-01: Remove legacy Mcp-Session-Id; authenticate every stateless request.");
    if (!hasOAuth21 || !hasPkce) {
      const missing = [!hasOAuth21 && "OAuth 2.1", !hasPkce && "PKCE (S256)"].filter(Boolean).join(" + ");
      issues.push(`[HIGH] MCP-2026-AUTH-02: Missing required ${missing} authorization control(s).`);
    }
    if (!hasIss) issues.push("[MEDIUM] MCP-2026-MIXUP-03: Missing RFC 9207 'iss' issuer validation.");
    if (!hasMethod || !hasName) {
      const missing = [!hasMethod && "Mcp-Method", !hasName && "Mcp-Name"].filter(Boolean).join(" + ");
      issues.push(`[MEDIUM] MCP-2026-GATEWAY-04: Missing required gateway policy header(s): ${missing}.`);
    }
    if (hasLegacyGrant) issues.push("[CRITICAL] MCP-2026-LEGACY-05: Deprecated OAuth implicit/password grant detected.");
    if (hasWildcardOrShell) issues.push("[CRITICAL] MCP-2026-SCOPE-06: Over-broad wildcard scope or unapproved shell/allow_all enabled.");

    return [
      "MCP 2026-07-28 STATELESS SECURITY AUDIT (JSON STRUCTURAL)",
      `Status: ${issues.length === 0 ? "COMPLIANT" : `${issues.length} issue(s) found`}`,
      issues.length ? "\n" + issues.map((i) => " - " + i).join("\n") : "\nNo policy violations detected."
    ].join("\n");
  }

  function analyzeMcp(rawInput) {
    const stripped = stripComments(rawInput, { stripHash: true }).trim();
    if (!stripped) {
      return "Please paste MCP headers or JSON config (comments-only or empty input cannot be audited). Click 'Load Header Sample' or 'Load JSON Sample'.";
    }
    if (stripped.startsWith("{") || stripped.startsWith("[")) {
      try {
        return analyzeMcpJson(JSON.parse(stripped));
      } catch (_) {
        /* fall through to text/header analysis */
      }
    }

    // Filter out Accept headers and strip HTTP media types so Accept: */* never triggers wildcard scope flag
    const cleanLines = stripped
      .split(/\r?\n/)
      .filter((line) => !/^\s*accept\s*:/i.test(line))
      .map((line) => line.replace(/\b[a-z0-9.+-]+\/\*|\*\/\*/gi, ""));
    const cleanText = cleanLines.join("\n");

    const sessionRes = scanTokenMatches(cleanText, /\bmcp[-_ ]?session[-_ ]?id\b/gi);
    const hasOAuth21 = scanTokenMatches(cleanText, /\boauth\s*2\.1\b/gi).active.length > 0;
    const hasPkce = scanTokenMatches(cleanText, /\bpkce\b/gi).active.length > 0;
    const hasIss = scanTokenMatches(cleanText, /\b(?:iss|rfc\s*9207)\b/gi).active.length > 0;
    const hasMethod = scanTokenMatches(cleanText, /\bmcp[-_ ]?method\b/gi).active.length > 0;
    const hasName = scanTokenMatches(cleanText, /\bmcp[-_ ]?name\b/gi).active.length > 0;
    const hasLegacy = scanTokenMatches(cleanText, /\b(?:implicit|password\s+grant)\b/gi).active.length > 0;

    let hasWildcard = false;
    if (/\ballow_?all\s*[:=]\s*true\b/i.test(cleanText) || /\bshell\s*[:=]\s*true\b/i.test(cleanText)) {
      hasWildcard = true;
    }
    cleanLines.forEach((line) => {
      const m = line.match(/\b(?:scopes?|permissions?|allowed_?tools?|tools?)\s*[:=]\s*(.+)$/i);
      if (m && hasWildcardScopeToken(m[1].replace(/[\[\]"']/g, " "))) hasWildcard = true;
    });

    const issues = [];
    if (sessionRes.active.length) issues.push("[HIGH] MCP-2026-STATELESS-01: Remove legacy Mcp-Session-Id; authenticate every stateless request.");
    if (!hasOAuth21 || !hasPkce) {
      const missing = [!hasOAuth21 && "OAuth 2.1", !hasPkce && "PKCE"].filter(Boolean).join(" + ");
      issues.push(`[HIGH] MCP-2026-AUTH-02: Missing required ${missing} authorization control(s).`);
    }
    if (!hasIss) issues.push("[MEDIUM] MCP-2026-MIXUP-03: Missing RFC 9207 'iss' issuer validation.");
    if (!hasMethod || !hasName) {
      const missing = [!hasMethod && "Mcp-Method", !hasName && "Mcp-Name"].filter(Boolean).join(" + ");
      issues.push(`[MEDIUM] MCP-2026-GATEWAY-04: Missing required gateway policy header(s): ${missing}.`);
    }
    if (hasLegacy) issues.push("[CRITICAL] MCP-2026-LEGACY-05: Deprecated OAuth implicit/password grant detected.");
    if (hasWildcard) issues.push("[CRITICAL] MCP-2026-SCOPE-06: Over-broad wildcard scope or unapproved shell/allow_all enabled.");

    return [
      "MCP 2026-07-28 STATELESS SECURITY AUDIT",
      `Status: ${issues.length === 0 ? "COMPLIANT" : `${issues.length} issue(s) found`}`,
      issues.length ? "\n" + issues.map((i) => " - " + i).join("\n") : "\nNo policy violations detected."
    ].join("\n");
  }

  function makeUuidV4() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function classifyAlgorithmForCbom(name) {
    const n = name.trim();
    const u = n.toUpperCase();

    if (/X25519[-_+]?ML[-_]?KEM[-_]?768|ML[-_]?KEM[-_]?768|KYBER[-_]?768/.test(u)) {
      return {
        primitive: "kem",
        parameterSetIdentifier: "768",
        nistQuantumSecurityLevel: 3,
        cryptoFunctions: ["keygen", "encapsulate", "decapsulate"],
        quantumSafe: "true",
        note: u.includes("X25519") ? "Hybrid post-quantum key encapsulation (FIPS 203 ML-KEM-768 + X25519)." : "NIST FIPS 203 ML-KEM-768."
      };
    }
    if (/ML[-_]?KEM[-_]?512|KYBER[-_]?512/.test(u)) {
      return { primitive: "kem", parameterSetIdentifier: "512", nistQuantumSecurityLevel: 1, cryptoFunctions: ["keygen", "encapsulate", "decapsulate"], quantumSafe: "true" };
    }
    if (/ML[-_]?KEM[-_]?1024|KYBER[-_]?1024/.test(u)) {
      return { primitive: "kem", parameterSetIdentifier: "1024", nistQuantumSecurityLevel: 5, cryptoFunctions: ["keygen", "encapsulate", "decapsulate"], quantumSafe: "true" };
    }
    if (/ML[-_]?DSA[-_]?44|DILITHIUM2/.test(u)) {
      return { primitive: "signature", parameterSetIdentifier: "44", nistQuantumSecurityLevel: 2, cryptoFunctions: ["keygen", "sign", "verify"], quantumSafe: "true" };
    }
    if (/ML[-_]?DSA[-_]?65|DILITHIUM3/.test(u)) {
      return { primitive: "signature", parameterSetIdentifier: "65", nistQuantumSecurityLevel: 3, cryptoFunctions: ["keygen", "sign", "verify"], quantumSafe: "true" };
    }
    if (/ML[-_]?DSA[-_]?87|DILITHIUM5/.test(u)) {
      return { primitive: "signature", parameterSetIdentifier: "87", nistQuantumSecurityLevel: 5, cryptoFunctions: ["keygen", "sign", "verify"], quantumSafe: "true" };
    }
    const slh = u.match(/SLH[-_]?DSA.*?(128|192|256)/);
    if (slh) {
      const lvl = slh[1] === "128" ? 1 : slh[1] === "192" ? 3 : 5;
      return { primitive: "signature", parameterSetIdentifier: slh[1], nistQuantumSecurityLevel: lvl, cryptoFunctions: ["keygen", "sign", "verify"], quantumSafe: "true" };
    }
    const aes = u.match(/^AES[-_]?(128|192|256)?(?:[-_]?(GCM|CBC|ECB|CTR|CCM))?/);
    if (aes) {
      const keyBits = aes[1] || "256";
      const mode = (aes[2] || "").toLowerCase();
      if (mode === "cbc") {
        return {
          primitive: "block-cipher",
          parameterSetIdentifier: keyBits,
          mode: "cbc",
          padding: "pkcs7",
          nistQuantumSecurityLevel: 0,
          cryptoFunctions: ["keygen", "encrypt", "decrypt"],
          quantumSafe: keyBits === "256" ? "conditional" : "false",
          note: "CBC mode lacks built-in authentication and is vulnerable to padding-oracle attacks; prefer AES-256-GCM (AEAD)."
        };
      }
      if (mode === "ecb") {
        return {
          primitive: "block-cipher",
          parameterSetIdentifier: keyBits,
          mode: "ecb",
          nistQuantumSecurityLevel: 0,
          cryptoFunctions: ["keygen", "encrypt", "decrypt"],
          quantumSafe: "false",
          note: "ECB leaks plaintext patterns; migrate to AES-256-GCM."
        };
      }
      if (mode === "gcm" || mode === "ccm") {
        return {
          primitive: "ae",
          parameterSetIdentifier: keyBits,
          mode,
          nistQuantumSecurityLevel: 0,
          cryptoFunctions: ["keygen", "encrypt", "decrypt", "tag"],
          quantumSafe: keyBits === "256" ? "true" : "false"
        };
      }
      return {
        primitive: "block-cipher",
        parameterSetIdentifier: keyBits,
        mode: mode || "unknown",
        nistQuantumSecurityLevel: 0,
        cryptoFunctions: ["keygen", "encrypt", "decrypt"],
        quantumSafe: keyBits === "256" ? "conditional" : "false"
      };
    }
    if (/CHACHA20/.test(u)) {
      return { primitive: "ae", parameterSetIdentifier: "256", nistQuantumSecurityLevel: 0, cryptoFunctions: ["keygen", "encrypt", "decrypt", "tag"], quantumSafe: "true" };
    }
    const sha = u.match(/^SHA[-_]?(1|256|384|512)$/);
    if (sha) {
      return {
        primitive: "hash",
        parameterSetIdentifier: sha[1],
        nistQuantumSecurityLevel: 0,
        cryptoFunctions: ["digest"],
        quantumSafe: sha[1] === "1" ? "false" : "true"
      };
    }
    if (/^MD[45]$/.test(u)) {
      return { primitive: "hash", nistQuantumSecurityLevel: 0, cryptoFunctions: ["digest"], quantumSafe: "false", note: "Cryptographically broken hash; replace with SHA-256/SHA-384." };
    }
    const rsa = u.match(/^RSA[-_ ]?(\d{3,4})?$/);
    if (rsa) {
      return {
        primitive: "pke",
        parameterSetIdentifier: rsa[1] || "unknown",
        nistQuantumSecurityLevel: 0,
        cryptoFunctions: ["keygen", "encrypt", "decrypt", "sign", "verify"],
        quantumSafe: "false",
        note: "Classical RSA is quantum-vulnerable (Shor's algorithm)."
      };
    }
    if (/^X25519$|^ECDH$|^ECDHE$|^DH$/.test(u)) {
      return { primitive: "key-agree", nistQuantumSecurityLevel: 0, cryptoFunctions: ["keygen"], quantumSafe: "false" };
    }
    if (/^ED25519$|^ECDSA$|^P-?256$|^SECP256R1$/.test(u)) {
      return { primitive: "signature", nistQuantumSecurityLevel: 0, cryptoFunctions: ["keygen", "sign", "verify"], quantumSafe: "false" };
    }
    if (/^RC4/.test(u)) {
      return { primitive: "stream-cipher", nistQuantumSecurityLevel: 0, cryptoFunctions: ["keygen", "encrypt", "decrypt"], quantumSafe: "false" };
    }
    if (/^(?:3DES|DES)/.test(u)) {
      return { primitive: "block-cipher", nistQuantumSecurityLevel: 0, cryptoFunctions: ["keygen", "encrypt", "decrypt"], quantumSafe: "false" };
    }
    return { primitive: "unknown", nistQuantumSecurityLevel: 0, cryptoFunctions: ["unknown"], quantumSafe: "false" };
  }

  const CBOM_HARD_MAX = 250;
  function buildCbom(rawInput) {
    const allAlgs = String(rawInput || "").split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!allAlgs.length) return { obj: null, warning: "Enter at least one cryptographic algorithm (or click 'Load Sample')." };
    const truncated = allAlgs.length > CBOM_HARD_MAX;
    const algs = truncated ? allAlgs.slice(0, CBOM_HARD_MAX) : allAlgs;
    const warning = truncated
      ? `Warning: Input contained ${allAlgs.length} items; output was truncated to ${CBOM_HARD_MAX} components to protect browser responsiveness.`
      : allAlgs.length > 30
        ? `Generated all ${allAlgs.length} components (no 30-item truncation applied).`
        : "";
    const obj = {
      $schema: "http://cyclonedx.org/schema/bom-1.7.schema.json",
      bomFormat: "CycloneDX",
      specVersion: "1.7",
      serialNumber: `urn:uuid:${makeUuidV4()}`,
      version: 1,
      metadata: {
        timestamp: new Date().toISOString(),
        tools: {
          components: [{ type: "application", name: "Swastik Equator Readiness Lab", version: "2.1.0" }]
        },
        component: { type: "application", name: "swastik-equator-client-asset" }
      },
      components: algs.map((name, i) => {
        const meta = classifyAlgorithmForCbom(name);
        const algProps = {
          primitive: meta.primitive,
          nistQuantumSecurityLevel: meta.nistQuantumSecurityLevel,
          cryptoFunctions: meta.cryptoFunctions
        };
        if (meta.parameterSetIdentifier) algProps.parameterSetIdentifier = meta.parameterSetIdentifier;
        if (meta.mode) algProps.mode = meta.mode;
        if (meta.padding) algProps.padding = meta.padding;
        const props = [{ name: "swastik:quantum-safe", value: meta.quantumSafe }];
        if (meta.note) props.push({ name: "swastik:security-note", value: meta.note });
        return {
          type: "cryptographic-asset",
          "bom-ref": `crypto-${i + 1}`,
          name,
          cryptoProperties: {
            assetType: "algorithm",
            algorithmProperties: algProps
          },
          properties: props
        };
      })
    };
    return { obj, warning };
  }

  /* PQC panel bindings */
  const labPqcInput = $("#labInput");
  const labPqcOut = $("#labOutput");
  $("#btnSamplePqc")?.addEventListener("click", () => { if (labPqcInput) labPqcInput.value = PQC_SAMPLE; });
  $("#btnClearPqc")?.addEventListener("click", () => {
    if (labPqcInput) labPqcInput.value = "";
    if (labPqcOut) labPqcOut.textContent = "Cleared. Paste a TLS/SSH snippet or click 'Load Sample'.";
  });
  $("#btnRunPqc")?.addEventListener("click", () => {
    if (labPqcOut) labPqcOut.textContent = analyzePqc(labPqcInput?.value || "");
  });

  /* MCP panel bindings */
  const labMcpInput = $("#labMcpInput");
  const labMcpOut = $("#labMcpOutput");
  $("#btnSampleMcp")?.addEventListener("click", () => { if (labMcpInput) labMcpInput.value = MCP_SAMPLE; });
  $("#btnSampleMcpJson")?.addEventListener("click", () => { if (labMcpInput) labMcpInput.value = MCP_JSON_SAMPLE; });
  $("#btnClearMcp")?.addEventListener("click", () => {
    if (labMcpInput) labMcpInput.value = "";
    if (labMcpOut) labMcpOut.textContent = "Cleared. Paste MCP headers or JSON config, then run audit.";
  });
  $("#btnRunMcp")?.addEventListener("click", () => {
    if (labMcpOut) labMcpOut.textContent = analyzeMcp(labMcpInput?.value || "");
  });

  /* CBOM panel bindings */
  const labCbomInput = $("#labCbomInput");
  const labCbomOut = $("#labCbomOutput");
  const labCbomNotice = $("#labCbomNotice");
  const btnDlCbom = $("#btnDownloadCbom");
  let lastCbom = "";
  let lastDownloadName = "swastik-equator-cbom.json";
  let lastDownloadMime = "application/json";
  $("#btnSampleCbom")?.addEventListener("click", () => { if (labCbomInput) labCbomInput.value = CBOM_SAMPLE; });
  $("#btnRunCbom")?.addEventListener("click", () => {
    const { obj, warning } = buildCbom(labCbomInput?.value || "");
    if (!obj) {
      lastCbom = "";
      if (btnDlCbom) btnDlCbom.style.display = "none";
      if (labCbomNotice) { labCbomNotice.hidden = true; labCbomNotice.textContent = ""; }
      if (labCbomOut) labCbomOut.textContent = warning;
      return;
    }
    lastCbom = JSON.stringify(obj, null, 2);
    if (labCbomNotice) {
      if (warning) { labCbomNotice.hidden = false; labCbomNotice.textContent = warning; }
      else { labCbomNotice.hidden = true; labCbomNotice.textContent = ""; }
    }
    if (labCbomOut) labCbomOut.textContent = lastCbom;
    if (btnDlCbom) btnDlCbom.style.display = "inline-flex";
  });
  btnDlCbom?.addEventListener("click", () => {
    if (lastCbom) downloadFile(lastDownloadName, lastCbom, lastDownloadMime);
  });

  /* Offline WebCrypto SRI SHA-384 Generator */
  function bytesToBase64(uint8) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < uint8.length; i += chunk) {
      bin += String.fromCharCode(...uint8.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  async function computeSriIntegrity(bytes, sourceLabel = "text input") {
    if (!globalThis.crypto?.subtle?.digest) {
      throw new Error("WebCrypto API (crypto.subtle.digest) is unavailable in this context (requires HTTPS or localhost).");
    }
    const [d384, d256, d512] = await Promise.all([
      crypto.subtle.digest("SHA-384", bytes),
      crypto.subtle.digest("SHA-256", bytes),
      crypto.subtle.digest("SHA-512", bytes)
    ]);
    const sha384 = `sha384-${bytesToBase64(new Uint8Array(d384))}`;
    const sha256 = `sha256-${bytesToBase64(new Uint8Array(d256))}`;
    const sha512 = `sha512-${bytesToBase64(new Uint8Array(d512))}`;
    const attr = `integrity="${sha384}" crossorigin="anonymous"`;
    const snippet = `<script src="https://cdn.example.com/asset.js" ${attr}></script>`;
    return {
      attr,
      text: [
        `WEBCRYPTO SRI INTEGRITY (${sourceLabel}, ${bytes.byteLength} bytes)`,
        `SHA-384 (Recommended): ${sha384}`,
        `SHA-256:               ${sha256}`,
        `SHA-512:               ${sha512}`,
        "",
        "Ready-to-paste HTML tag:",
        snippet
      ].join("\n")
    };
  }

  const sriInput = $("#sriInput");
  const sriFile = $("#sriFile");
  const sriOut = $("#sriOutput");
  let lastSriAttr = "";

  $("#btnSampleSri")?.addEventListener("click", () => {
    if (sriInput) sriInput.value = "/* Swastik Equator SRI test bundle */\nconsole.log('integrity-verified');\n";
  });

  sriFile?.addEventListener("change", async () => {
    const file = sriFile.files?.[0];
    if (!file || !sriOut) return;
    try {
      const buf = await file.arrayBuffer();
      const res = await computeSriIntegrity(new Uint8Array(buf), `file: ${file.name}`);
      lastSriAttr = res.attr;
      sriOut.textContent = res.text;
    } catch (err) {
      lastSriAttr = "";
      sriOut.textContent = `SRI computation error: ${err.message}`;
    }
  });

  $("#btnRunSri")?.addEventListener("click", async () => {
    if (!sriOut) return;
    const raw = sriInput?.value || "";
    if (!raw.length) {
      lastSriAttr = "";
      sriOut.textContent = "Paste asset text (JS/CSS) or choose a local file above to compute its SHA-384 SRI hash.";
      return;
    }
    try {
      const bytes = new TextEncoder().encode(raw);
      const res = await computeSriIntegrity(bytes, "pasted content");
      lastSriAttr = res.attr;
      sriOut.textContent = res.text;
    } catch (err) {
      lastSriAttr = "";
      sriOut.textContent = `SRI computation error: ${err.message}`;
    }
  });

  $("#btnCopySri")?.addEventListener("click", () => {
    if (!lastSriAttr) {
      copyWithFeedback($("#btnCopySri"), "", "Copy Integrity Attribute", "Compute hash first");
      return;
    }
    copyWithFeedback($("#btnCopySri"), lastSriAttr, "Copy Integrity Attribute", "Copied SRI Attr ✓");
  });

  /* Offline JWT Safety Inspector (UTF-8 TextDecoder) */
  function decodeBase64UrlUtf8(seg) {
    const norm = String(seg || "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(norm)) throw new Error("Invalid Base64URL encoding.");
    const padLen = (4 - (norm.length % 4)) % 4;
    const bin = atob(norm + "=".repeat(padLen));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  function inspectJwtToken(rawToken) {
    const tok = String(rawToken || "").trim().replace(/^Bearer\s+/i, "");
    if (!tok) return "Paste a JWT (header.payload.signature) or click 'Load Demo Token'. Never paste live production secrets.";
    const parts = tok.split(".");
    if (parts.length === 5) return "Detected 5-part JWE (encrypted token). Header can be inspected separately, payload is encrypted.";
    if (parts.length !== 3) return `Invalid JWT structure: expected 3 dot-separated segments, found ${parts.length}.`;

    let header, payload;
    try {
      header = JSON.parse(decodeBase64UrlUtf8(parts[0]));
      payload = JSON.parse(decodeBase64UrlUtf8(parts[1]));
    } catch (err) {
      return `Failed to decode JWT UTF-8 JSON: ${err.message}`;
    }

    const findings = [];
    const alg = String(header?.alg ?? "").trim();
    if (!alg || alg.toLowerCase() === "none") {
      findings.push("[CRITICAL] JWT-ALG-NONE: Header specifies alg='none' (unsigned signature-bypass vulnerability!).");
    } else if (/^HS/i.test(alg)) {
      findings.push(`[INFO] Symmetric HMAC algorithm (${alg}): ensure strong >=256-bit secret & pin alg server-side.`);
    }
    if (!parts[2] && alg.toLowerCase() !== "none") {
      findings.push("[CRITICAL] JWT-SIG-EMPTY: Signature segment is empty.");
    }
    if (header && typeof header === "object") {
      if ("jku" in header) findings.push("[CRITICAL] JWT-JKU-INJECT: Remote 'jku' URL header present (SSRF / spoofed JWKS key-injection risk).");
      if ("x5u" in header) findings.push("[CRITICAL] JWT-X5U-INJECT: Remote 'x5u' certificate URL present (SSRF / spoofed cert-chain risk).");
      if ("jwk" in header || "x5c" in header) findings.push("[HIGH] JWT-EMBED-KEY: Embedded 'jwk'/'x5c' key material in header — never trust without pinning.");
      if (typeof header.kid === "string" && /(\.\.|;|'|\"|\||\\)/.test(header.kid)) {
        findings.push("[HIGH] JWT-KID-SUSPECT: 'kid' header contains path-traversal or injection metacharacters.");
      }
    }

    const now = Math.floor(Date.now() / 1000);
    if (!payload || typeof payload.exp !== "number") {
      findings.push("[HIGH] JWT-NO-EXP: Missing numeric 'exp' claim (token does not expire automatically).");
    } else if (payload.exp <= now) {
      findings.push(`[HIGH] JWT-EXPIRED: Token expired at ${new Date(payload.exp * 1000).toISOString()}.`);
    } else if (typeof payload.iat === "number" && payload.exp - payload.iat > 86400) {
      findings.push(`[LOW] JWT-LONG-TTL: Token lifetime exceeds 24 hours (${Math.round((payload.exp - payload.iat) / 3600)}h).`);
    }
    if (typeof payload?.nbf === "number" && payload.nbf > now) {
      findings.push(`[MEDIUM] JWT-NOT-YET-VALID: 'nbf' is in the future (${new Date(payload.nbf * 1000).toISOString()}).`);
    }
    if (typeof payload?.iat === "number" && payload.iat > now + 300) {
      findings.push(`[MEDIUM] JWT-FUTURE-IAT: 'iat' is >5 min in the future (${new Date(payload.iat * 1000).toISOString()}).`);
    }
    if (payload && typeof payload === "object") {
      const sensitive = Object.keys(payload).filter((k) => /^(?:password|passwd|secret|api_?key|private_?key|ssn|cvv|card)$/i.test(k));
      if (sensitive.length) findings.push(`[HIGH] JWT-SENSITIVE-CLAIM: Sensitive key(s) in unencrypted payload: ${sensitive.join(", ")}.`);
    }

    const status = findings.some((f) => f.startsWith("[CRITICAL]"))
      ? "CRITICAL RISK"
      : findings.some((f) => f.startsWith("[HIGH]"))
        ? "HIGH RISK"
        : findings.length ? "ADVISORY NOTES" : "NO STRUCTURAL ISSUES";

    return [
      `OFFLINE JWT SAFETY INSPECTION — ${status}`,
      "Note: Signature is NOT cryptographically verified offline without the issuer key.",
      findings.length ? "\nFindings:\n" + findings.map((f) => ` - ${f}`).join("\n") : "\nNo header or claim anomalies detected.",
      "\nDecoded Header:\n" + JSON.stringify(header, null, 2),
      "\nDecoded Payload:\n" + JSON.stringify(payload, null, 2)
    ].join("\n");
  }

  const jwtInput = $("#jwtInput");
  const jwtOut = $("#jwtOutput");
  $("#btnSampleJwt")?.addEventListener("click", () => {
    const enc = (obj) => bytesToBase64(new TextEncoder().encode(JSON.stringify(obj))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const demoHeader = { alg: "none", typ: "JWT", jku: "https://attacker.invalid/jwks.json" };
    const demoPayload = { sub: "demo-user", name: "Ratan · नमस्ते", role: "viewer", iat: 1735000000, exp: 1735003600 };
    if (jwtInput) jwtInput.value = `${enc(demoHeader)}.${enc(demoPayload)}.`;
  });
  $("#btnClearJwt")?.addEventListener("click", () => {
    if (jwtInput) jwtInput.value = "";
    if (jwtOut) jwtOut.textContent = "Cleared. Paste a JWT token to inspect headers & claims offline.";
  });
  $("#btnRunJwt")?.addEventListener("click", () => {
    if (jwtOut) jwtOut.textContent = inspectJwtToken(jwtInput?.value || "");
  });
})();
