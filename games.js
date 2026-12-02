"use strict";
function simulationImageUrl(value){try{const u=new URL(String(value||"").trim());if(u.protocol!=="https:")return "";if(u.hostname==="drive.google.com"){const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get("id");if(!id||! /^[\w-]+$/.test(id))return "";const out=new URL("https://drive.google.com/thumbnail");out.searchParams.set("id",id);out.searchParams.set("sz","w1600");if(u.searchParams.has("resourcekey"))out.searchParams.set("resourcekey",u.searchParams.get("resourcekey"));return out.href}return u.href}catch{return ""}}

(() => {
  const $ = selector => document.querySelector(selector);
  const escape = value => escapeHtml(String(value ?? ""));
  let simulations = [];
  let activeCategory = ""; let recent=[], popularity=[], owned=new Set(), allowed=new Set();
  let loadWarning = ""; const favourites=new Set(); let favReady=false;

  const normaliseUrl = url => String(url || "").trim();
  const lessonArray = c => Array.isArray(c.lessons) ? c.lessons : [];
  const blockArray = c => Array.isArray(c.content_blocks) ? c.content_blocks : [];

  function mins(value, fallback=10) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  function isSim(block) {
    return ["unity","simulation","game","itch","itchio","webgl"]
      .includes(String(block?.type || "").toLowerCase());
  }

  function simUrl(block) {
    return normaliseUrl(block?.url || block?.simulation_url || block?.game_url || block?.embed_url);
  }

  function fromBlock(block, course, key) {
    const url = simUrl(block);
    if (!isSim(block) || !url) return null;
    if (block.show_in_sim_library === false || block.show_in_library === false) return null;

    return {
      key,
      course_id: course.id,
      course_title: course.title,
      category: block.simulation_category || block.game_category || block.category || course.category || "Clinical",
      title: block.simulation_title || block.game_title || block.title || `${course.title} simulation`,
      description: block.simulation_description || block.game_description || block.description || block.caption || "",
      url,
      thumbnail: normaliseUrl(
        block.simulation_thumbnail_url || block.game_thumbnail_url || block.thumbnail_url || block.thumbnail || ""
      ),
      difficulty: block.simulation_difficulty || block.difficulty || course.difficulty || "All levels",
      minutes: mins(block.simulation_minutes || block.minutes || block.estimated_minutes, 10),
      quality: 3
    };
  }

  function legacyCourse(course) {
    if (!course.simulation_enabled || !normaliseUrl(course.simulation_url)) return [];
    return [{
      key:`course-${course.id}`,
      course_id:course.id,
      course_title:course.title,
      category:course.simulation_category || course.category || "Clinical",
      title:course.simulation_title || `${course.title} simulation`,
      description:course.simulation_description || "",
      url:normaliseUrl(course.simulation_url),
      thumbnail:normaliseUrl(course.simulation_thumbnail_url || ""),
      difficulty:course.simulation_difficulty || course.difficulty || "All levels",
      minutes:mins(course.simulation_minutes,10),
      quality:1
    }];
  }

  function embedded(course) {
    const output = [];

    lessonArray(course).forEach((lesson, li) => {
      (Array.isArray(lesson.blocks) ? lesson.blocks : []).forEach((block, bi) => {
        const item = fromBlock(block, course, `embedded-${course.id}-${li}-${bi}`);
        if (item) output.push(item);
      });
    });

    blockArray(course).forEach((block, bi) => {
      const item = fromBlock(block, course, `course-block-${course.id}-${bi}`);
      if (item) output.push(item);
    });

    return output;
  }

  async function lessonTable(courses) {
    const ids = courses.map(c => c.id);
    if (!ids.length) return [];

    const result = await supabaseClient.from("course_lessons").select("*").in("course_id", ids);
    if (result.error) {
      console.warn("course_lessons could not be read:", result.error);
      return [];
    }

    const map = new Map(courses.map(c => [String(c.id), c]));
    const output = [];

    (result.data || []).forEach((lesson, li) => {
      const course = map.get(String(lesson.course_id));
      if (!course) return;

      const blocks = Array.isArray(lesson.blocks) ? lesson.blocks : [];

      blocks.forEach((block, bi) => {
        const item = fromBlock(block, course, `lesson-block-${lesson.id || li}-${bi}`);
        if (item) output.push(item);
      });

      /* Old courses remain compatible. The richer block wins during deduplication. */
      const url = normaliseUrl(lesson.simulation_url || lesson.unity_url || lesson.game_url);
      if (url) {
        output.push({
          key:`legacy-${lesson.id || li}`,
          course_id:course.id,
          course_title:course.title,
          category:course.category || "Clinical",
          title:lesson.title ? `${lesson.title} simulation` : `${course.title} simulation`,
          description:"",
          url,
          thumbnail:"",
          difficulty:course.difficulty || "All levels",
          minutes:mins(lesson.estimated_minutes,10),
          quality:1
        });
      }
    });

    return output;
  }

  function deduplicate(items) {
    const map = new Map();

    items.forEach(item => {
      const key = `${item.course_id}|${normaliseUrl(item.url)}`;
      const current = map.get(key);
      if (!current || Number(item.quality || 0) > Number(current.quality || 0)) {
        map.set(key, item);
      }
    });

    return [...map.values()];
  }

  function buildFilters() {
    const categories = [...new Set(simulations.map(i => i.category).filter(Boolean))].sort();

    $("#simulationFilters").innerHTML = [
      `<button class="simulation-filter active" aria-pressed="true" data-category="">All</button>`,
      ...categories.map(category =>
        `<button class="simulation-filter" aria-pressed="false" data-category="${escape(category)}">${escape(category)}</button>`
      )
    ].join("");

    document.querySelectorAll(".simulation-filter").forEach(button => {
      button.onclick = () => {
        activeCategory = button.dataset.category || "";
        document.querySelectorAll(".simulation-filter").forEach(item =>
          {item.classList.toggle("active", item === button);item.setAttribute("aria-pressed",String(item===button));}
        );
        render();
      };
    });
  }

  function card(item) {
    const description = String(item.description || "").trim() ||
      "Enter this interactive scenario and put your clinical decision-making to the test.";

    const art = simulationImageUrl(item.thumbnail) ? `<img class="ks-image" src="${escape(simulationImageUrl(item.thumbnail))}" alt="" loading="lazy">` : "";
    return `
      <article class="card simulation-card">
        <div class="simulation-art"><div class="ks-placeholder" aria-hidden="true"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="6" width="18" height="12" rx="4"/><path d="M7 12h6M10 9v6M16 10h1M18 14h1"/></svg><strong>KRAKEN SIM</strong><small>INTERACTIVE SCENARIO</small></div>${art}${item.standalone&&favReady?`<button type="button" class="ks-star ${favourites.has(item.id)?"saved":""}" data-fav="${escape(item.id)}" aria-label="${favourites.has(item.id)?"Remove favourite":"Save favourite"}" aria-pressed="${favourites.has(item.id)}">${favourites.has(item.id)?"★":"☆"}</button>`:""}</div>
        <div class="simulation-copy">${item.featured?`<span class="ks-featured">FEATURED SIMULATION</span>`:""}<h3>${escape(item.title)}</h3>
          <div class="simulation-meta">
            <span>${escape(item.category)}</span>
            <span>${escape(item.difficulty)}</span>
            <span>${Number(item.minutes || 10)} min</span>${item.standalone?`<span>${owned.has(item.id)?"Purchased":allowed.has(item.id)&&item.access_type!=="free"?"Access included":item.access_type==="paid"?"£"+(item.price_pence/100).toFixed(2):item.access_type==="members_only"?"Members only":"Free"}</span>`:""}
          </div>

          <p class="simulation-description">${escape(description)}</p>

          <a class="button simulation-launch"
             href="${item.standalone ? "simulation.html?id="+encodeURIComponent(item.id) : "course.html?id="+encodeURIComponent(item.course_id)}"
             >
            ${item.standalone ? (allowed.has(item.id)?"Open simulation":"View simulation") : "View related course"}
          </a>

          ${item.standalone ? "" : `<div class="simulation-course-link">
            <span>PART OF</span>
            <a href="course.html?id=${encodeURIComponent(item.course_id)}">
              ${escape(item.course_title)} →
            </a>
          </div>`}
        </div>
      </article>`;
  }

  function render() {
    const search = $("#simulationSearch").value.trim().toLowerCase();

    const filtered = simulations.filter(item => {
      const haystack = [item.title,item.course_title,item.category,item.description,item.difficulty]
        .join(" ").toLowerCase();

      const difficulty=$("#difficultyFilter").value, access=$("#accessFilter").value, duration=$("#durationFilter").value;
      return (!activeCategory || item.category === activeCategory) && haystack.includes(search) && (!difficulty||item.difficulty===difficulty) && (!access||(item.standalone&&item.access_type===access)) && (!duration||Number(item.minutes)<=Number(duration));
    });

    renderDiscovery();
    $("#simulationCount").textContent = filtered.length + (filtered.length === 1 ? " simulation" : " simulations");
    $("#games").innerHTML = filtered.length
      ? filtered.map(card).join("")
      : `<div class="empty-panel">${escape(loadWarning || "No simulations match this search.")}</div>`;

    $("#games").querySelectorAll(".ks-image").forEach(img=>{const fallback=()=>img.remove();img.addEventListener("error",fallback,{once:true});if(img.complete&&!img.naturalWidth)fallback();});
    document.querySelectorAll("[data-launch-simulation]").forEach(link => {
      link.addEventListener("click", () => {
        if (window.KrakenAchievements) {
          window.KrakenAchievements.recordSimulationLaunch(link.dataset.launchSimulation);
        }
      });
    });
  }

  function renderDiscovery(){
    const root=$("#discovery");root.replaceChildren();
    if(activeCategory||$("#simulationSearch").value.trim()||["difficultyFilter","accessFilter","durationFilter"].some(id=>$("#"+id).value))return;
    const standalone=simulations.filter(x=>x.standalone), map=new Map(standalone.map(x=>[x.id,x]));
    const sections=[["Featured simulations",standalone.filter(x=>x.featured)],["Continue playing",recent.map(x=>map.get(x)).filter(Boolean)],["My simulations",standalone.filter(x=>owned.has(x.id)||favourites.has(x.id))],["Popular simulations",popularity.map(x=>map.get(x)).filter(Boolean)],["Recently added",[...standalone].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))]];
    for(const [title,items] of sections){if(!items.length)continue;const section=document.createElement("section");section.className="ks-discovery-section";const heading=document.createElement("h2");heading.textContent=title;section.append(heading);const list=document.createElement("div");list.className="ks-discovery-list";for(const item of items.slice(0,6)){const a=document.createElement("a");a.href="simulation.html?id="+encodeURIComponent(item.id);const art=document.createElement("div");art.className="ks-discovery-art";art.textContent="KRAKEN SIM";const url=simulationImageUrl(item.thumbnail);if(url){const img=document.createElement("img");img.src=url;img.alt="";img.loading="lazy";img.onerror=()=>img.remove();art.append(img)}const name=document.createElement("strong");name.textContent=item.title;const meta=document.createElement("small");meta.textContent=owned.has(item.id)?"Purchased":allowed.has(item.id)&&item.access_type!=="free"?"Access included":item.access_type==="paid"?"£"+(item.price_pence/100).toFixed(2):item.access_type==="members_only"?"Members only":"Free";a.append(art,name,meta);list.append(a)}section.append(list);root.append(section)}
  }
  async function load() {
    const results = await Promise.allSettled([
      (async()=>{const courses=await getPublicCoursesOnline();return deduplicate([...courses.flatMap(course=>[...legacyCourse(course),...embedded(course)]),...await lessonTable(courses)])})(),
      (async()=>{const result=await supabaseClient.from("simulations").select("id,title,summary,description,objectives,instructions,thumbnail,screenshots,category,difficulty,minutes,orientation,status,featured,created_at,game_width,game_height,access_type,price_pence,currency").eq("status","published");if(result.error)throw result.error;return (result.data||[]).sort((a,b)=>Number(b.featured)-Number(a.featured)||String(b.created_at).localeCompare(String(a.created_at))).map(x=>({...x,standalone:true,key:x.id,description:x.summary||x.description}))})()
    ]);
    simulations=results.flatMap(x=>x.status==="fulfilled"?x.value:[]).sort((a,b)=>Number(!!b.featured)-Number(!!a.featured));
    if(results[1].status==="rejected"){const e=results[1].reason;console.error(e);loadWarning="Standalone simulations could not load: "+(e.message||String(e));}
    else if(!results[1].value.length)loadWarning="No published standalone simulations returned by the database.";
    if(results[0].status==="rejected")console.warn(results[0].reason);
    buildFilters();
    for(const value of [...new Set(simulations.map(x=>x.difficulty).filter(Boolean))].sort()){const o=document.createElement("option");o.value=value;o.textContent=value;$("#difficultyFilter").append(o)}
    render();
    const pop=await supabaseClient.rpc("kraken_public_simulation_popularity");if(!pop.error){popularity=(pop.data||[]).map(x=>x.simulation_id);render()}else console.warn(pop.error);
    const auth=await supabaseClient.auth.getUser();if(auth.data?.user){const [p,a]=await Promise.all([supabaseClient.from("simulation_purchases").select("simulation_id").eq("learner_id",auth.data.user.id).eq("status","paid"),supabaseClient.rpc("kraken_my_simulation_access")]);if(!p.error)owned=new Set(p.data.map(x=>x.simulation_id));if(!a.error)allowed=new Set(a.data.map(x=>x.simulation_id));render()}
    try{const rows=await window.KrakenSimLibrary.records();if(rows){rows.filter(x=>x.favourite).forEach(x=>favourites.add(x.simulation_id));recent=rows.filter(x=>x.last_launched).sort((a,b)=>b.last_launched.localeCompare(a.last_launched)).map(x=>x.simulation_id);favReady=true;render()}}catch(e){console.warn(e)}
  }

  $("#games").addEventListener("click",async e=>{const b=e.target.closest("[data-fav]");if(!b||b.disabled)return;const id=b.dataset.fav, saved=favourites.has(id);b.disabled=true;try{await window.KrakenSimLibrary.change(id,saved?"unfavourite":"favourite");if(saved)favourites.delete(id);else favourites.add(id);render();Array.from(document.querySelectorAll("[data-fav]")).find(x=>x.dataset.fav===id)?.focus()}catch(err){alert(err.message);b.disabled=false}});
  $("#simulationSearch").addEventListener("input", render); for(const id of ["difficultyFilter","accessFilter","durationFilter"])$("#"+id).addEventListener("change",render);

  $("#simulationReset").addEventListener("click",()=>{activeCategory="";$("#simulationSearch").value="";for(const id of ["difficultyFilter","accessFilter","durationFilter"])$("#"+id).value="";buildFilters();render();});
  load().catch(error => {
    console.error(error);
    $("#games").innerHTML = `<div class="empty-panel">${escape(error.message)}</div>`;
  });
})();