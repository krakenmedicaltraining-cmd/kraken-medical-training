"use strict";

(() => {
  const $ = selector => document.querySelector(selector);
  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    }[c]));

  let items = [];

  function packageUrl(item) {
    return `instructor-package.html?id=${encodeURIComponent(item.id)}`;
  }

  function render() {
    const q = $("#packageSearch").value.trim().toLowerCase();
    const category = $("#packageCategory").value;

    const filtered = items.filter(item => {
      const text = `${item.title} ${item.subtitle} ${item.description} ${item.category} ${item.target_audience}`.toLowerCase();
      return text.includes(q) && (!category || item.category === category);
    });

    $("#packageCount").textContent = filtered.length + (filtered.length === 1 ? " package" : " packages");
    $("#packageGrid").innerHTML = filtered.length
      ? filtered.map(item => {
          const image = String(item.cover_image_url || "").trim();
          const art = image ? `<img class="it-cover" src="${esc(image)}" alt="" loading="lazy">` : "";

          return `
            <article class="it-package">
              <a class="it-package-art" href="${packageUrl(item)}" aria-label="${esc(item.title)}"><div class="it-placeholder" aria-hidden="true"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5M8 21h8M7 8h10M7 12h6"/></svg><strong>INSTRUCTOR PACKAGE</strong><small>KRAKEN MEDICAL TRAINING</small></div>${art}</a>
              <div class="it-package-body"><small class="it-category">${esc(item.category || "Instructor package")}</small><h3>${esc(item.title)}</h3>
                <p>${esc(item.subtitle || item.description || "Instructor package")}</p>

                <div class="it-meta">
                  ${item.estimated_minutes ? `<span>${Number(item.estimated_minutes)} min</span>` : ""}
                  ${item.target_audience ? `<span>${esc(item.target_audience)}</span>` : ""}
                  <span>${Number(item.resource_count || 0)} resources</span>
                </div>

                <a class="it-button" href="${packageUrl(item)}">View package</a>
              </div>
            </article>
          `;
        }).join("")
      : `<div class="it-empty">No packages match this search.</div>`;
    $("#packageGrid").querySelectorAll(".it-cover").forEach(img=>{const fallback=()=>img.remove();img.addEventListener("error",fallback,{once:true});if(img.complete&&!img.naturalWidth)fallback();});
  }

  async function load() {
    const result = await supabaseClient
      .from("instructor_packages")
      .select("*")
      .eq("status", "published")
      .order("sort_order")
      .order("updated_at", { ascending:false });

    if (result.error) throw result.error;

    items = result.data || [];

    const categories = [...new Set(items.map(x => x.category).filter(Boolean))].sort();

    $("#packageCategory").innerHTML =
      `<option value="">All categories</option>` +
      categories.map(category =>
        `<option value="${esc(category)}">${esc(category)}</option>`
      ).join("");

    render();
  }

  $("#packageSearch").addEventListener("input", render);
  $("#packageCategory").addEventListener("change", render);

  $("#packageReset").addEventListener("click",()=>{$("#packageSearch").value="";$("#packageCategory").value="";render();});
  load().catch(error => {
    console.error(error);
    $("#packageGrid").innerHTML = `<div class="it-empty">${esc(error.message)}</div>`;
  });
})();
