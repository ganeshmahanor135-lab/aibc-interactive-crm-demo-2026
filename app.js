"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const EXAMPLES = {
    builder: {
      title: "Builder & Real Estate CRM",
      description: "Process a site visit enquiry through your team.",
      scenarios: [
        ["Sample Property Buyer", "2 BHK flat enquiry and a site visit request", "Website"],
        ["Sample Investor", "Looking for commercial units and a brochure", "Web chat"],
        ["Sample Land Buyer", "Plot availability and staff callback request", "Phone enquiry"]
      ]
    },
    hospital: {
      title: "Hospital Administration CRM",
      description: "Handle non-clinical front desk enquiries and staff review.",
      scenarios: [
        ["Sample Visitor", "Appointment enquiry for general consultation", "Website"],
        ["Sample Enquirer", "Front desk call-back about opening hours", "Phone enquiry"],
        ["Sample Family", "Request for administrative appointment information", "Web chat"]
      ]
    },
    showroom: {
      title: "Car Showroom CRM",
      description: "Qualify test-drive interest and prepare staff follow-up.",
      scenarios: [
        ["Sample Car Buyer", "SUV test drive request for this weekend", "Website"],
        ["Sample Visitor", "Request for vehicle brochure and quotation", "Web chat"],
        ["Sample Customer", "Exchange valuation and sales call-back request", "Phone enquiry"]
      ]
    }
  };
  const HEADERS = ["Lead ID", "Industry", "Sample customer", "Enquiry", "Source", "Stage", "Follow-up task", "Owner review", "Created"];
  let industry = "builder";
  let leads = [];
  let googleAccessToken = null;
  let spreadsheetId = null;
  let tokenClient = null;
  let isSyncing = false;
  const googleClientId = String((window.AIBC_DEMO_CONFIG || {}).googleOAuthClientId || "").trim();
  const validClient = /^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(googleClientId);
  const safeText = (value) => String(value == null ? "" : value).slice(0, 250);
  const feedback = (message) => { $("feedback").textContent = message; };
  const escapeCSV = (v) => {
    let s = safeText(v).replace(/\r|\n/g, " ");
    if (/^\s*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const rows = () => leads.map(x => [x.id, EXAMPLES[x.industry].title, x.name, x.request, x.source, x.stage, x.followup ? "Prepared for staff" : "Not prepared", x.review, x.created]);
  const fileRows = () => [HEADERS, ...rows()];
  function updateMetrics() {
    $("metric-total").textContent = String(leads.length);
    $("metric-followup").textContent = String(leads.filter(x => x.followup).length);
    $("metric-approved").textContent = String(leads.filter(x => x.review !== "Awaiting review").length);
    $("empty").hidden = leads.length !== 0;
    $("export").disabled = leads.length === 0;
    if (validClient) $("sheets-sync").disabled = !spreadsheetId || isSyncing || leads.length === 0;
  }
  function createLead(name, request, source) {
    name = safeText(name).trim();
    request = safeText(request).trim();
    if (!name || !request) return feedback("Enter a fictional sample name and enquiry.");
    if (leads.length >= 150) return feedback("This demo is limited to 150 sample leads. Reset to start again.");
    leads.unshift({
      id: "DEMO-" + String(crypto.getRandomValues(new Uint32Array(1))[0]).slice(0, 9),
      industry, name, request, source,
      stage: "New",
      followup: false,
      review: "Awaiting review",
      created: new Date().toISOString().slice(0, 10)
    });
    drawLeads();
    feedback("CRM lead created in this browser demo. No customer was contacted.");
  }
  function drawScenarios() {
    $("workspace-name").textContent = EXAMPLES[industry].title;
    $("workspace-desc").textContent = EXAMPLES[industry].description;
    $("scenarios").replaceChildren();
    EXAMPLES[industry].scenarios.forEach(([name, request, source]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scenario-button";
      btn.textContent = request;
      btn.addEventListener("click", () => createLead(name, request, source));
      $("scenarios").append(btn);
    });
    document.querySelectorAll("[data-industry]").forEach(btn => {
      const selected = btn.dataset.industry === industry;
      btn.classList.toggle("active", selected);
      btn.setAttribute("aria-pressed", String(selected));
    });
  }
  function labelLine(prefix, value) {
    const el = document.createElement("div");
    el.className = "lead-state";
    el.textContent = prefix + value;
    return el;
  }
  function drawLeads() {
    $("lead-list").replaceChildren();
    for (const lead of leads) {
      const card = document.createElement("article"); card.className = "lead-card";
      const top = document.createElement("div"); top.className = "lead-top";
      const title = document.createElement("strong"); title.textContent = lead.name;
      const stage = document.createElement("select"); stage.className = "stage";
      stage.setAttribute("aria-label", "Stage for " + lead.name);
      for (const option of ["New", "Qualified", "Staff follow-up", "Closed"]) {
        const el = document.createElement("option"); el.textContent = option; stage.append(el);
      }
      stage.value = lead.stage;
      stage.addEventListener("change", () => {
        lead.stage = stage.value;
        updateMetrics();
        feedback("Lead stage updated for " + lead.name + ".");
      });
      top.append(title, stage);
      const detail = document.createElement("p"); detail.className = "lead-detail"; detail.textContent = lead.request;
      const meta = document.createElement("div"); meta.className = "lead-meta"; meta.textContent = lead.source + " · " + EXAMPLES[lead.industry].title;
      const actions = document.createElement("div"); actions.className = "lead-actions";
      const followup = document.createElement("button");
      followup.type = "button"; followup.textContent = lead.followup ? "Follow-up prepared ✓" : "Prepare follow-up";
      followup.addEventListener("click", () => {
        lead.followup = true;
        if (lead.stage === "New") lead.stage = "Staff follow-up";
        drawLeads();
        feedback("Follow-up task prepared for staff. No message was sent.");
      });
      const approve = document.createElement("button"); approve.type = "button"; approve.className = "approve";
      approve.textContent = "Owner approves";
      approve.addEventListener("click", () => {
        lead.review = "Owner approved (demo)";
        drawLeads();
        feedback("Approval recorded in this browser demo.");
      });
      const reject = document.createElement("button"); reject.type = "button"; reject.className = "reject";
      reject.textContent = "Needs changes";
      reject.addEventListener("click", () => {
        lead.review = "Owner requested changes (demo)";
        drawLeads();
        feedback("Owner review recorded in this browser demo.");
      });
      actions.append(followup, approve, reject);
      card.append(top, detail, meta, actions, labelLine("Review: ", lead.review));
      $("lead-list").append(card);
    }
    updateMetrics();
  }
  function parseCSV(source) {
    const text = source.replace(/^\uFEFF/, "");
    const result = [];
    let current = "", row = [], quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { current += '"'; i++; }
          else quoted = false;
        } else current += ch;
      } else if (ch === '"' && current === "") quoted = true;
      else if (ch === ",") { row.push(current); current = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(current);
        if (row.some(cell => cell !== "")) result.push(row);
        row = []; current = "";
      } else current += ch;
    }
    if (quoted) throw new Error("CSV has an unclosed quoted field.");
    row.push(current);
    if (row.some(cell => cell !== "")) result.push(row);
    return result;
  }
  async function importCSV(file) {
    if (!file) return;
    if (file.size > 250000) return feedback("CSV is too large for this demo (250 KB maximum).");
    try {
      const parsed = parseCSV(await file.text());
      if (!parsed.length || parsed[0].length !== HEADERS.length ||
          !HEADERS.every((name, index) => parsed[0][index] === name)) {
        throw new Error("CSV headings must match an AI Business Core demo export.");
      }
      if (parsed.length > 151) throw new Error("The demo accepts at most 150 sample leads.");
      const imported = parsed.slice(1).map((row) => {
        if (row.length !== HEADERS.length) throw new Error("Inconsistent CSV columns.");
        const key = Object.keys(EXAMPLES).find(k => EXAMPLES[k].title === row[1]);
        if (!key) throw new Error("Unsupported industry in imported CSV.");
        if (!row[2].trim() || !row[3].trim()) throw new Error("Customer name and enquiry are required.");
        return {
          id: safeText(row[0]) || "DEMO-IMPORTED",
          industry: key, name: safeText(row[2]).slice(0, 60),
          request: safeText(row[3]).slice(0, 240),
          source: safeText(row[4]).slice(0, 60),
          stage: ["New", "Qualified", "Staff follow-up", "Closed"].includes(row[5]) ? row[5] : "New",
          followup: row[6] === "Prepared for staff",
          review: ["Awaiting review", "Owner approved (demo)", "Owner requested changes (demo)"].includes(row[7]) ? row[7] : "Awaiting review",
          created: /^\d{4}-\d{2}-\d{2}$/.test(row[8]) ? row[8] : new Date().toISOString().slice(0, 10)
        };
      });
      leads = imported;
      drawLeads();
      feedback("Imported " + imported.length + " sample leads into this browser CRM. No production data was changed.");
    } catch (error) {
      feedback("CSV import rejected: " + error.message);
    } finally { $("import-csv").value = ""; }
  }
  function downloadCSV() {
    if (!leads.length) return feedback("Create a sample lead first.");
    const csv = "\uFEFF" + fileRows().map(row => row.map(escapeCSV).join(",")).join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "aibc-demo-crm-leads.csv"; anchor.hidden = true;
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    feedback("CSV exported: " + leads.length + " sample CRM lead(s), ready to import into Google Sheets.");
  }
  function loadGoogleIdentity() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => (window.google && window.google.accounts) ? resolve() : reject(new Error("Google Identity unavailable"));
      s.onerror = () => reject(new Error("Could not load Google authorization"));
      document.head.append(s);
    });
  }
  async function sheetsRequest(url, method, body) {
    const response = await fetch(url, {
      method, mode: "cors", cache: "no-store",
      headers: {
        "Authorization": "Bearer " + googleAccessToken,
        "Content-Type": "application/json"
      },
      body: body == null ? undefined : JSON.stringify(body)
    });
    if (!response.ok) throw new Error("Google Sheets returned HTTP " + response.status + ". Check account permissions.");
    if (response.status === 204) return {};
    return response.json();
  }
  async function syncSheets() {
    if (isSyncing || !spreadsheetId || !googleAccessToken || !leads.length) return;
    isSyncing = true; updateMetrics();
    $("sheets-message").textContent = "Sending approved sample CRM records to your Google Sheet…";
    try {
      const range = encodeURIComponent("'CRM Leads'!A1:J200");
      const base = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/";
      await sheetsRequest(base + range + ":clear", "POST", {});
      await sheetsRequest(base + encodeURIComponent("'CRM Leads'!A1") + "?valueInputOption=RAW", "PUT", {
        majorDimension: "ROWS", values: fileRows()
      });
      $("sheets-message").textContent = "Google Sheets confirmed the CRM records were written. " + leads.length + " sample leads synced.";
      feedback("Google Sheets API write completed.");
    } catch (err) {
      $("sheets-message").textContent = "Google Sheets sync failed: " + err.message;
    } finally { isSyncing = false; updateMetrics(); }
  }
  async function startSheets() {
    if (!validClient) return;
    $("sheets-message").textContent = "Opening Google's account authorization…";
    try {
      await loadGoogleIdentity();
      if (!tokenClient) tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: async (result) => {
          if (!result || !result.access_token) {
            $("sheets-message").textContent = "Google authorization was not granted."; return;
          }
          googleAccessToken = result.access_token;
          try {
            if (!spreadsheetId) {
              $("sheets-message").textContent = "Creating a dedicated demo CRM sheet in your Google account…";
              const created = await sheetsRequest("https://sheets.googleapis.com/v4/spreadsheets", "POST", {
                properties: {title: "AI Business Core — Demo CRM Leads"},
                sheets: [{properties: {title: "CRM Leads"}}]
              });
              if (!created.spreadsheetId) throw new Error("Missing spreadsheet ID");
              spreadsheetId = created.spreadsheetId;
              $("sheets-view").href = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(spreadsheetId) + "/edit";
              $("sheets-view").hidden = false;
              $("sheets-sync").hidden = false;
            }
            $("sheets-message").textContent = "Google Sheet created. You can sync sample CRM records now.";
            updateMetrics();
            if (leads.length) await syncSheets();
          } catch (err) { $("sheets-message").textContent = "Google Sheets connection failed: " + err.message; }
        },
        error_callback: () => { $("sheets-message").textContent = "Google authorization was closed or interrupted."; }
      });
      tokenClient.requestAccessToken({prompt: "consent"});
    } catch (err) { $("sheets-message").textContent = err.message; }
  }
  document.querySelectorAll("[data-industry]").forEach(btn => btn.addEventListener("click", () => {
    industry = btn.dataset.industry;
    drawScenarios();
    feedback("Industry switched. Existing sample leads remain in the CRM list.");
  }));
  $("lead-form").addEventListener("submit", (e) => {
    e.preventDefault();
    createLead($("lead-name").value, $("lead-request").value, "Manual sample");
    $("lead-form").reset();
  });
  $("reset").addEventListener("click", () => {
    leads = [];
    drawLeads();
    feedback("Browser-only demo session reset. Any Google Sheet already created is not deleted.");
  });
  $("export").addEventListener("click", downloadCSV);
  $("import-csv").addEventListener("change", (event) => importCSV(event.target.files && event.target.files[0]));
  if (validClient) {
    $("sheets-connect").hidden = false;
    $("sheets-message").textContent = "To connect your own Google account, select Connect Google Sheets and approve Google access.";
    $("sheets-connect").addEventListener("click", startSheets);
    $("sheets-sync").addEventListener("click", syncSheets);
  }
  drawScenarios(); drawLeads();
  // Read-only test interface; no customer data or credentials are exposed.
  Object.defineProperty(window, "AIBCDemoInspection", {value: Object.freeze({getCounts: () => ({leads: leads.length, followups: leads.filter(x => x.followup).length}), getRows: () => fileRows().map(x => [...x])}), configurable: false});
})();
