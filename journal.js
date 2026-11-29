"use strict";

(() => {
  const $ = selector => document.querySelector(selector);

  const escapeHtml = value =>
    String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character]));

  let items = [];

  const typeLabels = {
    article: "Article",
    video: "Video",
    podcast: "Podcast",
    download: "Download",
    news: "News",
    event: "Event",
    case_study: "Case study"
  };

  function itemUrl(item) {
    return `journal-item.html?slug=${encodeURIComponent(item.slug)}`;
  }

  function cover(item) {
    return `<div class="kj-cover"><div class="kj-placeholder" aria-hidden="true"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg><strong>KRAKEN NEWS</strong><small>MEDICAL TRAINING</small></div>${item.cover_image_url ? `<img src="${escapeHtml(item.cover_image_url)}" alt="" loading="lazy">` : ""}</div>`;
  }
  function checkCovers(root) {
    root.querySelectorAll(".kj-cover img").forEach(img=>{const fallback=()=>img.remove();img.addEventListener("error",fallback,{once:true});if(img.complete&&!img.naturalWidth)fallback();});
  }
  function itemCard(item) {
    return `
      <article class="journal-card">
        ${cover(item)}

        <div class="journal-copy">
          <span class="type-badge">
            ${escapeHtml(
              typeLabels[item.content_type] || item.content_type
            )}
          </span>

          <span
            class="j-eyebrow"
            style="display:block;margin-top:10px"
          >
            ${escapeHtml(item.category)}
          </span>

          <h3>${escapeHtml(item.title)}</h3>

          <p>${escapeHtml(item.excerpt || "")}</p>

          <div class="journal-meta">
            <span>${escapeHtml(item.author)}</span>
            <span>·</span>
            <span>
              ${Number(item.reading_time_minutes || 5)} min
            </span>
          </div>

          <p>
            <a class="read-link" href="${itemUrl(item)}">
              Open
            </a>
          </p>
        </div>
      </article>
    `;
  }

  function renderFeaturedItem() {
    const item = items.find(entry => entry.featured);

    if (!item) {
      $("#featuredSection").hidden = true;
      return;
    }

    $("#featuredSection").hidden = false;

    $("#featuredItem").innerHTML = `
      ${cover(item)}

      <div class="featured-copy">
        <span class="type-badge">
          ${escapeHtml(
            typeLabels[item.content_type] || item.content_type
          )}
        </span>

        <span
          class="j-eyebrow"
          style="display:block;margin-top:12px"
        >
          Featured · ${escapeHtml(item.category)}
        </span>

        <h2>${escapeHtml(item.title)}</h2>

        <p>${escapeHtml(item.excerpt || "")}</p>

        <p>
          <a class="read-link" href="${itemUrl(item)}">
            Open featured content
          </a>
        </p>
      </div>
    `;
    checkCovers($("#featuredItem"));
  }

  function renderItems() {
    const searchText =
      $("#journalSearch").value.trim().toLowerCase();

    const selectedType = $("#journalType").value;
    const selectedCategory = $("#journalCategory").value;

    const filteredItems = items.filter(item => {
      const searchableText =
        `${item.title} ${item.excerpt} ${item.category}`
          .toLowerCase();

      const matchesSearch =
        searchableText.includes(searchText);

      const matchesType =
        !selectedType ||
        item.content_type === selectedType;

      const matchesCategory =
        !selectedCategory ||
        item.category === selectedCategory;

      return (
        matchesSearch &&
        matchesType &&
        matchesCategory
      );
    });

    $("#journalCount").textContent = filteredItems.length + (filteredItems.length === 1 ? " item" : " items");
    $("#journalGrid").innerHTML = filteredItems.length
      ? filteredItems.map(itemCard).join("")
      : `<div class="j-empty">No matching content.</div>`;
    checkCovers($("#journalGrid"));
  }

  async function loadJournalItems() {
    const result = await supabaseClient
      .from("journal_items")
      .select("*")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false });

    if (result.error) {
      throw result.error;
    }

    items = result.data || [];

    const categories = [
      ...new Set(
        items
          .map(item => item.category)
          .filter(Boolean)
      )
    ];

    $("#journalCategory").innerHTML =
      `<option value="">All categories</option>` +
      categories
        .map(category => `
          <option value="${escapeHtml(category)}">
            ${escapeHtml(category)}
          </option>
        `)
        .join("");

    renderFeaturedItem();
    renderItems();
  }

  async function showJournalAdminButton() {
    const button = $("#journalAdminButton");

    if (!button) {
      return;
    }

    button.hidden = true;

    try {
      const sessionResult =
        await supabaseClient.auth.getSession();

      if (sessionResult.error) {
        console.error(
          "Could not read the Journal session:",
          sessionResult.error
        );
        return;
      }

      const session = sessionResult.data.session;

      if (!session) {
        return;
      }

      const adminResult = await supabaseClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (adminResult.error) {
        console.error(
          "Could not check Journal administrator access:",
          adminResult.error
        );
        return;
      }

      button.hidden = !adminResult.data;
    } catch (error) {
      console.error(
        "Journal administrator button failed:",
        error
      );

      button.hidden = true;
    }
  }

  $("#journalSearch")
    .addEventListener("input", renderItems);

  $("#journalType")
    .addEventListener("change", renderItems);

  $("#journalCategory")
    .addEventListener("change", renderItems);

  $("#journalReset").addEventListener("click",()=>{$("#journalSearch").value="";$("#journalType").value="";$("#journalCategory").value="";renderItems();});
  Promise.all([
    loadJournalItems(),
    showJournalAdminButton()
  ]).catch(error => {
    console.error(error);

    $("#journalGrid").innerHTML = `
      <div class="j-empty">
        ${escapeHtml(error.message)}
      </div>
    `;
  });
})();
