---
layout: opencs
title: Admin Panel
description: Manage OCS VR accounts, course sections and personas.
permalink: /admin/
full_width: true
search_exclude: true
---

<!-- markdownlint-capture -->
<!-- markdownlint-disable MD033 -->
{::nomarkdown}
<div class="ocsvr-admin ocs__container ocs__container--fill ocs__stack">
  <h2 class="ocs__section-title ocs__section-title--page" aria-level="1">Admin panel</h2>
  <div class="ocs__stack" data-admin></div>
  <noscript><p>The admin panel needs JavaScript.</p></noscript>
</div>

<script type="module">
  import { baseurl, pythonURI, javaURI, fetchOptions, springEnabled } from '{{ site.baseurl }}/assets/js/api/config.js';
  import { createBackends } from '{{ site.baseurl }}/assets/js/login/backend.js';
  import { createSession } from '{{ site.baseurl }}/assets/js/login/session.js';
  import { startAdminPage } from '{{ site.baseurl }}/assets/js/projects/ocsvr/admin-page.js';

  const backends = createBackends({ pythonURI, javaURI, fetchOptions, springEnabled });
  startAdminPage({
    root: document.querySelector('[data-admin]'),
    session: createSession(backends), flask: backends.flask, baseurl,
  });
</script>
{:/}
<!-- markdownlint-restore -->
