---
layout: opencs
title: Admin Panel
description: Run your OCS VR classes, and manage accounts, course sections and personas.
permalink: /admin/
full_width: true
search_exclude: true
---

<!-- markdownlint-capture -->
<!-- markdownlint-disable MD033 -->
{::nomarkdown}
<div class="ocsvr-admin ocs__container ocs__container--fill ocs__stack">
  <h2 class="ocs__section-title ocs__section-title--page" aria-level="1">Admin panel</h2>
  <div class="ocs__stack" data-admin><p class="ocs__text">Loading…</p></div>
  <noscript><p>The admin panel needs JavaScript.</p></noscript>
</div>

<script type="module">
  import { baseurl, pythonURI, javaURI, fetchOptions, springEnabled } from '{{ site.baseurl }}/assets/js/api/config.js';
  import { createBackends } from '{{ site.baseurl }}/assets/js/login/backend.js';
  // A namespace, because a browser may still hold the older file, without showSignedOut, just after a deploy.
  import * as navbarLogin from '{{ site.baseurl }}/assets/js/login/navbar-login.js';
  import { startAdminPage } from '{{ site.baseurl }}/assets/js/projects/ocsvr/admin-page.js';

  const backends = createBackends({ pythonURI, javaURI, fetchOptions, springEnabled });
  startAdminPage({
    root: document.querySelector('[data-admin]'), flask: backends.flask, baseurl,
    onSignedOut: () => navbarLogin.showSignedOut?.(document.getElementById('loginArea'), baseurl),
  });
</script>
{:/}
<!-- markdownlint-restore -->
