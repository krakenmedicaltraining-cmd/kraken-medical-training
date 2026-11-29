"use strict";

(() => {
  const $ = selector => document.querySelector(selector);
  const escape = value => escapeHtml(String(value ?? ""));

  function formatCertificateDate(value) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function renderStudyCalendar(items) {
    const dates = new Set();

    items.forEach(item => {
      if (item.last_opened_at) dates.add(item.last_opened_at.slice(0, 10));
      if (item.completed_at) dates.add(item.completed_at.slice(0, 10));
    });

    const now = new Date();
    const days = [];

    for (let index = 27; index >= 0; index -= 1) {
      const date = new Date(now);
      date.setDate(now.getDate() - index);
      const key = date.toISOString().slice(0, 10);

      days.push(`
        <span class="study-day ${dates.has(key) ? "active" : ""}" title="${key}">
          ${date.getDate()}
        </span>
      `);
    }

    $("#studyCalendar").innerHTML = days.join("");

    let streak = 0;
    const cursor = new Date(now);

    while (dates.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    $("#streakText").textContent = streak
      ? `Current learning streak: ${streak} day${streak === 1 ? "" : "s"}`
      : "Open a course today to begin a learning streak.";
  }

  async function getClassroomCertificates(userId, internal=false) {
    const {data,error}=await supabaseClient.from("training_classroom_certificates")
      .select("id,course_id,course_title,learner_name,certificate_code,issued_at,expires_at,revoked,is_internal")
      .eq("learner_id",userId).eq("is_internal",internal).or("revoked.is.null,revoked.eq.false");
    if(error) throw error;
    return (data||[]).map(c=>({...c,classroom:true}));
  }

  function renderCertificates(certificates, profile) {
    const list = $("#certificateList");
    const count = $("#certificateCount");

    if (count) count.textContent = certificates.filter(c=>!c.is_internal).length;

    if (!certificates.length) {
      list.innerHTML = `
        <div class="mission-empty-card">
          <span>📜</span>
          <div>
            <strong>No certificates yet</strong>
            <p>Complete an eligible course to earn your first certificate.</p>
          </div>
        </div>
      `;
      return;
    }

    list.innerHTML = certificates.map(certificate => {
      const title = certificate.course_title || certificate.course_id || "Completed course";
      const learner = certificate.learner_name || profile?.display_name || "Learner";
      const score = certificate.classroom ? "Practical pass" : certificate.final_score == null ? "Course passed" : certificate.final_score + "%";
      const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const status = certificate.is_internal ? "TEST — NOT VALID" : certificate.classroom ? (certificate.revoked ? "Revoked — not valid" : certificate.expires_at && certificate.expires_at < today ? "Expired" : "Valid") : "Completed";
      const code = certificate.certificate_code || certificate.id || "Certificate";
      const issued = formatCertificateDate(certificate.issued_at);
      const href = certificate.classroom ? `certificate.html?classroom=${encodeURIComponent(certificate.id)}` : `certificate.html?course=${encodeURIComponent(certificate.course_id)}`;

      return `
        <article class="mission-certificate-card">
          <div class="mission-certificate-preview">
            <span class="mission-certificate-earned">${escape(status)}</span>

            <div class="mission-certificate-brand">
              <img src="assets/kraken-medical-logo.png" alt="">
              <span>
                <strong>KRAKEN</strong>
                <small>MEDICAL TRAINING</small>
              </span>
            </div>

            <div class="mission-certificate-copy">
              <small>CERTIFICATE OF COMPLETION</small>
              <strong>${escape(learner)}</strong>
              <span>has successfully completed</span>
              <h3>${escape(title)}</h3>
            </div>

            <div class="mission-certificate-preview-footer">
              <span>${escape(issued)}</span>
              <b>KMT</b>
              <span>${escape(score)}</span>
            </div>
          </div>

          <div class="mission-certificate-details">
            <div class="mission-certificate-heading">
              <div>
                <span class="eyebrow">${certificate.is_internal ? "INTERNAL TEST — NOT A VALID QUALIFICATION" : certificate.classroom ? "CLASSROOM & PRACTICAL" : "ONLINE COURSE CERTIFICATE"}</span>
                <h3>${escape(title)}</h3>
              </div>
              <span class="mission-certificate-score">${escape(score)}</span>
            </div>

            <div class="mission-certificate-meta">
              <span>Issued ${escape(issued)}</span>
              ${certificate.classroom ? `<span>${certificate.expires_at ? "Expires "+escape(formatCertificateDate(certificate.expires_at)) : "No expiry"}</span>` : ""}
              <span class="mission-certificate-code" title="${escape(code)}">${escape(code)}</span>
            </div>

            <div class="mission-certificate-actions">
              <a class="mission-certificate-view" href="${href}">View certificate</a>
              <button
                class="mission-certificate-copy-button"
                type="button"
                data-certificate-code="${escape(code)}"
                title="Copy certificate code"
              >Copy code</button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    list.querySelectorAll("[data-certificate-code]").forEach(button => {
      button.addEventListener("click", async () => {
        const original = button.textContent;
        try {
          await navigator.clipboard.writeText(button.dataset.certificateCode || "");
          button.textContent = "Copied ✓";
        } catch {
          button.textContent = "Copy failed";
        }
        setTimeout(() => button.textContent = original, 1200);
      });
    });
  }

  function achievementDetail(item) {
    const root = $("#achievementDetailRoot");
    const earned = Boolean(item.earned);

    root.innerHTML = `
      <div class="achievement-detail-backdrop">
        <article class="achievement-detail">
          <span class="achievement-icon">${escape(item.icon || "🏅")}</span>
          <small>${earned ? "ACHIEVEMENT EARNED" : "LOCKED ACHIEVEMENT"}</small>
          <h2>${escape(item.name)}</h2>
          <p>${escape(item.description || "")}</p>
          <p><strong>How to unlock:</strong><br>${escape(item.unlock_text || "")}</p>
          <div class="achievement-progress">
            <span style="width:${Math.max(0, Math.min(100, Number(item.progress_percent || 0)))}%"></span>
          </div>
          <p>${earned
            ? `Earned ${new Date(item.awarded_at).toLocaleDateString()}`
            : `${Number(item.current_value || 0)} of ${Number(item.target_value || 1)}`}</p>
          <div class="achievement-detail-actions">
            <button class="button" id="closeAchievementDetail">Close</button>
          </div>
        </article>
      </div>
    `;

    $("#closeAchievementDetail").onclick = () => root.innerHTML = "";
  }

  async function renderAchievements() {
    await window.KrakenAchievements.evaluate();
    const catalogue = await window.KrakenAchievements.getCatalogue();

    $("#achievementCabinet").innerHTML = catalogue.length
      ? catalogue.map(item => `
          <button class="achievement-card ${item.earned ? "earned" : "locked"}"
            data-achievement-id="${escape(item.id)}" type="button">
            <span class="achievement-icon">${escape(item.icon || "🏅")}</span>
            <small>${item.earned ? "EARNED" : "LOCKED"}</small>
            <h3>${escape(item.name)}</h3>
            <p>${escape(item.unlock_text || item.description || "")}</p>
            <div class="achievement-progress">
              <span style="width:${Math.max(0, Math.min(100, Number(item.progress_percent || 0)))}%"></span>
            </div>
            <small>${item.earned
              ? `Earned ${new Date(item.awarded_at).toLocaleDateString()}`
              : `${Number(item.current_value || 0)} of ${Number(item.target_value || 1)}`}</small>
          </button>
        `).join("")
      : `<div class="empty-panel">No achievements are active yet.</div>`;

    document.querySelectorAll("[data-achievement-id]").forEach(button => {
      button.onclick = () => {
        const item = catalogue.find(entry => entry.id === button.dataset.achievementId);
        if (item) achievementDetail(item);
      };
    });

    await window.KrakenAchievements.showNextPopup();
  }

  // Show each paid course once, even if multiple purchases or bundles grant access.
  async function renderPurchasedCourses(userId, progressItems) {
    const mount = $("#purchasedCourses");
    if (!mount) return;
    try {
      // An enrolment or grant alone is not proof of a current paid entitlement.
      const [individual, grants, collectionPurchases] = await Promise.all([
        supabaseClient.from("course_enrollments")
          .select("course_id,access_status,revoked_at")
          .eq("learner_id", userId).eq("access_status", "active")
          .is("revoked_at", null),
        supabaseClient.from("collection_enrollment_grants")
          .select("course_id,collection_purchase_id").eq("learner_id", userId),
        supabaseClient.from("collection_purchases")
          .select("id").eq("learner_id", userId).eq("status", "paid")
      ]);
      if (individual.error) throw individual.error;
      if (grants.error) throw grants.error;
      if (collectionPurchases.error) throw collectionPurchases.error;

      const paidCollectionIds = new Set(
        (collectionPurchases.data || []).map(row => row.id)
      );
      const ids = [...new Set([
        ...(individual.data || []).map(row => row.course_id),
        ...(grants.data || [])
          .filter(row => paidCollectionIds.has(row.collection_purchase_id))
          .map(row => row.course_id)
      ].filter(Boolean))];
      if (!ids.length) {
        mount.innerHTML = '<div class="empty-panel">No purchased courses yet. <a href="courses.html">Browse courses</a>.</div>';
        return;
      }
      const courses = await supabaseClient.from("courses")
        .select("id,title,icon").in("id", ids);
      if (courses.error) throw courses.error;
      const progressById = new Map();
      for (const item of progressItems) {
        if (!progressById.has(item.course_id) ||
            Number(item.percent || 0) > Number(progressById.get(item.course_id).percent || 0)) {
          progressById.set(item.course_id, item);
        }
      }
      mount.innerHTML = (courses.data || []).map(course => {
        const progress = progressById.get(course.id);
        const percent = progress?.completed ? 100 :
          Math.max(0, Math.min(100, Number(progress?.percent || 0)));
        const status = progress?.completed ? "Completed" :
          percent > 0 ? "Continue learning" : "Start course";
        return '<a class="card mission-course-card" href="course.html?id=' +
          encodeURIComponent(course.id) + '"><span class="card-icon">' +
          escape(course.icon || "K") + '</span><div class="mission-course-copy"><h3>' +
          escape(course.title) + '</h3><div class="progress-track"><span style="width:' +
          percent + '%"></span></div><strong>' + percent +
          '% complete · ' + status + '</strong></div></a>';
      }).join("") || '<div class="empty-panel">No purchased courses available.</div>';
    } catch (error) {
      console.warn("Purchased courses:", error);
      mount.textContent = "Unable to verify purchased courses. Please check account permissions.";
    }
  }

  async function load() {
    const session = await getCurrentSession();

    if (!session) {
      location.href = "student-login.html";
      return;
    }

    const [profile, items, certificates, announcements] = await Promise.all([
      ensureLearnerProfile(),
      getMyProgress(),
      getMyCertificates(),
      getActiveAnnouncements().catch(() => [])
    ]);

    if (announcements.length) {
      $("#announcementSection").hidden = false;
      $("#dashboardAnnouncements").innerHTML = announcements.map(item => `
        <article class="notice">
          <strong>${escape(item.title)}</strong>
          <p>${escape(item.message)}</p>
        </article>
      `).join("");
    }

    renderStudyCalendar(items);
    await renderPurchasedCourses(session.user.id, items);
    if (typeof renderKrakenMembership === "function") {
      renderKrakenMembership(session.user.id).catch(error => console.warn("Membership:", error));
    }
    if (typeof renderKrakenPurchaseHistory === "function") {
      renderKrakenPurchaseHistory(session.user.id).catch(error => console.warn("Purchase history:", error));
    }

    $("#welcome").textContent = `Welcome back, ${profile.display_name}`;
    $("#xp").textContent = profile.xp || 0;
    $("#level").textContent = `Level ${Math.floor((profile.xp || 0) / 500) + 1}`;
    const uniqueProgressMap = new Map();
    for (const item of items) {
      if (!item.course_id) continue;
      const previous = uniqueProgressMap.get(item.course_id);
      if (!previous || (item.completed && !previous.completed) ||
          (!previous.completed && Number(item.percent || 0) > Number(previous.percent || 0))) {
        uniqueProgressMap.set(item.course_id, item);
      }
    }
    const uniqueProgress = [...uniqueProgressMap.values()];
    $("#completed").textContent = uniqueProgress.filter(item => item.completed).length;
    $("#active").textContent = uniqueProgress.filter(item => !item.completed).length;

    $("#courses").innerHTML = uniqueProgress.length
      ? uniqueProgress.map(item => `
          <a class="card mission-course-card"
            href="course.html?id=${encodeURIComponent(item.course_id)}">
            <span class="card-icon">${escape(item.courses?.icon || "K")}</span>
            <div class="mission-course-copy">
              <h3>${escape(item.courses?.title || item.course_id)}</h3>
              <div class="progress-track">
                <span style="width:${item.percent || 0}%"></span>
              </div>
              <strong>${item.percent || 0}% complete</strong>
            </div>
          </a>
        `).join("")
      : `<div class="empty-panel">
          <h3>Start your first course</h3>
          <a class="button" href="courses.html">Browse courses</a>
        </div>`;

    let classroomCertificates=[];
    let classroomError=false;
    try { classroomCertificates=await getClassroomCertificates(session.user.id); }
    catch(error){ classroomError=true; console.warn("Classroom certificates:",error); }
    const baseCertificates=[...certificates,...classroomCertificates];
    const renderCombined=(tests=[])=>{
      renderCertificates([...baseCertificates,...tests].sort((a,b)=>new Date(b.issued_at)-new Date(a.issued_at)),profile);
      if(classroomError){const notice=document.createElement("p");notice.textContent="Unable to load classroom certificates. Please refresh or contact support.";$("#certificateList").append(notice);}
    };
    renderCombined();
    try {
      const admin=await supabaseClient.rpc("kraken_is_admin");
      if(!admin.error && admin.data===true){
        const list=$("#certificateList");
        const controls=document.createElement("div");
        controls.style.cssText="margin:12px 0;display:flex;align-items:center;gap:12px;flex-wrap:wrap";
        const label=document.createElement("label");
        const toggle=document.createElement("input");
        toggle.type="checkbox";
        label.append(toggle,document.createTextNode(" Show my internal test certificates (admin preview)"));
        const message=document.createElement("span");
        message.setAttribute("role","status");
        controls.append(label,message);
        list.before(controls);
        toggle.onchange=async()=>{
          toggle.disabled=true;
          try{
            if(toggle.checked){
              const tests=await getClassroomCertificates(session.user.id,true);
              renderCombined(tests);
              message.textContent=tests.length+" internal test certificate(s) — excluded from earned count.";
            }else{renderCombined();message.textContent="";}
          }catch(error){toggle.checked=false;renderCombined();message.textContent="Unable to load test certificates.";console.warn(error);}
          finally{toggle.disabled=false;}
        };
      }
    }catch(error){console.warn("Admin certificate preview:",error);}
    await renderAchievements();
  }

  $("#logout").onclick = async () => {
    await supabaseClient.auth.signOut();
    location.href = "index.html";
  };

  load().catch(error => {
    console.error(error);
    $("#courses").textContent = error.message;
  });
})();