---
toc: false
layout: opencs
full_width: true
title: OCS VR, My Progress
description: Each OCS VR mission you finish in the headset or on the laptop, with your best score.
permalink: /capstone/ocsvr/progress/
school_year: "2026-2027"
---

<!-- markdownlint-disable MD033 -->
<div class="ocs__container ocs__container--fill ocs__stack">
  <h2 class="ocs__section-title ocs__section-title--page" id="vp-title" aria-level="1">My progress</h2>
  <p class="ocs__text" id="vp-meta">Sign in with the same OCS account you use in the game. Every mission you finish is ticked here with your best score.</p>

  <div class="ocs__card" id="vp-message" hidden></div>
  <div class="ocs__card" id="vp-signin" hidden></div>
  <div class="ocs__card" id="vp-assigned" hidden></div>

  <div class="ocs__stack" id="vp-modules"></div>

  <div id="vp-staff" hidden>
  <form class="ocs__card ocs__stack" id="vp-lookup">
    <h3 class="ocs__section-title">Look up a student</h3>
    <div class="ocs__field">
      <label class="ocs__label" for="vp-uid">Student uid</label>
      <input class="ocs__input" id="vp-uid" maxlength="120" autocomplete="off" required>
    </div>
    <button type="submit" class="ocs__btn pill accent fill">Show progress</button>
  </form>
  </div>
</div>

<script type="module">
  // OCS VR pages use the team's own backend (vr-backend) and its accounts; see ocsvr-backend.js.
  import { vrURI, fetchOptions, mountVrSignIn } from '{{site.baseurl}}/assets/js/projects/capstone/ocsvr-backend.js';
  import { showAssigned } from '{{site.baseurl}}/assets/js/projects/ocsvr/assigned.js';
  import { missionCards } from '{{site.baseurl}}/assets/js/projects/ocsvr/mission-cards.js';

  const el = (id) => document.getElementById(id);

  function showMessage(text, linkText, linkHref) {
    const box = el("vp-message");
    box.textContent = text + " ";
    if (linkText) {
      const a = document.createElement("a");
      a.href = linkHref;
      a.textContent = linkText;
      box.appendChild(a);
    }
    box.hidden = false;
  }

  function minutes(seconds) {
    if (seconds == null) return "—";
    const m = Math.floor(seconds / 60);
    return `${m}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function resetRows() {
    document.querySelectorAll("tr[data-mission]").forEach((row) => {
      const pill = row.querySelector('[data-field="status"]');
      pill.textContent = "Not yet";
      pill.className = "ocs__status-pill ocs__status-pill--neutral";
      ["best_score", "best_duration_s", "attempts"].forEach((f) => { row.querySelector(`[data-field="${f}"]`).textContent = "—"; });
    });
  }

  function fill(progress) {
    resetRows();
    const byModule = new Map((progress.modules || []).map((m) => [m.module, m]));
    document.querySelectorAll("tr[data-mission]").forEach((row) => {
      const m = byModule.get(row.dataset.mission);
      if (!m) return;
      const pill = row.querySelector('[data-field="status"]');
      pill.textContent = m.completed ? "Finished" : "Started";
      pill.className = "ocs__status-pill " + (m.completed ? "ocs__status-pill--good" : "ocs__status-pill--neutral");
      row.querySelector('[data-field="best_score"]').textContent = m.best_score ?? "—";
      row.querySelector('[data-field="best_duration_s"]').textContent = minutes(m.best_duration_s);
      row.querySelector('[data-field="attempts"]').textContent = m.attempts ?? "—";
    });
  }

  const intro = el("vp-meta").textContent;

  // Also when a sign-in ends while the page is open: nobody else sees the last person's scores.
  function showVrSignIn() {
    el("vp-modules").replaceChildren();
    el("vp-staff").hidden = true;
    el("vp-title").textContent = "My progress";
    el("vp-meta").textContent = intro;
    el("vp-assigned").hidden = true;
    el("vp-assigned").replaceChildren();
    el("vp-uid").value = "";
    // The header is filled in only when a page loads.
    const account = document.getElementById("loginArea");
    account?.replaceChildren("Login");
    account?.setAttribute("href", "{{ '/login' | relative_url }}");
    el("vp-message").hidden = true;
    // Loaded again, so that the header shows the name too.
    mountVrSignIn(el("vp-signin"), () => window.location.reload(), "Sign in with your OCS VR account, the same one you use in the game, to see your progress.");
  }

  let me = null; // the signed-in account

  async function load(uid, label) {
    el("vp-message").hidden = true;
    const res = await fetch(`${vrURI}/api/learners/${encodeURIComponent(uid)}/progress`, fetchOptions);
    if (res.status === 401) {
      showVrSignIn();
      return;
    }
    if (res.status === 403) {
      showMessage(uid === me?.uid
        ? "Guest accounts have no saved progress. Sign up for an account to keep your scores."
        : "Only teachers and admins can look up another student's progress.");
      return;
    }
    if (!res.ok) {
      showMessage(`The training API answered ${res.status}. Try again later.`);
      return;
    }
    const progress = await res.json();
    fill(progress);
    const s = progress.summary || {};
    el("vp-title").textContent = label;
    const count = (number, thing) => `${number} ${thing}${number === 1 ? "" : "s"}`;
    el("vp-meta").textContent = `${count(s.modules_completed ?? 0, "mission")} finished, ${count(s.sessions_completed ?? 0, "session")} completed.`;
  }

  async function myAssignments() {
    const res = await fetch(`${vrURI}/api/vr/assignments`, fetchOptions);
    if (!res.ok) throw Object.assign(new Error(`vr-backend answered ${res.status}`), { status: res.status });
    return res.json();
  }

  // Every mission the game has, as rows for fill(). Only for someone signed in: without results, a list of
  // missions that all say "Not yet" would look like somebody's.
  async function listMissions() {
    const res = await fetch(`${vrURI}/api/vr/missions`, fetchOptions);
    if (res.ok) el("vp-modules").replaceChildren(...missionCards((await res.json()).missions));
  }

  // The admin panel's Classes tab links here with ?learner=<uid>, to open that learner's progress. For anyone
  // but a teacher or an admin the page stays their own.
  const linkedLearner = new URLSearchParams(window.location.search).get("learner");

  async function start() {
    try {
      const idRes = await fetch(`${vrURI}/api/id`, fetchOptions);
      if (!idRes.ok) {
        showVrSignIn();
        return;
      }
      me = await idRes.json();
      const isStaff = Boolean(me.is_admin || me.is_teacher);
      await listMissions();
      el("vp-staff").hidden = !isStaff;
      if (linkedLearner && linkedLearner !== me.uid && isStaff) {
        el("vp-uid").value = linkedLearner;
        await load(linkedLearner, `Progress for ${linkedLearner}`);
        return;
      }
      showAssigned(el("vp-assigned"), myAssignments);
      await load(me.uid, "My progress");
    } catch (err) {
      showMessage("Can't reach the training API right now.");
    }
  }

  el("vp-lookup").addEventListener("submit", async (event) => {
    event.preventDefault();
    const uid = el("vp-uid").value.trim();
    if (!uid) return;
    el("vp-assigned").hidden = true;
    await load(uid, `Progress for ${uid}`);
  });

  start();
</script>
