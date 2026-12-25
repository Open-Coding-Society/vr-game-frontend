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
  import { baseurl, pythonURI, javaURI, fetchOptions, springEnabled } from '{{site.baseurl}}/assets/js/api/config.js';
  import { createBackends } from '{{site.baseurl}}/assets/js/login/backend.js';
  // A namespace, because a browser may still hold the older file, without showSignedOut, just after a deploy.
  import * as navbarLogin from '{{site.baseurl}}/assets/js/login/navbar-login.js';
  import { mountVrSignIn } from '{{site.baseurl}}/assets/js/projects/capstone/ocsvr-backend.js';
  import { showAssigned } from '{{site.baseurl}}/assets/js/projects/ocsvr/assigned.js';
  import { missionCards } from '{{site.baseurl}}/assets/js/projects/ocsvr/mission-cards.js';

  const { flask } = createBackends({ pythonURI, javaURI, fetchOptions, springEnabled });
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
    navbarLogin.showSignedOut?.(el("loginArea"), baseurl);
    el("vp-message").hidden = true;
    // Loaded again, so that the header shows the name too.
    mountVrSignIn(el("vp-signin"), () => window.location.reload(), "Sign in with your OCS VR account, the same one you use in the game, to see your progress.");
  }

  let me = null; // the signed-in account

  async function load(uid, label) {
    el("vp-message").hidden = true;
    let progress;
    try {
      progress = await flask.request(`/api/learners/${encodeURIComponent(uid)}/progress`);
    } catch (error) {
      if (error.status === 401) {
        showVrSignIn();
      } else if (error.status === 403) {
        showMessage(uid === me?.uid
          ? "Guest accounts have no saved progress. Sign up for an account to keep your scores."
          : "Only teachers and admins can look up another student's progress.");
      } else {
        console.warn("OCS VR: could not load the progress", error);
        showMessage(error.status ? `The training API answered ${error.status}. Try again later.` : "Can't reach the training API right now.");
      }
      return;
    }
    fill(progress);
    const s = progress.summary || {};
    el("vp-title").textContent = label;
    const count = (number, thing) => `${number} ${thing}${number === 1 ? "" : "s"}`;
    el("vp-meta").textContent = `${count(s.modules_completed ?? 0, "mission")} finished, ${count(s.sessions_completed ?? 0, "session")} completed.`;
  }

  // Every mission the game has, as rows for fill(). Only for someone signed in: without results, a list of
  // missions that all say "Not yet" would look like somebody's.
  async function listMissions() {
    try {
      const { missions } = await flask.request("/api/vr/missions");
      el("vp-modules").replaceChildren(...missionCards(missions));
    } catch (error) {
      if (error.status === 401 || error.status === 403) return; // the progress request says why
      console.warn("OCS VR: could not load the missions", error);
      const text = document.createElement("p");
      text.className = "ocs__text";
      text.textContent = "Can't load the list of missions right now. Reload the page to try again.";
      el("vp-modules").replaceChildren(text);
    }
  }

  // The admin panel's Classes tab links here with ?learner=<uid>, to open that learner's progress. For anyone
  // but a teacher or an admin the page stays their own.
  const linkedLearner = new URLSearchParams(window.location.search).get("learner");

  async function start() {
    try {
      me = await flask.request("/api/id");
    } catch (error) {
      if (error.status) showVrSignIn();
      else showMessage("Can't reach the training API right now.");
      return;
    }
    const isStaff = Boolean(me.is_admin || me.is_teacher);
    await listMissions();
    el("vp-staff").hidden = !isStaff;
    if (linkedLearner && linkedLearner !== me.uid && isStaff) {
      el("vp-uid").value = linkedLearner;
      await load(linkedLearner, `Progress for ${linkedLearner}`);
      return;
    }
    showAssigned(el("vp-assigned"), () => flask.request("/api/vr/assignments"));
    await load(me.uid, "My progress");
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
