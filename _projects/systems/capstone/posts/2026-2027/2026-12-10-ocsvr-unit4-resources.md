---
toc: false
layout: post
title: OCS VR, Unit 4 Resources
description: Lessons about computer systems, tools and how the OCS site is built, collected by the Flask scraper from our own public topics page.
permalink: /capstone/ocsvr/resources/
school_year: "2026-2027"
---

<!-- This code was generated using Claude (Anthropic). -->
<!-- markdownlint-disable MD033 -->
<div class="ocs__stack">
  <div class="ocs__card">
    <div class="ocs__badge">OCS VR</div>
    <h2 class="ocs__section-title">Unit 4 Resources</h2>
    <p class="ocs__description">OCS VR teaches AP CSP Unit 4, Computer Systems and Networks. The Flask scraper reads the public Open Coding Society topics page and saves each lesson link once. A teacher or admin can run a sync, and any signed-in account can read the saved list.</p>
  </div>

  <div class="ocs__card" id="res-message" hidden></div>

  <div class="ocs__card ocs__stack">
    <h3 class="ocs__section-title">Sync</h3>
    <p class="ocs__description">Reads the topics page once and saves only the lessons that are new.</p>
    <div>
      <button type="button" class="ocs__btn pill accent fill" id="res-sync">Sync resources</button>
    </div>
    <div class="ocs__stack" id="res-result" hidden>
      <div><span class="ocs__status-pill ocs__status-pill--neutral" id="res-status"></span></div>
      <p class="ocs__description" id="res-scraped"></p>
      <p class="ocs__description" id="res-new"></p>
    </div>
  </div>

  <div class="ocs__card">
    <h3 class="ocs__section-title">Saved resources</h3>
    <div class="ocs__table-wrap">
      <table class="ocs__table">
        <thead>
          <tr><th>Title</th><th>Link</th><th>Source</th><th>Saved</th></tr>
        </thead>
        <tbody id="res-items"></tbody>
      </table>
    </div>
  </div>
</div>

<script type="module">
  // This code was generated using Claude (Anthropic).
  import { baseurl, pythonURI, fetchOptions } from '{{site.baseurl}}/assets/js/api/config.js';

  const el = (id) => document.getElementById(id);

  function showMessage(text, linkText, linkHref) {
    const box = el("res-message");
    box.textContent = text + " ";
    if (linkText) {
      const a = document.createElement("a");
      a.href = linkHref;
      a.textContent = linkText;
      box.appendChild(a);
    }
    box.hidden = false;
  }

  function signIn() {
    showMessage("Sign in with your OCS account to see and sync resources.", "Log in", `${baseurl}/login`);
  }

  function jsonOptions(method) {
    const opts = { ...fetchOptions, method };
    opts.headers = { ...(fetchOptions.headers || {}), "Content-Type": "application/json" };
    return opts;
  }

  async function errorText(res) {
    try {
      const data = await res.json();
      if (data && data.message) return String(data.message);
    } catch (err) { /* no body */ }
    return `The server answered ${res.status}.`;
  }

  function formatDate(value) {
    if (!value) return "";
    const d = new Date(value);
    return isNaN(d) ? String(value) : d.toLocaleDateString();
  }

  function linkCell(href, text) {
    const td = document.createElement("td");
    try {
      const protocol = new URL(href).protocol;
      if (protocol !== "http:" && protocol !== "https:") throw new Error("not http");
      const a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = text;
      td.appendChild(a);
    } catch (err) {
      td.textContent = text;
    }
    return td;
  }

  function renderItems(items) {
    const body = el("res-items");
    body.replaceChildren();
    if (!items.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.textContent = "No resources saved yet. A teacher or admin can press Sync resources.";
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    items.forEach((item) => {
      const tr = document.createElement("tr");
      const title = document.createElement("td");
      title.textContent = item.title ?? "";
      tr.appendChild(title);
      tr.appendChild(linkCell(item.url, "Open lesson"));
      tr.appendChild(linkCell(item.source, "Topics page"));
      const saved = document.createElement("td");
      saved.textContent = formatDate(item.created_at);
      tr.appendChild(saved);
      body.appendChild(tr);
    });
  }

  async function loadItems() {
    try {
      const res = await fetch(`${pythonURI}/api/resources`, fetchOptions);
      if (res.status === 401) { signIn(); return; }
      if (!res.ok) { showMessage(await errorText(res)); return; }
      const data = await res.json();
      renderItems(Array.isArray(data) ? data : (data.items || []));
    } catch (err) {
      showMessage("Can't reach the resources service right now.");
    }
  }

  el("res-sync").addEventListener("click", async () => {
    el("res-message").hidden = true;
    el("res-result").hidden = true;
    try {
      const res = await fetch(`${pythonURI}/api/resources/sync`, jsonOptions("POST"));
      if (res.status === 401) { signIn(); return; }
      if (res.status === 403) { showMessage("Only a teacher or an admin can run a sync."); return; }
      if (!res.ok) { showMessage(await errorText(res)); return; }
      const data = await res.json();
      const saved = Number(data.new_saved_count) || 0;
      const pill = el("res-status");
      pill.textContent = saved > 0 ? "New resources saved" : "Nothing new";
      pill.className = "ocs__status-pill " + (saved > 0 ? "ocs__status-pill--good" : "ocs__status-pill--neutral");
      el("res-scraped").textContent = `Lessons found on the page: ${data.scraped_count ?? "?"}`;
      el("res-new").textContent = `New lessons saved: ${saved}`;
      el("res-result").hidden = false;
      await loadItems();
    } catch (err) {
      showMessage("Can't reach the resources service right now.");
    }
  });

  loadItems();
</script>
