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

  /* -------- Announcement Bar Dismiss -------- */
  const promoBar = $("#promoBar");
  $("#promoClose")?.addEventListener("click", () => {
    promoBar?.remove();
  });

  /* -------- Theme Toggle -------- */
  const THEME_KEY = "swastik_equator_theme";
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.setAttribute("data-theme", savedTheme);
    }
  } catch (_) { /* ignore storage restrictions */ }

  const themeBtn = $("#themeToggle");
  const SUN_SVG = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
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
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    }
    resize();
    window.addEventListener("resize", resize);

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

    function draw() {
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

      if (!reduced) {
        angle += 0.0036;
        pulsePhase = (pulsePhase + 0.007) % 1;
        requestAnimationFrame(draw);
      }
    }
    draw();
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
  $$("[data-term]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("[data-term]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTerm(btn.dataset.term);
    });
  });

  /* -------- Shared Modal System -------- */
  const modal = $("#serviceModal");
  const modalBody = $("#modalBody");
  function openModalHtml(html) {
    if (!modal || !modalBody) return;
    modalBody.innerHTML = html;
    modal.classList.add("open");
    $("#closeModalBtn")?.addEventListener("click", closeModal);
  }
  function closeModal() {
    modal?.classList.remove("open");
  }
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  /* -------- Services Modal -------- */
  const SERVICES = {
    soc: {
      title: "Managed Detection & Response (SOC / MDR)",
      subtitle: "Continuous telemetry engineering, detection-as-code & threat hunting",
      timeline: "Onboarding: 2–4 Weeks · Ongoing Retainer",
      frameworks: "NIST CSF 2.0 · MITRE ATT&CK v20 · Sigma v2 · CERT-In 2022 · EU CRA Art. 14",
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
      frameworks: "OWASP Top 10:2025 · ASVS 5.0 · API Top 10 · WSTG v4.2 · CVSS v4.0 + EPSS v4",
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
      frameworks: "CIS Benchmarks · SLSA v1.2 · CycloneDX 1.7 · OpenVEX · NIST SP 800-207",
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
  $$("[data-ind]").forEach((btn) =>
    btn.addEventListener("click", () => {
      $$("[data-ind]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderIndustry(btn.dataset.ind);
    })
  );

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
      $$("[data-step]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderStep(Number(btn.dataset.step));
    })
  );

  /* -------- Interactive Security Tools Tabs -------- */
  $$("[data-tool]").forEach((btn) =>
    btn.addEventListener("click", () => {
      $$("[data-tool]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tool;
      $("#panePosture")?.classList.toggle("active", target === "posture");
      $("#paneHeaders")?.classList.toggle("active", target === "headers");
    })
  );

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
            .map(([val, lbl]) => `<button type="button" class="score-pill ${state[d.id] === val ? "sel" : ""}" data-dom="${d.id}" data-val="${val}">${lbl}</button>`)
            .join("")}
        </div>
      </div>
    `).join("");
    $$("[data-dom]", domainsEl).forEach((b) =>
      b.addEventListener("click", () => {
        state[b.dataset.dom] = Number(b.dataset.val);
        renderDomains();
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
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'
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
Content-Security-Policy: default-src * 'unsafe-inline' 'unsafe-eval'`
  };

  const HARDENED_NGINX = `add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
server_tokens off;`;

  const HEADER_CHECKS = [
    {
      name: "Strict-Transport-Security",
      fn: (v) => {
        if (!v) return { st: "fail", pts: 0, msg: "Missing HSTS. Vulnerable to SSL stripping / downgrade." };
        const m = v.match(/max-age=(\d+)/i);
        const age = m ? Number(m[1]) : 0;
        if (age >= 31536000 && /includeSubDomains/i.test(v)) return { st: "pass", pts: 20, msg: "Strong HSTS (>= 1 year + includeSubDomains)." };
        return { st: "warn", pts: 10, msg: "Weak max-age or missing includeSubDomains." };
      }
    },
    {
      name: "Content-Security-Policy",
      fn: (v) => {
        if (!v) return { st: "fail", pts: 0, msg: "Missing CSP. High XSS and injection exposure." };
        if (/unsafe-eval/i.test(v) || /default-src\s+\*/i.test(v)) return { st: "warn", pts: 8, msg: "Permissive CSP ('unsafe-eval' or wildcard default-src)." };
        if (/script-src\s+[^;]*unsafe-inline/i.test(v)) return { st: "warn", pts: 14, msg: "Contains 'unsafe-inline' in script-src; prefer nonces or 'self'." };
        return { st: "pass", pts: 25, msg: "Strict CSP policy restricting script execution." };
      }
    },
    {
      name: "X-Content-Type-Options",
      fn: (v) => /nosniff/i.test(v || "")
        ? { st: "pass", pts: 12, msg: "MIME-sniffing protection enabled (nosniff)." }
        : { st: "fail", pts: 0, msg: "Set X-Content-Type-Options: nosniff." }
    },
    {
      name: "X-Frame-Options",
      fn: (v, all) => {
        if (/deny|sameorigin/i.test(v || "") || /frame-ancestors/i.test(all["content-security-policy"] || ""))
          return { st: "pass", pts: 13, msg: "Clickjacking protection verified." };
        return { st: "fail", pts: 0, msg: "Missing clickjacking defense (DENY or frame-ancestors)." };
      }
    },
    {
      name: "Referrer-Policy",
      fn: (v) => /strict-origin|no-referrer|same-origin/i.test(v || "")
        ? { st: "pass", pts: 10, msg: "Referrer leakage properly restricted." }
        : { st: "fail", pts: 0, msg: "Recommended: strict-origin-when-cross-origin." }
    },
    {
      name: "Permissions-Policy",
      fn: (v) => v
        ? { st: "pass", pts: 10, msg: "Browser feature permissions explicitly bounded." }
        : { st: "fail", pts: 0, msg: "Restrict camera, microphone, geolocation & payment APIs." }
    },
    {
      name: "Cross-Origin-Opener-Policy",
      fn: (v) => /same-origin/i.test(v || "")
        ? { st: "pass", pts: 10, msg: "Cross-origin window isolation active." }
        : { st: "warn", pts: 4, msg: "Add COOP: same-origin to harden against XS-Leaks." }
    }
  ];

  const headersInput = $("#headersInput");
  function runHeaderAudit() {
    if (!headersInput) return;
    const raw = headersInput.value || "";
    const map = {};
    raw.split(/\r?\n/).forEach((line) => {
      const idx = line.indexOf(":");
      if (idx > 0 && !line.trim().startsWith("HTTP/")) {
        const key = line.slice(0, idx).trim().toLowerCase();
        const val = line.slice(idx + 1).trim();
        map[key] = map[key] ? `${map[key]}; ${val}` : val;
      }
    });

    let score = 0;
    let passed = 0;
    const rows = HEADER_CHECKS.map((chk) => {
      const res = chk.fn(map[chk.name.toLowerCase()], map);
      score += res.pts;
      if (res.st === "pass") passed += 1;
      return { name: chk.name, ...res };
    });

    if (map["x-powered-by"]) {
      score = Math.max(0, score - 5);
      rows.push({ name: "X-Powered-By (Leak)", st: "warn", msg: `Discloses backend stack (${map["x-powered-by"]}). Remove header.` });
    }
    if (map["server"] && /\d+\.\d+/.test(map["server"])) {
      score = Math.max(0, score - 5);
      rows.push({ name: "Server Version Leak", st: "warn", msg: `Version exposed (${map["server"]}). Disable server_tokens.` });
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
  $("#btnCopyHardened")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(HARDENED_NGINX);
      const b = $("#btnCopyHardened");
      if (b) { b.textContent = "Copied Nginx Config ✓"; setTimeout(() => { b.textContent = "Copy Hardened Nginx Snippet"; }, 1800); }
    } catch (_) { /* ignore */ }
  });

  /* -------- Live Built-In Corporate AI Security Advisor -------- */
  const VERCEL_ENDPOINTS = [
    "https://ratan-patel.vercel.app/api/chat",
    "https://free-super-agent-ratan.vercel.app/api/chat"
  ];
  const POLL_URL = "https://text.pollinations.ai/openai/v1/chat/completions";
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

  /* Safe DOM markdown-lite renderer (zero innerHTML XSS exposure) */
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

  function renderSafeMarkdown(container, rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    let currentList = null;
    lines.forEach((line) => {
      const trimmed = line.trim();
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
        cp.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(text);
            cp.textContent = "Copied ✓";
            setTimeout(() => { cp.textContent = "Copy"; }, 1400);
          } catch (_) { /* ignore */ }
        });
        m.appendChild(cp);
      }
      div.appendChild(m);
    }
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return div;
  }

  async function callCorporateAi(hist) {
    const recent = hist.slice(-10);
    for (const url of VERCEL_ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "security",
            messages: recent.map((m) => ({ role: m.role, parts: [{ type: "text", text: m.content }] }))
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.text) {
          return { text: String(data.text).trim(), provider: data.provider || "Swastik Auto AI" };
        }
      } catch (_) { /* failover */ }
    }
    const res = await fetch(POLL_URL, {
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
    });
    const data = await res.json().catch(() => ({}));
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!res.ok || !text) throw new Error(data?.error?.message || "All AI endpoints temporarily busy.");
    return { text, provider: "pollinations-free" };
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

  /* -------- Contact / Assessment Brief Builder -------- */
  const briefBox = $("#briefBox");
  const reqForm = $("#reqForm");
  let lastBrief = "";

  function makeBrief() {
    const org = ($("#reqOrg")?.value || "").trim();
    const email = ($("#reqEmail")?.value || "").trim();
    const region = $("#reqRegion")?.value || "International (Remote · USD)";
    const sector = $("#reqSector")?.value || "General Enterprise";
    const service = $("#reqService")?.value || "General Advisory";
    const timeline = $("#reqTimeline")?.value || "Within 30 days";
    const scope = ($("#reqScope")?.value || "").trim();
    const wantNda = $("#reqNda")?.checked;
    return [
      "SWASTIK EQUATOR — INTERNATIONAL SECURITY BRIEF",
      "----------------------------------------------",
      `Date (UTC):   ${new Date().toISOString().slice(0, 10)}`,
      `Organization: ${org}`,
      `Work Email:   ${email}`,
      `Region/Bill:  ${region}`,
      `Sector:       ${sector}`,
      `Capability:   ${service}`,
      `Timeline:     ${timeline}`,
      `NDA/RoE Pack: ${wantNda ? "Yes — please send Mutual NDA + RoE template first" : "To be confirmed on call"}`,
      `Scope Notes:  ${scope || "To be finalized during scoping call"}`,
      "",
      "Authorization Mandate: Written Rules of Engagement (RoE) required strictly before active testing."
    ].join("\n");
  }

  reqForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    lastBrief = makeBrief();
    if (briefBox) {
      briefBox.style.display = "block";
      briefBox.textContent = lastBrief;
    }
    const subject = encodeURIComponent(`Swastik Equator Assessment Brief — ${($("#reqOrg")?.value || "").trim()}`);
    const body = encodeURIComponent(lastBrief);
    const mailBtn = $("#btnSendMail");
    const waBtn = $("#btnSendWa");
    if (mailBtn) mailBtn.href = `mailto:patelratan460@gmail.com?subject=${subject}&body=${body}`;
    if (waBtn) waBtn.href = `https://wa.me/918700914564?text=${body}`;
    const actions = $("#briefActions");
    if (actions) actions.style.display = "flex";
  });

  $("#btnCopyBrief")?.addEventListener("click", async () => {
    if (!lastBrief) return;
    try {
      await navigator.clipboard.writeText(lastBrief);
      const b = $("#btnCopyBrief");
      if (b) { b.textContent = "Copied ✓"; setTimeout(() => { b.textContent = "Copy Brief"; }, 1800); }
    } catch (_) { /* ignore */ }
  });

  $("#btnDownloadBrief")?.addEventListener("click", () => {
    if (!lastBrief) return;
    downloadFile("swastik-equator-scoping-brief.txt", lastBrief, "text/plain;charset=utf-8");
  });

  /* -------- Scroll Reveal -------- */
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

  /* -------- Interactive PQC, MCP 2026, CycloneDX 1.7 CBOM, EPSS/KEV & OpenVEX/Sigma v2 Lab -------- */
  let labTab = "pqc";
  let lastCbom = "";
  let lastDownloadName = "swastik-equator-cbom.json";
  let lastDownloadMime = "application/json";
  const LAB_META = {
    pqc: {
      label: "Paste TLS / SSH / crypto config snippet (FIPS 203/204/205 check):",
      sample: "ssl_protocols TLSv1.1 TLSv1.3;\nssl_ciphers RC4-SHA:AES-256-GCM;\n# Try adding: X25519MLKEM768 ML-DSA-65 SLH-DSA-SHA2-128s"
    },
    mcp: {
      label: "Paste MCP headers / config JSON (MCP 2026-07-28 stateless audit):",
      sample: "Mcp-Session-Id: legacy-123\nauth: implicit\nMcp-Method: tools/call\nallow_all: true"
    },
    cbom: {
      label: "Comma-separated cryptographic algorithms for CycloneDX 1.7 CBOM:",
      sample: "X25519MLKEM768, ML-DSA-65, SLH-DSA-SHA2-128s, AES-256-GCM, SHA-384, RSA-2048"
    },
    epss: {
      label: "Enter CVSS v4.0 score, EPSS v4 %, and optional 'kev' flag:",
      sample: "9.4 48.5 kev exposed"
    },
    vex: {
      label: "Format: 'product | CVE-2026-XXXX | not_affected' (OpenVEX) OR 'sigma | title | indicator | attack.ta0005':",
      sample: "swastik-gateway | CVE-2026-4242 | not_affected"
    }
  };
  const labInput = $("#labInput");
  const labLabel = $("#labLabel");
  const labOut = $("#labOutput");
  const btnDlCbom = $("#btnDownloadCbom");

  $$("[data-labtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("[data-labtab]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      labTab = btn.dataset.labtab;
      if (labLabel) labLabel.textContent = LAB_META[labTab].label;
      if (labInput) labInput.placeholder = LAB_META[labTab].sample;
      if (btnDlCbom) btnDlCbom.style.display = "none";
      if (labOut) labOut.textContent = "Click 'Load Sample' or paste your config, then run analysis.";
    });
  });

  $("#btnLabSample")?.addEventListener("click", () => {
    if (labInput) labInput.value = LAB_META[labTab].sample;
  });

  $("#btnRunLab")?.addEventListener("click", () => {
    const raw = (labInput?.value || LAB_META[labTab].sample).trim();
    if (btnDlCbom) btnDlCbom.style.display = "none";
    if (labTab === "pqc") {
      const checks = [
        ["MD5", /\bmd5\b/i, "CRITICAL", "Replace with SHA-256 / SHA-384"],
        ["SHA-1", /\bsha-?1\b/i, "CRITICAL", "Replace with SHA-256 / SHA-384"],
        ["RC4/3DES", /\b(?:rc4|3des|des-cbc)\b/i, "CRITICAL", "Replace with AES-256-GCM / ChaCha20-Poly1305"],
        ["Legacy TLS (<1.2)", /\btlsv?1(?:\.[01])?(?!\.\d)\b/i, "CRITICAL", "Enforce TLS 1.3 with hybrid PQC"],
        ["RSA-1024/2048", /\brsa[-_ ]?(?:1024|2048)\b/i, "HIGH", "Plan migration to FIPS 204 ML-DSA / FIPS 205 SLH-DSA"],
        ["Classic ECC/DH", /\b(?:ecdsa|ecdh|dhparam|dhe-rsa)\b/i, "HIGH", "Enable hybrid X25519MLKEM768 key exchange"]
      ];
      const hits = checks.filter((c) => c[1].test(raw));
      const hybrid = /ml-?kem|x25519mlkem768|ml-?dsa|slh-?dsa/i.test(raw);
      const slh = /slh-?dsa|sphincs\+?/i.test(raw);
      const score = Math.max(0, Math.min(100, 100 - hits.reduce((a, h) => a + (h[2] === "CRITICAL" ? 28 : 14), 0) + (hybrid ? 10 : 0)));
      const lines = [
        "NIST FIPS 203 (ML-KEM) / FIPS 204 (ML-DSA) / FIPS 205 (SLH-DSA) READINESS",
        `Score: ${score}/100 | Hybrid PQC: ${hybrid ? "YES" : "NO"} | SLH-DSA: ${slh ? "YES" : "NO"}`,
        hits.length ? "\nFindings:\n" + hits.map((h) => ` - [${h[2]}] ${h[0]} -> ${h[3]}`).join("\n") : "\nNo quantum-vulnerable or legacy primitives matched."
      ];
      if (labOut) labOut.textContent = lines.join("\n");
    } else if (labTab === "mcp") {
      const issues = [];
      if (/Mcp-Session-Id/i.test(raw)) issues.push("[HIGH] MCP-2026-STATELESS-01: Remove legacy Mcp-Session-Id; authenticate every stateless request.");
      if (!/oauth\s*2\.1|pkce/i.test(raw)) issues.push("[HIGH] MCP-2026-AUTH-02: Missing OAuth 2.1 + PKCE marker.");
      if (!/\biss\b|rfc\s*9207/i.test(raw)) issues.push("[MEDIUM] MCP-2026-MIXUP-03: Missing RFC 9207 'iss' issuer validation.");
      if (!/Mcp-Method|Mcp-Name/i.test(raw)) issues.push("[MEDIUM] MCP-2026-GATEWAY-04: Add Mcp-Method / Mcp-Name gateway policy headers.");
      if (/implicit|password\s+grant/i.test(raw)) issues.push("[CRITICAL] MCP-2026-LEGACY-05: Deprecated OAuth implicit/password grant detected.");
      if (/allow_all|\*|shell\s*[:=]\s*true/i.test(raw)) issues.push("[CRITICAL] MCP-2026-SCOPE-06: Over-broad wildcard or unapproved shell scope.");
      if (labOut) {
        labOut.textContent = [
          "MCP 2026-07-28 STATELESS SECURITY AUDIT",
          `Status: ${issues.length === 0 ? "COMPLIANT" : `${issues.length} issue(s) found`}`,
          issues.length ? "\n" + issues.map((i) => " - " + i).join("\n") : "\nNo policy violations detected."
        ].join("\n");
      }
    } else if (labTab === "epss") {
      const nums = raw.match(/\d+(?:\.\d+)?/g) || [];
      const cvss = Math.min(10, Math.max(0, parseFloat(nums[0] || "0")));
      const epss = Math.min(100, Math.max(0, parseFloat(nums[1] || "0")));
      const kev = /\bkev\b|\btrue\b|\byes\b/i.test(raw);
      const exposed = /\bexposed\b|\bpublic\b/i.test(raw);
      const composite = Math.min(100, Math.round(cvss * 4.5 + epss * 0.4 + (kev ? 25 : 0) + (exposed ? 10 : 0)));
      const prio = (kev || (cvss >= 9 && epss >= 20) || composite >= 80) ? "P0-Immediate (24h SLA)" : (cvss >= 7 || epss >= 10 || composite >= 55) ? "P1-7d SLA" : (cvss >= 4 || epss >= 1 || composite >= 30) ? "P2-30d SLA" : "P3-Backlog";
      const craReq = kev && (exposed || cvss >= 7);
      if (labOut) {
        labOut.textContent = [
          "CVSS v4.0 + EPSS v4 + CISA KEV TRIAGE",
          `CVSS: ${cvss} | EPSS: ${epss}% | KEV: ${kev ? "YES" : "NO"} | Exposed: ${exposed ? "YES" : "NO"}`,
          `Composite Risk: ${composite}/100 -> ${prio}`,
          `EU CRA Article 14 (active Sep 11, 2026): ${craReq ? "REQUIRED — 24h early warning / 72h ENISA notification" : "Not triggered (monitor CVEs continuously)"}`
        ].join("\n");
      }
    } else if (labTab === "vex") {
      const parts = raw.split("|").map((s) => s.trim());
      if (parts[0].toLowerCase() === "sigma") {
        const title = parts[1] || "Potential Indirect Prompt Injection";
        const ind = (parts[2] || "IGNORE PREVIOUS INSTRUCTIONS").replace(/"/g, "'");
        const tag = (parts[3] || "attack.aml_t0051").toLowerCase().replace(/[^a-z0-9._-]/g, "");
        lastCbom = [
          `title: ${title}`,
          "status: experimental",
          "description: Sigma v2 rule mapped to MITRE ATT&CK v20 / ATLAS.",
          "tags:",
          `  - ${tag}`,
          "logsource:",
          "  category: ai_gateway",
          "detection:",
          "  selection:",
          `    message|contains: "${ind}"`,
          "  condition: selection",
          "level: high"
        ].join("\n");
        lastDownloadName = "swastik-equator-sigma-v2.yml";
        lastDownloadMime = "text/yaml";
      } else {
        const prod = (parts[0] || "client-service").toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
        const cve = (parts[1] || "CVE-2026-0000").toUpperCase().replace(/[^A-Z0-9-]/g, "");
        const st = ["not_affected", "affected", "fixed", "under_investigation"].includes(parts[2]) ? parts[2] : "not_affected";
        lastCbom = JSON.stringify({
          "@context": "https://openvex.dev/ns/v0.2.0",
          "@id": `https://swastik-equator.vercel.app/vex/${cve.toLowerCase()}`,
          author: "Swastik Equator Security Engineering",
          timestamp: new Date().toISOString(),
          version: 1,
          statements: [{ vulnerability: { name: cve }, products: [{ "@id": `pkg:generic/${prod}` }], status: st, ...(st === "not_affected" ? { justification: "vulnerable_code_not_in_execute_path" } : {}) }]
        }, null, 2);
        lastDownloadName = "swastik-equator-openvex.json";
        lastDownloadMime = "application/json";
      }
      if (labOut) labOut.textContent = lastCbom;
      if (btnDlCbom) { btnDlCbom.textContent = `Download ${lastDownloadName}`; btnDlCbom.style.display = "inline-flex"; }
    } else {
      const algs = raw.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 30);
      const pqcRx = /ml-?kem|ml-?dsa|slh-?dsa|x25519mlkem/i;
      const safeRx = /ml-?kem|ml-?dsa|slh-?dsa|x25519mlkem|aes-?256|sha-?(?:256|384|512)|chacha20/i;
      const obj = {
        bomFormat: "CycloneDX",
        specVersion: "1.7",
        version: 1,
        metadata: {
          timestamp: new Date().toISOString(),
          component: { type: "application", name: "swastik-equator-client-asset" }
        },
        components: algs.map((name, i) => ({
          type: "cryptographic-asset",
          "bom-ref": `crypto-${i + 1}`,
          name,
          cryptoProperties: {
            assetType: "algorithm",
            algorithmProperties: { nistQuantumSecurityLevel: pqcRx.test(name) ? 3 : safeRx.test(name) ? 1 : 0 }
          },
          properties: [{ name: "swastik:quantum-safe", value: String(safeRx.test(name)) }]
        }))
      };
      lastCbom = JSON.stringify(obj, null, 2);
      lastDownloadName = "swastik-equator-cbom.json";
      lastDownloadMime = "application/json";
      if (labOut) labOut.textContent = lastCbom;
      if (btnDlCbom) { btnDlCbom.textContent = "Download cbom.json"; btnDlCbom.style.display = "inline-flex"; }
    }
  });

  btnDlCbom?.addEventListener("click", () => {
    if (lastCbom) downloadFile(lastDownloadName, lastCbom, lastDownloadMime);
  });
})();
