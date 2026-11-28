/* AtomKəşf — Main Application State, Google Auth, Supabase Sync & UI Controller */
(function () {
  const MAX_CHAMBER_ATOMS = 6;
  let activeSessionUserId = null;

  function createDefaultState() {
    const { INITIAL_JOURNAL } = window.AtomKesf.DATA;
    return {
      isAuthenticated: false,
      userId: null,
      userEmail: "",
      avatarUrl: "",
      activeView: "formula-konstruktoru",
      studentName: "Gənc Kimyaçı",
      studentGrade: "7B",
      studentSchool: "Bakı 132-134 nömrəli Təhsil Kompleksi",
      xp: 0,
      unlockedIds: [],
      bonusUnlockedIds: [],
      chamber: { H: 2, O: 1 },
      lastResult: { type: "building" },
      latestAchievement: "Laboratoriyaya Qoşuldu",
      targetCompoundId: "H2O",
      valencyFilter: "all",
      leaderboardScope: "republic",
      leaderboardSearch: "",
      collectionFilter: "all",
      teacherGradeFilter: "all",
      selectedElementInspector: "O",
      quizAnswers: {},
      supabaseProfiles: [],
      supabaseJournal: [],
      isLoadingLeaderboard: false,
      isSyncingProfile: false,
      demoJournal: JSON.parse(JSON.stringify(INITIAL_JOURNAL))
    };
  }

  let state = createDefaultState();

  function getLocalCacheKey(userId) {
    return `atomkesf_chamber_v2_${userId || "anon"}`;
  }

  function saveLocalUiPrefs() {
    if (!state.userId) return;
    try {
      localStorage.setItem(
        getLocalCacheKey(state.userId),
        JSON.stringify({
          chamber: state.chamber,
          targetCompoundId: state.targetCompoundId,
          leaderboardScope: state.leaderboardScope,
          activeView: state.activeView
        })
      );
    } catch (e) {
      // Ignore storage errors
    }
  }

  function loadLocalUiPrefs(userId) {
    try {
      const raw = localStorage.getItem(getLocalCacheKey(userId));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function saveState() {
    saveLocalUiPrefs();
  }

  function findCompoundById(id) {
    const { COMPOUNDS, BONUS_COMPOUNDS } = window.AtomKesf.DATA;
    return COMPOUNDS.find((c) => c.id === id) || BONUS_COMPOUNDS.find((c) => c.id === id) || null;
  }

  function getNextLockedCompound() {
    return window.AtomKesf.DATA.COMPOUNDS.find((c) => !state.unlockedIds.includes(c.id)) || null;
  }

  function getCurrentTimeLabel() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `Bu gün, ${hh}:${mm}`;
  }

  /* =========================================================
   * COMBINED LEADERBOARD & JOURNAL (REAL SUPABASE + DEMO)
   * ========================================================= */
  function getRankedLeaderboard(scope = state.leaderboardScope, searchQuery = "") {
    const demoRows = (window.AtomKesf.DATA.INITIAL_LEADERBOARD || []).map((row) => ({
      id: row.id,
      userId: null,
      name: row.name,
      avatarUrl: "",
      grade: row.grade,
      school: row.school,
      discoveries: Number(row.discoveries) || 0,
      xp: Number(row.xp) || 0,
      isRealUser: false,
      isCurrentUser: false,
      scope: Array.isArray(row.scope) ? row.scope : ["school", "republic"]
    }));

    const realMap = new Map();
    (state.supabaseProfiles || []).forEach((p) => {
      realMap.set(p.id, {
        ...p,
        isRealUser: true,
        isCurrentUser: Boolean(state.userId && p.id === state.userId),
        scope: ["class", "school", "republic"]
      });
    });

    // Always reflect current signed-in user's latest XP & discoveries immediately
    if (state.userId) {
      realMap.set(state.userId, {
        id: state.userId,
        userId: state.userId,
        name: state.studentName,
        avatarUrl: state.avatarUrl || "",
        grade: state.studentGrade,
        school: state.studentSchool,
        discoveries: state.unlockedIds.length,
        xp: state.xp,
        latestAchievement: state.latestAchievement,
        isRealUser: true,
        isCurrentUser: true,
        scope: ["class", "school", "republic"]
      });
    }

    let combined = [...realMap.values(), ...demoRows];

    if (scope === "class") {
      combined = combined.filter((r) => r.grade === state.studentGrade);
    } else if (scope === "school") {
      const mySchool = (state.studentSchool || "").trim().toLowerCase();
      combined = combined.filter((r) => {
        if (r.isCurrentUser) return true;
        if (r.isRealUser) {
          return !mySchool || (r.school || "").trim().toLowerCase() === mySchool;
        }
        return (r.scope || []).includes("school");
      });
    }

    combined.sort(
      (a, b) =>
        b.xp - a.xp ||
        b.discoveries - a.discoveries ||
        (b.isRealUser ? 1 : 0) - (a.isRealUser ? 1 : 0) ||
        String(a.name).localeCompare(String(b.name), "az")
    );

    const ranked = combined.map((row, idx) => ({ ...row, rank: idx + 1 }));

    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return ranked;
    return ranked.filter(
      (r) =>
        String(r.name).toLowerCase().includes(q) ||
        String(r.school).toLowerCase().includes(q) ||
        String(r.grade).toLowerCase().includes(q)
    );
  }

  function getCombinedJournal() {
    return [...(state.supabaseJournal || []), ...(state.demoJournal || [])];
  }

  async function syncProfileToSupabase(showErrorToast = false) {
    if (!state.userId || !window.AtomKesf.Auth.isConfigured()) return;
    state.isSyncingProfile = true;
    try {
      const saved = await window.AtomKesf.Auth.syncProfile(state.userId, {
        full_name: state.studentName,
        avatar_url: state.avatarUrl,
        grade: state.studentGrade,
        school: state.studentSchool,
        xp: state.xp,
        discoveries_count: state.unlockedIds.length,
        unlocked_ids: state.unlockedIds,
        bonus_unlocked_ids: state.bonusUnlockedIds,
        quiz_answers: state.quizAnswers,
        latest_achievement: state.latestAchievement
      });

      if (saved) {
        const idx = state.supabaseProfiles.findIndex((p) => p.id === saved.id);
        const mapped = {
          id: saved.id,
          userId: saved.id,
          name: saved.full_name,
          avatarUrl: window.AtomKesf.Auth.safeAvatarUrl(saved.avatar_url || ""),
          grade: saved.grade,
          school: saved.school,
          discoveries: Number(saved.discoveries_count) || 0,
          xp: Number(saved.xp) || 0,
          latestAchievement: saved.latest_achievement || "",
          updatedAt: saved.updated_at || null,
          isRealUser: true,
          scope: ["class", "school", "republic"]
        };
        if (idx >= 0) state.supabaseProfiles[idx] = mapped;
        else state.supabaseProfiles.push(mapped);
      }
    } catch (err) {
      console.error("Supabase sync error:", err);
      if (showErrorToast) {
        showToast(`Supabase sinxronizasiya xətası: ${err.message || "Naməlum xəta"}`, "warning");
      }
    } finally {
      state.isSyncingProfile = false;
    }
  }

  async function refreshRemoteData(notifyUser = false) {
    if (!state.userId || !window.AtomKesf.Auth.isConfigured()) return;
    state.isLoadingLeaderboard = true;
    renderAll();
    try {
      const [profiles, journalRows] = await Promise.all([
        window.AtomKesf.Auth.fetchLeaderboard(100),
        window.AtomKesf.Auth.fetchJournal(50)
      ]);
      state.supabaseProfiles = profiles;
      state.supabaseJournal = journalRows;
      if (notifyUser) {
        showToast("Liderlər lövhəsi Supabase-dən yeniləndi!", "success");
      }
    } catch (err) {
      console.error("Remote refresh error:", err);
      if (notifyUser) {
        showToast(`Reytinq yenilənmədi: ${err.message || "Cədvəllər yaradıldığından əmin olun."}`, "warning");
      }
    } finally {
      state.isLoadingLeaderboard = false;
      renderAll();
    }
  }

  /* =========================================================
   * TOAST NOTIFICATIONS
   * ========================================================= */
  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const styles = {
      success: "bg-surface-container-low/95 border-tertiary/50 text-tertiary",
      warning: "bg-surface-container-low/95 border-amber-400/50 text-amber-300",
      info: "bg-surface-container-low/95 border-primary/50 text-primary"
    };
    const icons = {
      success: "verified",
      warning: "warning",
      info: "science"
    };

    const toast = document.createElement("div");
    toast.className = `toast-item pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl ${styles[type] || styles.info}`;
    toast.innerHTML = `
      <span class="material-symbols-outlined text-xl shrink-0">${icons[type] || icons.info}</span>
      <span class="text-xs font-semibold text-on-surface leading-snug">${message}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(20px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function pulseXpHud() {
    const pill = document.getElementById("hud-xp-pill");
    if (!pill) return;
    pill.classList.remove("xp-pop");
    void pill.offsetWidth;
    pill.classList.add("xp-pop");
  }

  /* =========================================================
   * HEADER HUD & HERO METRICS
   * ========================================================= */
  function renderHeaderAndHero(analysis) {
    const levelInfo = window.AtomKesf.Engine.getLevelForXp(state.xp);
    const totalCompounds = window.AtomKesf.DATA.COMPOUNDS.length;

    const hudLevel = document.getElementById("hud-level");
    const hudXp = document.getElementById("hud-xp");
    const hudStudent = document.getElementById("hud-student");
    const hudAvatar = document.getElementById("hud-avatar");
    if (hudLevel) hudLevel.textContent = `Səviyyə ${levelInfo.level}: ${levelInfo.title}`;
    if (hudXp) hudXp.textContent = `${state.xp} XP`;
    if (hudStudent) hudStudent.textContent = `${state.studentName} (${state.studentGrade})`;
    if (hudAvatar) {
      const esc = window.AtomKesf.Auth.escapeHtml;
      const safeAvatar = window.AtomKesf.Auth.safeAvatarUrl(state.avatarUrl);
      const initial = esc((state.studentName || "G").trim().charAt(0).toUpperCase() || "G");
      hudAvatar.innerHTML = safeAvatar
        ? `<img src="${esc(safeAvatar)}" alt="${esc(state.studentName)}" referrerpolicy="no-referrer" class="w-full h-full object-cover" />`
        : initial;
    }

    // Hero metrics
    const metricUnlocked = document.getElementById("metric-unlocked");
    const metricTotal = document.getElementById("metric-total");
    const metricLabMode = document.getElementById("metric-lab-mode");
    const metricBalanceText = document.getElementById("metric-balance-text");
    const metricBalanceIconBox = document.getElementById("metric-balance-icon-box");

    if (metricUnlocked) metricUnlocked.textContent = String(state.unlockedIds.length);
    if (metricTotal) metricTotal.textContent = String(totalCompounds);
    if (metricLabMode) metricLabMode.textContent = `Şagird Tədqiqatçı (${state.studentGrade})`;

    if (metricBalanceText && metricBalanceIconBox) {
      metricBalanceText.textContent = analysis.balanceLabel;
      if (analysis.status === "ready") {
        metricBalanceText.className = "font-headline-md text-headline-md font-bold text-tertiary tabular-nums";
        metricBalanceIconBox.className = "w-12 h-12 rounded-lg bg-tertiary/10 border border-tertiary/20 flex items-center justify-center text-tertiary shrink-0";
      } else if (analysis.status === "empty") {
        metricBalanceText.className = "font-headline-md text-headline-md font-bold text-on-surface-variant tabular-nums";
        metricBalanceIconBox.className = "w-12 h-12 rounded-lg bg-surface-container-high border border-outline-variant/30 flex items-center justify-center text-on-surface-variant shrink-0";
      } else {
        metricBalanceText.className = "font-headline-md text-headline-md font-bold text-amber-300 tabular-nums";
        metricBalanceIconBox.className = "w-12 h-12 rounded-lg bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0";
      }
    }

    // Current target objective strip
    const targetComp = findCompoundById(state.targetCompoundId) || getNextLockedCompound() || window.AtomKesf.DATA.COMPOUNDS[0];
    const heroTargetText = document.getElementById("hero-target-text");
    if (heroTargetText && targetComp) {
      const highlighted = targetComp.missionText.replace(
        targetComp.formula,
        `<span class="text-primary font-bold">${targetComp.formula}</span>`
      );
      heroTargetText.innerHTML = highlighted;
    }

    // Form latest achievement & values
    const formAch = document.getElementById("form-latest-achievement");
    if (formAch) formAch.textContent = state.latestAchievement;

    const lbClassLabel = document.getElementById("lb-class-label");
    if (lbClassLabel) lbClassLabel.textContent = state.studentGrade;

    // Next Target Teaser Card
    const nextLocked = getNextLockedCompound();
    const nextTitle = document.getElementById("next-target-title");
    const nextDesc = document.getElementById("next-target-desc");
    if (nextTitle && nextDesc) {
      if (nextLocked) {
        nextTitle.textContent = `${nextLocked.shortName} (${nextLocked.formula}) Quraşdırıcısı`;
        nextDesc.textContent = `${nextLocked.hint} — tamamlayaraq +${nextLocked.xp} XP qazan.`;
      } else {
        nextTitle.textContent = "Bütün 12 Maddə Kəşf Edildi! 🏆";
        nextDesc.textContent = "Tapşırıqlar & Sınaq bölməsində biliklərini yoxlayıb əlavə XP qazan!";
      }
    }
  }

  /* =========================================================
   * LEFT PANEL: ELEMENT CARDS
   * ========================================================= */
  function renderValenceDots(el) {
    const dotBg = `background-color: ${el.hex};`;
    if (el.valency === 1) {
      return `<span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-background animate-pulse" style="${dotBg}"></span>`;
    }
    if (el.valency === 2) {
      return `
        <span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
        <span class="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
      `;
    }
    return `
      <span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
      <span class="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
      <span class="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
      <span class="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full ring-2 ring-background" style="${dotBg}"></span>
    `;
  }

  function renderElementCards() {
    const listEl = document.getElementById("element-cards-list");
    const countBadge = document.getElementById("element-count-badge");
    if (!listEl) return;

    const elements = window.AtomKesf.DATA.ELEMENTS.filter((el) => {
      if (state.valencyFilter === "all") return true;
      return String(el.valency) === String(state.valencyFilter);
    });

    if (countBadge) countBadge.textContent = `${elements.length} Element`;

    listEl.innerHTML = elements.map((el) => {
      const count = state.chamber[el.symbol] || 0;
      const isSelected = count > 0;
      const cardBorder = isSelected
        ? `${el.borderClass}/50 shadow-[0_0_14px_${el.hex}22]`
        : `border-outline-variant/30 hover:${el.borderClass}`;

      return `
        <div data-atom-card="${el.symbol}"
          class="atom-card group flex items-center justify-between p-3.5 rounded-xl bg-surface-container/75 border ${cardBorder} hover:bg-surface-container-high transition-all cursor-pointer select-none">
          <div class="flex items-center gap-3 min-w-0">
            <div class="relative w-12 h-12 rounded-full ${el.orbBg} border-2 ${el.borderClass} ${el.orbShadow} flex items-center justify-center shrink-0">
              <span class="font-atomic-valency text-title-lg font-black ${el.textClass}">${el.symbol}</span>
              ${renderValenceDots(el)}
            </div>
            <div class="flex flex-col min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-title-md text-title-md font-bold text-on-surface">${el.name}</span>
                <span class="font-label-sm text-[11px] font-bold px-1.5 py-0.5 rounded ${el.badgeBg} ${el.textClass}">${el.valencyLabel}</span>
              </div>
              <div class="flex items-center gap-1.5 font-body-sm text-body-sm text-on-surface-variant tabular-nums">
                <span>Z = ${el.atomicNumber}</span>
                <span>•</span>
                <span class="truncate">${el.subInfo}</span>
              </div>
            </div>
          </div>

          <div class="flex flex-col items-end gap-1.5 shrink-0 ml-2">
            ${isSelected ? `
              <span class="px-2 py-0.5 rounded-full border font-label-sm text-[11px] font-bold tabular-nums"
                style="background:${el.hex}22; color:${el.hex}; border-color:${el.hex}55;">
                Seçilib: ${count}
              </span>
            ` : ""}
            <div class="flex items-center gap-1">
              ${isSelected ? `
                <button type="button" data-dec-atom="${el.symbol}" title="1 ədəd çıxar"
                  class="w-7 h-7 rounded-lg bg-surface-container-highest hover:bg-error/25 hover:text-error text-on-surface-variant text-sm font-bold flex items-center justify-center transition-colors">
                  −
                </button>
              ` : ""}
              <button type="button" data-inc-atom="${el.symbol}"
                class="px-2.5 py-1 rounded-lg bg-surface-container-highest ${el.hoverBtn} text-on-surface text-xs font-semibold transition-colors whitespace-nowrap">
                + Əlavə et
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    // Bind filter tabs UI
    document.querySelectorAll("#valency-filter-tabs .filter-tab").forEach((tab) => {
      const active = tab.getAttribute("data-valency") === String(state.valencyFilter);
      tab.className = active
        ? "filter-tab active flex-1 py-1.5 text-center rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold transition-all"
        : "filter-tab flex-1 py-1.5 text-center rounded-lg text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-all";
    });

    // Bind card interactions
    listEl.querySelectorAll("[data-dec-atom]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        actions.removeAtom(btn.getAttribute("data-dec-atom"));
      });
    });

    listEl.querySelectorAll("[data-inc-atom]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        actions.addAtom(btn.getAttribute("data-inc-atom"));
      });
    });

    listEl.querySelectorAll("[data-atom-card]").forEach((card) => {
      card.addEventListener("click", () => {
        const sym = card.getAttribute("data-atom-card");
        card.classList.add("ring-2", "ring-primary");
        setTimeout(() => card.classList.remove("ring-2", "ring-primary"), 220);
        actions.addAtom(sym);
      });
    });
  }

  /* =========================================================
   * CENTER STAGE: REACTION CHAMBER
   * ========================================================= */
  function renderReactionChamber(analysis) {
    const statusPill = document.getElementById("chamber-status-pill");
    const statusText = document.getElementById("chamber-status-text");
    const angleBadge = document.getElementById("chamber-angle-badge");
    const angleText = document.getElementById("chamber-angle-text");
    const canvasEl = document.getElementById("molecule-canvas");
    const chipsEl = document.getElementById("chamber-atom-chips");

    if (statusPill && statusText) {
      statusText.textContent = analysis.statusText;
      if (analysis.status === "ready") {
        statusPill.className = "flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary/15 border border-tertiary/40 text-tertiary font-label-sm text-label-sm font-bold shadow-[0_0_12px_rgba(78,222,163,0.2)]";
        statusPill.querySelector("span:first-child").className = "w-2 h-2 rounded-full bg-tertiary animate-ping";
      } else if (analysis.status === "empty") {
        statusPill.className = "flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/40 text-on-surface-variant font-label-sm text-label-sm font-bold";
        statusPill.querySelector("span:first-child").className = "w-2 h-2 rounded-full bg-outline";
      } else {
        statusPill.className = "flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 font-label-sm text-label-sm font-bold";
        statusPill.querySelector("span:first-child").className = "w-2 h-2 rounded-full bg-amber-400 animate-pulse";
      }
    }

    if (angleBadge && angleText) {
      if (analysis.matchedCompound) {
        angleBadge.classList.remove("opacity-40");
        angleText.innerHTML = `${analysis.matchedCompound.angleLabel} <strong class="text-on-surface">${analysis.matchedCompound.angleValue}</strong>`;
      } else if (analysis.totalAtoms === 0) {
        angleBadge.classList.add("opacity-40");
        angleText.innerHTML = `Rabitə Həndəsəsi: <strong class="text-on-surface-variant">Atom seçin</strong>`;
      } else {
        angleBadge.classList.remove("opacity-40");
        angleText.innerHTML = `Valentlik Yoxlaması: <strong class="text-amber-300">${analysis.balancePercent}% uyğunluq</strong>`;
      }
    }

    // Dynamic SVG + Atom spheres
    window.AtomKesf.Visualizer.renderChamber(canvasEl, analysis, (sym) => actions.removeAtom(sym));

    // Atom Counter Chips
    if (chipsEl) {
      const entries = Object.entries(analysis.cleanCounts);
      if (!entries.length) {
        chipsEl.innerHTML = `<span class="text-xs text-on-surface-variant">Hələ atom əlavə edilməyib (Maks. ${MAX_CHAMBER_ATOMS} atom)</span>`;
      } else {
        chipsEl.innerHTML = entries.map(([sym, count], idx) => {
          const el = window.AtomKesf.Engine.getElement(sym);
          const sep = idx > 0 ? `<span class="text-on-surface-variant font-bold">+</span>` : "";
          return `
            ${sep}
            <button type="button" data-chip-remove="${sym}" title="${el.name} atomunu 1 ədəd azalt"
              class="px-3 py-1 rounded-full border font-title-md text-sm font-bold transition-transform hover:scale-105 ${el.chipClass} tabular-nums">
              [${sym}: ${count} ədəd]
            </button>
          `;
        }).join("");

        chipsEl.querySelectorAll("[data-chip-remove]").forEach((btn) => {
          btn.addEventListener("click", () => actions.removeAtom(btn.getAttribute("data-chip-remove")));
        });
      }
    }
  }

  /* =========================================================
   * RIGHT PANEL: SYNTHESIS RESULT / LIVE AUDIT
   * ========================================================= */
  function renderResultPanel(analysis) {
    const panel = document.getElementById("result-panel");
    if (!panel) return;

    // 1. Success state
    if (state.lastResult && state.lastResult.type === "success") {
      const comp = findCompoundById(state.lastResult.compoundId);
      if (comp) {
        const auditRows = Object.entries(comp.composition).map(([sym, count]) => {
          const el = window.AtomKesf.Engine.getElement(sym);
          const units = count * el.valency;
          return `
            <div class="flex items-center justify-between text-body-sm text-on-surface py-1 border-b border-outline-variant/15 gap-2">
              <span>${el.name} (${sym}):</span>
              <span class="font-mono font-bold ${el.textClass} tabular-nums">${count} × ${el.valencyRoman} = ${units} rabitə vahidi</span>
            </div>
          `;
        }).join("");

        panel.className = "lg:col-span-3 flex flex-col gap-space-md glass-panel p-space-md md:p-space-lg rounded-2xl border border-tertiary/45 shadow-2xl relative overflow-hidden transition-all duration-300";
        panel.innerHTML = `
          <div class="absolute -top-12 -right-12 w-44 h-44 bg-tertiary/20 rounded-full blur-2xl pointer-events-none"></div>
          <div class="flex flex-col gap-1 border-b border-outline-variant/20 pb-3 relative z-10">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-tertiary text-2xl">verified</span>
              <span class="font-label-sm text-label-sm font-bold uppercase tracking-wider text-tertiary">Laboratoriya Sintezi</span>
            </div>
            <h2 class="font-title-lg text-title-lg font-bold text-on-surface">
              ${state.lastResult.isNew ? "Yeni Maddə Kəşf Edildi! 🎉" : "Uğurlu Sintez! 🎉"}
            </h2>
          </div>

          <div class="p-4 rounded-xl bg-gradient-to-br from-surface-container to-surface-container-high border border-primary/30 flex flex-col items-center justify-center text-center shadow-[0_0_20px_rgba(6,182,212,0.15)] relative z-10">
            <span class="font-headline-xl text-headline-xl font-extrabold text-primary tracking-wider drop-shadow-[0_0_15px_rgba(76,215,246,0.6)]">
              ${comp.formula}
            </span>
            <span class="font-title-md text-title-md font-bold text-on-surface mt-1">${comp.systematicName}</span>
            <span class="font-label-md text-label-md text-on-surface-variant">(Adi Adı: ${comp.commonName})</span>
            <div class="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary/20 text-tertiary text-xs font-bold border border-tertiary/40">
              <span>${comp.bondLabel}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1 p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/20 relative z-10">
            <span class="font-label-sm text-label-sm font-bold text-on-surface-variant uppercase tracking-wider mb-1">Valentlik Balansı Hesabatı:</span>
            ${auditRows}
            <div class="mt-2 flex items-start gap-2 text-xs font-medium text-tertiary leading-tight">
              <span class="material-symbols-outlined text-sm shrink-0">check_circle</span>
              <span>Valentlik qaydası tam ödənildi! Heç bir sərbəst rabitə qalmadı.</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5 p-3.5 rounded-xl bg-surface-container/40 border border-outline-variant/20 relative z-10">
            <div class="flex items-center gap-1.5 text-secondary-fixed">
              <span class="material-symbols-outlined text-sm">public</span>
              <span class="font-label-sm text-label-sm font-bold uppercase tracking-wider">Təbiətdə və Həyatda Rolu</span>
            </div>
            <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${comp.role}</p>
          </div>

          <div class="p-3 rounded-xl bg-gradient-to-r from-primary-container/20 to-secondary-container/20 border border-primary/30 flex items-center justify-between relative z-10">
            <div class="flex items-center gap-2">
              <span class="text-2xl">🌟</span>
              <div class="flex flex-col">
                <span class="font-label-sm text-label-sm font-bold text-primary">
                  ${state.lastResult.xpAwarded > 0 ? `+${state.lastResult.xpAwarded} XP Kəşf Xalı` : "Kolleksiyada Mövcuddur"}
                </span>
                <span class="font-body-sm text-[11px] text-on-surface-variant">
                  ${state.lastResult.isNew ? "Molekul kataloquna yazıldı!" : "Molekul kataloquna yazıldı"}
                </span>
              </div>
            </div>
            <span class="material-symbols-outlined text-primary text-xl">bookmark_added</span>
          </div>
        `;
        return;
      }
    }

    // 2. Error / Valency Mismatch state
    if (state.lastResult && state.lastResult.type === "error") {
      const auditHtml = analysis.audit.length
        ? analysis.audit.map((a) => `
            <div class="flex items-center justify-between text-xs py-1 border-b border-outline-variant/15">
              <span class="text-on-surface">${a.name} (${a.symbol}):</span>
              <span class="font-mono font-bold ${a.textClass}">${a.count} × ${a.valencyRoman} = ${a.totalUnits} vahid</span>
            </div>
          `).join("")
        : `<p class="text-xs text-on-surface-variant">Sintez masasında atom yoxdur.</p>`;

      panel.className = "lg:col-span-3 flex flex-col gap-space-md glass-panel p-space-md md:p-space-lg rounded-2xl border border-amber-400/50 shadow-2xl relative overflow-hidden transition-all duration-300";
      panel.innerHTML = `
        <div class="absolute -top-12 -right-12 w-44 h-44 bg-amber-400/15 rounded-full blur-2xl pointer-events-none"></div>
        <div class="flex flex-col gap-1 border-b border-outline-variant/20 pb-3 relative z-10">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-300 text-2xl">warning</span>
            <span class="font-label-sm font-bold uppercase tracking-wider text-amber-300">Valentlik Yoxlaması</span>
          </div>
          <h2 class="font-title-lg font-bold text-on-surface">Sintez Tamamlanmadı ⚠️</h2>
        </div>

        <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 flex flex-col gap-2 relative z-10">
          <span class="text-xs font-bold uppercase tracking-wider text-amber-300">Pedaqoji İpucu:</span>
          <p class="text-sm text-on-surface leading-relaxed">${analysis.hint}</p>
        </div>

        <div class="flex flex-col gap-1 p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/20 relative z-10">
          <span class="font-label-sm font-bold text-on-surface-variant uppercase tracking-wider mb-1">Cari Rabitə Vahidləri:</span>
          ${auditHtml}
        </div>

        <button type="button" id="open-helper-inline-btn" class="w-full py-2.5 px-4 rounded-xl bg-surface-container-high hover:bg-primary hover:text-on-primary border border-primary/30 text-primary text-xs font-bold transition-colors flex items-center justify-center gap-1.5 relative z-10">
          <span class="material-symbols-outlined text-base">psychology</span>
          <span>Valentlik Köməkçisini Aç</span>
        </button>
      `;

      const helperInlineBtn = panel.querySelector("#open-helper-inline-btn");
      if (helperInlineBtn) helperInlineBtn.addEventListener("click", () => openHelperModal());
      return;
    }

    // 3. Building / Live Preview state
    const auditPreview = analysis.audit.length
      ? analysis.audit.map((a) => `
          <div class="flex items-center justify-between text-xs py-1 border-b border-outline-variant/15">
            <span class="text-on-surface">${a.name} (${a.symbol}):</span>
            <span class="font-mono font-bold ${a.textClass}">${a.count} × ${a.valencyRoman} = ${a.totalUnits} vahid</span>
          </div>
        `).join("")
      : `<p class="text-xs text-on-surface-variant">Sol paneldən element əlavə etdikcə valentlik balansı burada canlı hesablanacaq.</p>`;

    panel.className = "lg:col-span-3 flex flex-col gap-space-md glass-panel p-space-md md:p-space-lg rounded-2xl border border-primary/30 shadow-2xl relative overflow-hidden transition-all duration-300";
    panel.innerHTML = `
      <div class="absolute -top-12 -right-12 w-44 h-44 bg-primary/15 rounded-full blur-2xl pointer-events-none"></div>
      <div class="flex flex-col gap-1 border-b border-outline-variant/20 pb-3 relative z-10">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-primary text-2xl">biotech</span>
          <span class="font-label-sm font-bold uppercase tracking-wider text-primary">Canlı Telemetriya</span>
        </div>
        <h2 class="font-title-lg font-bold text-on-surface">
          ${analysis.status === "ready" ? "Birləşməyə Hazırdır! ⚡" : "Molekul Qurulur..."}
        </h2>
      </div>

      <div class="p-4 rounded-xl bg-surface-container/70 border border-outline-variant/25 flex flex-col gap-2 relative z-10">
        <div class="flex items-center justify-between text-xs">
          <span class="text-on-surface-variant">Valentlik Balansı</span>
          <span class="font-bold ${analysis.status === "ready" ? "text-tertiary" : "text-amber-300"} tabular-nums">${analysis.balancePercent}%</span>
        </div>
        <div class="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
          <div class="h-full transition-all duration-300 ${analysis.status === "ready" ? "bg-tertiary" : "bg-amber-400"}" style="width: ${analysis.balancePercent}%;"></div>
        </div>
        <p class="text-xs text-on-surface-variant mt-1 leading-relaxed">
          ${analysis.status === "ready"
            ? 'Atomların valentlikləri tam balanslaşdı! Nəticəni görmək üçün <strong class="text-tertiary">"⚡ Birləşdir və Yoxla"</strong> düyməsinə toxun.'
            : analysis.hint}
        </p>
      </div>

      <div class="flex flex-col gap-1 p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/20 relative z-10">
        <span class="font-label-sm font-bold text-on-surface-variant uppercase tracking-wider mb-1">Masa Tərkibi:</span>
        ${auditPreview}
      </div>
    `;
  }

  /* =========================================================
   * BOTTOM SECTION 1: HOME COLLECTION SHOWCASE (6 Cards)
   * ========================================================= */
  function renderHomeCollection() {
    const grid = document.getElementById("home-collection-grid");
    const badge = document.getElementById("collection-unlocked-badge");
    const bar = document.getElementById("collection-progress-bar");
    const pctEl = document.getElementById("collection-progress-percent");
    if (!grid) return;

    const compounds = window.AtomKesf.DATA.COMPOUNDS;
    const unlockedCount = state.unlockedIds.length;
    const pct = Math.round((unlockedCount / compounds.length) * 100);

    if (badge) badge.textContent = `${unlockedCount} Sintez Edilib`;
    if (bar) bar.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    // Show first 6 cards (matches Stitch layout #01 - #06)
    const showcase = compounds.slice(0, 6);
    grid.innerHTML = showcase.map((c) => {
      const unlocked = state.unlockedIds.includes(c.id);
      const ac = window.AtomKesf.Views.accentClasses(c.accent);

      if (unlocked) {
        return `
          <button type="button" data-home-unlocked="${c.id}"
            class="text-left group p-4 rounded-2xl bg-surface-container-low/90 border ${ac.border} ${ac.shadow} transition-all flex flex-col justify-between hover:-translate-y-0.5">
            <div class="flex items-center justify-between w-full">
              <span class="px-2 py-0.5 rounded-full bg-tertiary/20 text-tertiary font-label-sm text-label-sm font-bold">Açıq ✅</span>
              <span class="text-xs ${ac.text} font-bold">${c.number}</span>
            </div>
            <div class="my-4 text-center w-full">
              <span class="font-headline-md text-headline-md font-black ${ac.text} block">${c.formula}</span>
              <span class="font-title-md text-title-md font-semibold text-on-surface block">${c.shortName}</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant block mt-1">${c.structural}</span>
            </div>
            <div class="w-full text-[11px] text-center text-on-surface-variant font-medium py-1 rounded bg-surface-container group-hover:bg-primary/15 group-hover:text-primary transition-colors">
              ${c.shortBondLabel}
            </div>
          </button>
        `;
      }

      return `
        <button type="button" data-home-locked="${c.id}"
          class="text-left p-4 rounded-2xl bg-surface-container-lowest/65 border border-outline-variant/25 flex flex-col justify-between opacity-75 hover:opacity-100 hover:border-primary/45 transition-all hover:-translate-y-0.5">
          <div class="flex items-center justify-between w-full">
            <span class="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm font-bold">🔒 Kilidli</span>
            <span class="text-xs text-outline font-bold">${c.number}</span>
          </div>
          <div class="my-4 text-center w-full">
            <span class="font-headline-md text-headline-md font-bold text-outline block">${c.formula}</span>
            <span class="font-title-md text-title-md font-semibold text-on-surface-variant block">${c.shortName}</span>
            <span class="font-label-sm text-label-sm text-outline block mt-1">${c.structural}</span>
          </div>
          <div class="w-full text-[10px] text-center text-primary/90 font-semibold py-1 px-1.5 rounded bg-surface-container-high/60">
            ${c.hint}
          </div>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-home-unlocked]").forEach((btn) => {
      btn.addEventListener("click", () => actions.loadCompoundToLab(btn.getAttribute("data-home-unlocked")));
    });
    grid.querySelectorAll("[data-home-locked]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-home-locked");
        actions.setTargetCompound(id);
        actions.clearChamber();
        document.getElementById("constructor-studio")?.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  /* =========================================================
   * BOTTOM SECTION 2: HOME LEADERBOARD (SUPABASE + DEMO)
   * ========================================================= */
  function renderLeaderboard() {
    const tbody = document.getElementById("leaderboard-tbody");
    const myRankBar = document.getElementById("home-my-rank-bar");
    if (!tbody) return;

    const esc = window.AtomKesf.Auth.escapeHtml;
    const renderAvatar = window.AtomKesf.Views.renderAvatarHtml;

    // Update scope tabs style
    document.querySelectorAll("#leaderboard-scope-tabs .lb-scope-btn").forEach((btn) => {
      const active = btn.getAttribute("data-scope") === state.leaderboardScope;
      btn.className = active
        ? "lb-scope-btn active px-3 py-1 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold transition-all"
        : "lb-scope-btn px-3 py-1 rounded-lg text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-all";
    });

    const rows = getRankedLeaderboard(state.leaderboardScope, "");
    const meRow = rows.find((r) => r.isCurrentUser) || null;
    const nextAbove = meRow && meRow.rank > 1 ? rows[meRow.rank - 2] : null;
    const xpGap = nextAbove && meRow ? Math.max(1, nextAbove.xp - meRow.xp) : 0;

    if (myRankBar) {
      myRankBar.innerHTML = `
        <div class="flex items-center gap-3 min-w-0">
          ${renderAvatar(state.studentName, state.avatarUrl, "w-10 h-10", "text-sm")}
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-bold uppercase tracking-wider text-primary">Sənin Reytinqin</span>
              <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 font-extrabold tabular-nums">
                ${meRow ? `#${meRow.rank} yer` : "Hesablanır..."}
              </span>
            </div>
            <div class="text-sm font-bold text-on-surface truncate">${esc(state.studentName)} <span class="text-xs font-normal text-on-surface-variant">(${esc(state.studentGrade)})</span></div>
          </div>
        </div>
        <div class="flex items-center gap-4 text-xs tabular-nums">
          <div>
            <span class="text-on-surface-variant block">Balın</span>
            <span class="font-mono font-extrabold text-tertiary text-sm">${state.xp} XP</span>
          </div>
          <div>
            <span class="text-on-surface-variant block">Kəşflər</span>
            <span class="font-bold text-primary text-sm">${state.unlockedIds.length} / ${window.AtomKesf.DATA.COMPOUNDS.length}</span>
          </div>
          <div class="hidden sm:block text-right">
            ${nextAbove
              ? `<span class="text-on-surface-variant block">Növbəti pillə (#${nextAbove.rank})</span><span class="font-bold text-secondary-fixed">+${xpGap} XP qaldı</span>`
              : `<span class="text-amber-300 font-bold block">👑 Lider!</span><span class="text-on-surface-variant">1-ci yerdəsən</span>`}
          </div>
        </div>
      `;
    }

    if (!rows.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="py-8 text-center text-on-surface-variant">
            Bu sinif üzrə ilk nəticəni sən qeyd et!
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = rows.slice(0, 8).map((row) => {
      const rank = row.rank;
      const badge = window.AtomKesf.Engine.getRankBadge(row.xp, rank);
      const isMe = row.isCurrentUser;

      let rankCircle = "bg-surface-container-high text-on-surface-variant";
      if (rank === 1) rankCircle = "bg-amber-400/20 border border-amber-400 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.3)]";
      else if (rank === 2) rankCircle = "bg-slate-300/20 border border-slate-300 text-slate-200";
      else if (rank === 3) rankCircle = "bg-amber-700/30 border border-amber-600 text-amber-400";

      const rowBg = isMe
        ? "bg-tertiary/12 hover:bg-tertiary/18"
        : rank === 1
        ? "bg-primary/5 hover:bg-primary/10"
        : "hover:bg-surface-container";

      return `
        <tr class="${rowBg} transition-colors">
          <td class="py-3.5 px-2">
            <span class="w-7 h-7 rounded-full ${rankCircle} flex items-center justify-center font-bold text-xs tabular-nums">${rank}</span>
          </td>
          <td class="py-3.5 px-3">
            <div class="flex items-center gap-2.5">
              ${renderAvatar(row.name, row.avatarUrl, "w-8 h-8", "text-xs")}
              <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                <span class="font-title-md text-sm ${rank === 1 || isMe ? "font-bold" : "font-semibold"} text-on-surface truncate">${esc(row.name)}</span>
                ${rank === 1 ? '<span class="text-xs">👑</span>' : ""}
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary font-bold">Sən</span>' : ""}
                <span class="text-[10px] px-1.5 py-0.5 rounded ${
                  row.isRealUser ? "bg-primary/15 text-primary" : "bg-surface-container-high text-outline"
                }">${row.isRealUser ? "Google" : "Demo"}</span>
              </div>
            </div>
          </td>
          <td class="py-3.5 px-2 text-on-surface-variant font-medium">${esc(row.grade)}</td>
          <td class="py-3.5 px-2 font-semibold text-primary tabular-nums">${row.discoveries} Maddə</td>
          <td class="py-3.5 px-2">
            <span class="font-mono font-bold text-tertiary tabular-nums">${row.xp} XP</span>
          </td>
          <td class="py-3.5 px-2 text-right">
            <span class="px-2.5 py-1 rounded-full border font-label-sm text-label-sm font-bold whitespace-nowrap ${badge.cls}">
              ${badge.label}
            </span>
          </td>
        </tr>
      `;
    }).join("");
  }

  /* =========================================================
   * PROFILE MODAL (Google Account + Grade/School Editor)
   * ========================================================= */
  function openProfileModal() {
    const body = document.getElementById("profile-modal-body");
    if (!body) return;
    const esc = window.AtomKesf.Auth.escapeHtml;
    const renderAvatar = window.AtomKesf.Views.renderAvatarHtml;
    const rankedAll = getRankedLeaderboard("republic", "");
    const meRow = rankedAll.find((r) => r.isCurrentUser);
    const totalCompounds = window.AtomKesf.DATA.COMPOUNDS.length;

    body.innerHTML = `
      <div class="flex items-center gap-3.5 p-4 rounded-xl bg-surface-container/70 border border-outline-variant/25">
        ${renderAvatar(state.studentName, state.avatarUrl, "w-14 h-14", "text-lg")}
        <div class="min-w-0">
          <div class="font-title-md font-bold text-on-surface truncate">${esc(state.studentName)}</div>
          <div class="text-xs text-on-surface-variant truncate">${esc(state.userEmail || "Google hesabı")}</div>
          <div class="flex items-center gap-2 mt-1 text-xs tabular-nums">
            <span class="text-amber-300 font-bold">${meRow ? `#${meRow.rank} Sıra` : "Reytinq"}</span>
            <span class="text-outline">•</span>
            <span class="text-tertiary font-mono font-bold">${state.xp} XP</span>
            <span class="text-outline">•</span>
            <span class="text-primary font-semibold">${state.unlockedIds.length}/${totalCompounds} Kəşf</span>
          </div>
        </div>
      </div>

      <form id="profile-modal-form" class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-semibold text-on-surface" for="modal-profile-name">Liderlər Lövhəsində Görünən Ad:</label>
          <input id="modal-profile-name" type="text" required maxlength="80" value="${esc(state.studentName)}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/40 focus:border-primary focus:outline-none text-sm text-on-surface" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-semibold text-on-surface" for="modal-profile-grade">Sinif:</label>
          <select id="modal-profile-grade" class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/40 focus:border-primary focus:outline-none text-sm text-on-surface">
            ${["7B", "7A", "8A", "8B", "Digər"].map((g) => `<option value="${g}" ${state.studentGrade === g ? "selected" : ""}>${g === "Digər" ? "Digər / Müstəqil Tədqiqatçı" : `${g} sinfi`}</option>`).join("")}
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-semibold text-on-surface" for="modal-profile-school">Məktəb:</label>
          <input id="modal-profile-school" type="text" maxlength="120" value="${esc(state.studentSchool)}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/40 focus:border-primary focus:outline-none text-sm text-on-surface" />
        </div>
        <button type="submit" class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-primary-container to-primary text-on-primary font-extrabold text-sm shadow-[0_0_20px_rgba(6,182,212,0.35)]">
          Dəyişiklikləri Supabase-də Yadda Saxla
        </button>
      </form>

      <div class="pt-3 border-t border-outline-variant/20 flex items-center justify-between gap-2">
        <span class="text-xs text-on-surface-variant">Başqa Google hesabı ilə girmək istəyirsiniz?</span>
        <button type="button" id="modal-signout-btn" class="px-3.5 py-2 rounded-xl bg-error-container/30 hover:bg-error-container/60 border border-error/40 text-error text-xs font-bold flex items-center gap-1.5 transition-colors">
          <span class="material-symbols-outlined text-sm">logout</span>
          <span>Hesabdan Çıx</span>
        </button>
      </div>
    `;

    body.querySelector("#profile-modal-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newName = (body.querySelector("#modal-profile-name")?.value || "").trim();
      const newGrade = body.querySelector("#modal-profile-grade")?.value || "7B";
      const newSchool = (body.querySelector("#modal-profile-school")?.value || "").trim() || "Bakı 132-134 nömrəli Təhsil Kompleksi";
      if (!newName) {
        showToast("Ad boş ola bilməz.", "warning");
        return;
      }
      state.studentName = newName;
      state.studentGrade = newGrade;
      state.studentSchool = newSchool;
      syncFormInputsWithState();
      renderAll();
      await syncProfileToSupabase(true);
      await refreshRemoteData(false);
      closeModal("profile-modal");
      showToast("Profiliniz Supabase-də yeniləndi!", "success");
    });

    body.querySelector("#modal-signout-btn")?.addEventListener("click", () => {
      closeModal("profile-modal");
      actions.signOut();
    });

    openModal("profile-modal");
  }

  function syncFormInputsWithState() {
    const nameInput = document.getElementById("student-name");
    const gradeSelect = document.getElementById("grade-select");
    const schoolInput = document.getElementById("student-school");
    if (nameInput) nameInput.value = state.studentName;
    if (gradeSelect) gradeSelect.value = state.studentGrade;
    if (schoolInput) schoolInput.value = state.studentSchool;
  }

  /* =========================================================
   * MODALS (HELPER & COMPOUND PASSPORT)
   * ========================================================= */
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("hidden");
    el.classList.add("flex");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("hidden");
    el.classList.remove("flex");
  }

  function openHelperModal() {
    const body = document.getElementById("helper-modal-body");
    if (!body) return;

    const target = findCompoundById(state.targetCompoundId) || getNextLockedCompound() || window.AtomKesf.DATA.COMPOUNDS[0];
    const quickRecipes = ["H2O", "NaCl", "CO2", "CH4"].map(findCompoundById).filter(Boolean);

    body.innerHTML = `
      <div class="p-4 rounded-xl bg-primary/10 border border-primary/30 flex flex-col gap-1.5">
        <span class="text-xs font-bold uppercase tracking-wider text-primary">Valentlik Balansı Qızıl Qaydası</span>
        <p class="text-sm text-on-surface leading-relaxed">
          İki elementin birləşərək stabil molekul yaratması üçün onların <strong>ümumi rabitə vahidləri bərabər</strong> olmalıdır:
          <code class="px-1.5 py-0.5 rounded bg-surface-container-lowest text-primary font-mono">Say₁ × Valentlik₁ = Say₂ × Valentlik₂</code>
        </p>
      </div>

      ${target ? `
        <div class="p-4 rounded-xl bg-secondary-container/25 border border-secondary/35 flex items-center justify-between gap-3">
          <div>
            <span class="text-xs font-bold uppercase text-secondary-fixed">Cari Hədəf İpucusu</span>
            <p class="text-sm font-bold text-on-surface mt-0.5">${target.shortName} (${target.formula}) — ${target.hint}</p>
          </div>
          <button type="button" data-quick-recipe="${target.id}" class="px-3 py-2 rounded-lg bg-secondary-container text-secondary-fixed text-xs font-bold hover:brightness-110 shrink-0">
            Masada Qur
          </button>
        </div>
      ` : ""}

      <div>
        <h4 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Elementlərin Valentlik Cədvəli</h4>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${window.AtomKesf.DATA.ELEMENTS.map((el) => `
            <div class="p-2.5 rounded-xl bg-surface-container border border-outline-variant/25 flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-full ${el.orbBg} border ${el.borderClass} ${el.textClass} font-black text-sm flex items-center justify-center">${el.symbol}</span>
              <div>
                <div class="text-xs font-bold text-on-surface">${el.name}</div>
                <div class="text-[11px] font-bold ${el.textClass}">${el.valencyLabel}</div>
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <div>
        <h4 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Sürətli Nümunə Sintezlər</h4>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${quickRecipes.map((c) => `
            <button type="button" data-quick-recipe="${c.id}" class="p-2.5 rounded-xl bg-surface-container-high hover:bg-primary/20 border border-outline-variant/30 hover:border-primary text-center transition-all">
              <div class="font-extrabold text-primary text-base">${c.formula}</div>
              <div class="text-[11px] text-on-surface-variant">${c.hint}</div>
            </button>
          `).join("")}
        </div>
      </div>
    `;

    body.querySelectorAll("[data-quick-recipe]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.loadCompoundToLab(btn.getAttribute("data-quick-recipe"));
        closeModal("helper-modal");
      });
    });

    openModal("helper-modal");
  }

  function openCompoundModal(compoundId) {
    const comp = findCompoundById(compoundId);
    const title = document.getElementById("compound-modal-title");
    const body = document.getElementById("compound-modal-body");
    if (!comp || !body) return;

    if (title) title.textContent = `${comp.commonName} (${comp.formula}) — Elmi Pasport`;
    body.innerHTML = `
      <div class="flex flex-col gap-4">
        <div class="p-5 rounded-xl bg-surface-container border border-primary/30 text-center">
          <div class="font-headline-xl font-black text-primary">${comp.formula}</div>
          <div class="font-title-md font-bold text-on-surface mt-1">${comp.systematicName}</div>
          <div class="text-xs text-on-surface-variant mt-0.5">${comp.structural} • ${comp.bondLabel}</div>
        </div>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/20">
            <span class="text-xs text-on-surface-variant block">Həndəsə / Bucaq</span>
            <strong class="text-on-surface">${comp.angleValue}</strong>
          </div>
          <div class="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/20">
            <span class="text-xs text-on-surface-variant block">Kəşf Xalı</span>
            <strong class="text-tertiary">+${comp.xp} XP</strong>
          </div>
        </div>
        <div class="p-4 rounded-xl bg-surface-container/50 border border-outline-variant/20">
          <span class="text-xs font-bold uppercase text-secondary-fixed block mb-1">Təbiətdə və Həyatda Rolu</span>
          <p class="text-sm text-on-surface-variant leading-relaxed">${comp.role}</p>
        </div>
        <button type="button" id="modal-load-lab-btn" class="w-full py-3 rounded-xl bg-gradient-to-r from-primary-container to-primary text-on-primary font-extrabold text-sm">
          Sintez Kamerasında Göstər
        </button>
      </div>
    `;

    body.querySelector("#modal-load-lab-btn")?.addEventListener("click", () => {
      actions.loadCompoundToLab(comp.id);
      closeModal("compound-modal");
      actions.navigate("formula-konstruktoru");
    });

    openModal("compound-modal");
  }

  /* =========================================================
   * NAVIGATION & FULL RENDER ORCHESTRATOR
   * ========================================================= */
  function updateNavigationUi() {
    document.querySelectorAll(".spa-view").forEach((el) => el.classList.add("hidden"));
    const activeEl = document.getElementById(`view-${state.activeView}`);
    if (activeEl) activeEl.classList.remove("hidden");

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      const isCurrent = btn.getAttribute("data-nav") === state.activeView;
      btn.classList.toggle("active", isCurrent);
    });
  }

  function renderAll() {
    if (!state.isAuthenticated) return;
    const analysis = window.AtomKesf.Engine.analyzeChamber(state.chamber);
    updateNavigationUi();
    renderHeaderAndHero(analysis);

    if (state.activeView === "formula-konstruktoru") {
      renderElementCards();
      renderReactionChamber(analysis);
      renderResultPanel(analysis);
      renderHomeCollection();
      renderLeaderboard();
    } else if (state.activeView === "elementler-cedveli") {
      window.AtomKesf.Views.renderElementsView(document.getElementById("view-elementler-cedveli"), state, actions);
    } else if (state.activeView === "maddeler-kolleksiyasi") {
      window.AtomKesf.Views.renderCollectionView(document.getElementById("view-maddeler-kolleksiyasi"), state, actions);
    } else if (state.activeView === "tapsiriqlar-ve-sinaq") {
      window.AtomKesf.Views.renderQuizView(document.getElementById("view-tapsiriqlar-ve-sinaq"), state, actions);
    } else if (state.activeView === "liderler-lovhesi") {
      window.AtomKesf.Views.renderLeaderboardView(document.getElementById("view-liderler-lovhesi"), state, actions);
    } else if (state.activeView === "muellim-paneli") {
      window.AtomKesf.Views.renderTeacherView(document.getElementById("view-muellim-paneli"), state, actions);
    }
  }

  /* =========================================================
   * ACTIONS
   * ========================================================= */
  const actions = {
    getRankedLeaderboard,
    getCombinedJournal,
    refreshRemoteData,

    navigate(viewId) {
      state.activeView = viewId;
      document.getElementById("mobile-nav-drawer")?.classList.add("hidden");
      saveState();
      renderAll();
      if (viewId === "liderler-lovhesi" || viewId === "muellim-paneli") {
        refreshRemoteData(false);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },

    setLeaderboardScope(scope) {
      state.leaderboardScope = scope;
      saveState();
      renderAll();
    },

    setLeaderboardSearch(query) {
      state.leaderboardSearch = query;
      if (state.activeView === "liderler-lovhesi") {
        window.AtomKesf.Views.renderLeaderboardView(document.getElementById("view-liderler-lovhesi"), state, actions);
        const input = document.getElementById("lb-search-input");
        if (input) {
          input.focus();
          const len = input.value.length;
          input.setSelectionRange(len, len);
        }
      }
    },

    async signOut() {
      try {
        await window.AtomKesf.Auth.signOut();
        showToast("Google hesabından uğurla çıxış edildi.", "info");
      } catch (err) {
        showToast(`Çıxış xətası: ${err.message || err}`, "warning");
      }
    },

    addAtom(symbol) {
      const total = Object.values(state.chamber).reduce((s, n) => s + n, 0);
      if (total >= MAX_CHAMBER_ATOMS) {
        showToast(`Sintez kamerasında eyni anda maksimum ${MAX_CHAMBER_ATOMS} atom ola bilər.`, "warning");
        return;
      }
      state.chamber[symbol] = (state.chamber[symbol] || 0) + 1;
      state.lastResult = { type: "building" };
      saveState();
      renderAll();
    },

    removeAtom(symbol) {
      if (!state.chamber[symbol]) return;
      state.chamber[symbol] -= 1;
      if (state.chamber[symbol] <= 0) delete state.chamber[symbol];
      state.lastResult = { type: "building" };
      saveState();
      renderAll();
    },

    clearChamber() {
      state.chamber = {};
      state.lastResult = { type: "building" };
      saveState();
      renderAll();
    },

    loadCompoundToLab(compoundId) {
      const comp = findCompoundById(compoundId);
      if (!comp) return;
      state.chamber = Object.assign({}, comp.composition);
      state.lastResult = {
        type: "success",
        compoundId: comp.id,
        isNew: false,
        isBonus: !window.AtomKesf.DATA.COMPOUNDS.some((c) => c.id === comp.id),
        xpAwarded: comp.xp
      };
      state.latestAchievement = `${comp.shortName} (${comp.formula}) Sintezi`;
      saveState();
      renderAll();
      document.getElementById("constructor-studio")?.scrollIntoView({ behavior: "smooth" });
    },

    setTargetCompound(compoundId) {
      const comp = findCompoundById(compoundId);
      if (!comp) return;
      state.targetCompoundId = comp.id;
      saveState();
      renderAll();
      showToast(`Yeni hədəf seçildi: ${comp.shortName} (${comp.formula}) — ${comp.hint}`, "info");
    },

    synthesize() {
      const synthBtn = document.getElementById("synthesize-action");
      const chamberCard = document.getElementById("reaction-chamber-card");
      const analysis = window.AtomKesf.Engine.analyzeChamber(state.chamber);

      if (synthBtn) {
        synthBtn.disabled = true;
        synthBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-xl">sync</span> <span>Sintez Yoxlanılır...</span>';
      }

      setTimeout(() => {
        if (analysis.matchedCompound) {
          const comp = analysis.matchedCompound;
          let isNew = false;
          let xpAwarded = 0;

          if (!analysis.isBonus) {
            if (!state.unlockedIds.includes(comp.id)) {
              state.unlockedIds.push(comp.id);
              state.xp += comp.xp;
              xpAwarded = comp.xp;
              isNew = true;
              pulseXpHud();
            }
          } else {
            if (!state.bonusUnlockedIds.includes(comp.id)) {
              state.bonusUnlockedIds.push(comp.id);
              state.xp += comp.xp;
              xpAwarded = comp.xp;
              isNew = true;
              pulseXpHud();
            }
          }

          state.lastResult = {
            type: "success",
            compoundId: comp.id,
            isNew,
            isBonus: analysis.isBonus,
            xpAwarded
          };
          state.latestAchievement = `${comp.shortName} (${comp.formula}) Sintezi`;

          // Auto-advance target if current target was just synthesized
          if (state.targetCompoundId === comp.id) {
            const nextLocked = getNextLockedCompound();
            if (nextLocked) state.targetCompoundId = nextLocked.id;
          }

          // Record in Teacher Panel Journal (local + Supabase)
          const journalEntry = {
            id: `j-${Date.now()}`,
            userId: state.userId,
            studentName: state.studentName,
            grade: state.studentGrade,
            compound: `${comp.formula} (${comp.shortName})`,
            bondType: comp.bondLabel,
            xp: xpAwarded || comp.xp,
            timestamp: getCurrentTimeLabel(),
            status: isNew ? "Yeni Kəşf ✨" : "Təkrar Sintez",
            isReal: true
          };
          state.supabaseJournal.unshift(journalEntry);

          if (chamberCard) {
            chamberCard.classList.remove("synth-burst");
            void chamberCard.offsetWidth;
            chamberCard.classList.add("synth-burst");
          }

          showToast(
            isNew
              ? `Təbriklər! ${comp.formula} (${comp.shortName}) kəşf edildi (+${xpAwarded} XP)!`
              : `${comp.formula} (${comp.shortName}) uğurla sintez edildi!`,
            "success"
          );

          // Persist updated score & journal entry to Supabase
          syncProfileToSupabase(false);
          window.AtomKesf.Auth.insertJournalEntry(journalEntry);
        } else {
          state.lastResult = { type: "error" };
          if (chamberCard) {
            chamberCard.classList.remove("chamber-shake");
            void chamberCard.offsetWidth;
            chamberCard.classList.add("chamber-shake");
          }
          showToast("Valentlik balansı tamamlanmadı. Sağ paneldəki ipucuya baxın!", "warning");
        }

        saveState();
        renderAll();

        if (synthBtn) {
          synthBtn.disabled = false;
          synthBtn.innerHTML = '<span class="material-symbols-outlined text-xl">bolt</span> <span>⚡ Birləşdir və Yoxla</span>';
        }
      }, 360);
    },

    inspectElement(symbol) {
      state.selectedElementInspector = symbol;
      saveState();
      renderAll();
    },

    setCollectionFilter(filterId) {
      state.collectionFilter = filterId;
      saveState();
      renderAll();
    },

    answerQuiz(questionId, optionIndex) {
      if (state.quizAnswers[questionId] !== undefined) return;
      const q = window.AtomKesf.DATA.QUIZ_QUESTIONS.find((item) => item.id === questionId);
      if (!q) return;

      state.quizAnswers[questionId] = optionIndex;
      if (optionIndex === q.correctIndex) {
        state.xp += q.xp;
        pulseXpHud();
        showToast(`Doğru cavab! +${q.xp} XP qazandın!`, "success");
      } else {
        showToast("Səhv cavab — izahı oxuyub növbəti suala keç!", "warning");
      }
      saveState();
      renderAll();
      syncProfileToSupabase(false);
    },

    resetQuiz() {
      state.quizAnswers = {};
      saveState();
      renderAll();
      syncProfileToSupabase(false);
      showToast("Sınaq sualları sıfırlandı.", "info");
    },

    setTeacherGradeFilter(grade) {
      state.teacherGradeFilter = grade;
      saveState();
      renderAll();
    },

    exportJournalCsv() {
      const headers = ["Şagird", "Sinif", "Maddə", "Rabitə Növü", "XP", "Vaxt", "Status"];
      const rows = getCombinedJournal().map((r) => [
        r.studentName,
        r.grade,
        r.compound,
        r.bondType,
        r.xp,
        r.timestamp,
        r.status
      ]);
      const csv = "\uFEFF" + [headers, ...rows]
        .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `AtomKesf_Laboratoriya_Jurnali.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast("Laboratoriya jurnalı CSV formatında yükləndi!", "success");
    },

    async resetAllData() {
      if (!window.confirm("Öz XP balınızı və kəşf etdiyiniz maddələri sıfırlamaq istədiyinizə əminsiniz?")) {
        return;
      }
      state.xp = 0;
      state.unlockedIds = [];
      state.bonusUnlockedIds = [];
      state.quizAnswers = {};
      state.chamber = { H: 2, O: 1 };
      state.lastResult = { type: "building" };
      state.latestAchievement = "Laboratoriyaya Qoşuldu";
      state.targetCompoundId = "H2O";
      saveState();
      renderAll();
      await syncProfileToSupabase(true);
      await refreshRemoteData(false);
      showToast("Tərəqqiniz sıfırlandı və Supabase-də yeniləndi.", "info");
    },

    openCompoundModal
  };

  /* =========================================================
   * AUTH GATE UI HELPERS & SUPABASE SESSION LIFECYCLE
   * ========================================================= */
  function showAuthGateError(message) {
    const box = document.getElementById("auth-gate-error");
    const text = document.getElementById("auth-gate-error-text");
    if (!box || !text) return;
    if (!message) {
      box.classList.add("hidden");
      text.textContent = "";
      return;
    }
    text.textContent = message;
    box.classList.remove("hidden");
  }

  function showAuthGateCard() {
    const gate = document.getElementById("auth-gate");
    const loading = document.getElementById("auth-gate-loading");
    const card = document.getElementById("auth-gate-card");
    const shell = document.getElementById("app-shell");
    const setupBox = document.getElementById("auth-supabase-setup-box");
    const fileWarn = document.getElementById("auth-file-protocol-warning");
    const googleBtn = document.getElementById("google-signin-btn");

    if (shell) shell.classList.add("hidden");
    if (gate) gate.classList.remove("hidden");
    if (loading) loading.classList.add("hidden");
    if (card) card.classList.remove("hidden");

    const isFile = window.AtomKesf.Auth.isFileProtocol();
    const isCfg = window.AtomKesf.Auth.isConfigured();
    if (fileWarn) fileWarn.classList.toggle("hidden", !isFile);
    if (setupBox) setupBox.classList.toggle("hidden", isCfg);
    if (googleBtn) googleBtn.disabled = !isCfg || isFile;
  }

  function showAuthenticatedShell() {
    const gate = document.getElementById("auth-gate");
    const shell = document.getElementById("app-shell");
    if (gate) gate.classList.add("hidden");
    if (shell) shell.classList.remove("hidden");
  }

  function checkOAuthUrlErrors() {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
      const errDesc =
        searchParams.get("error_description") ||
        hashParams.get("error_description") ||
        searchParams.get("error") ||
        hashParams.get("error");
      if (errDesc) {
        showAuthGateError(`Google giriş xətası: ${errDesc}`);
      }
    } catch (e) {}
  }

  async function handleSignedIn(session) {
    if (!session || !session.user) {
      handleSignedOut();
      return;
    }

    // Avoid duplicate re-hydration for the same active user unless first load
    const isSameUser = activeSessionUserId === session.user.id && state.isAuthenticated;
    activeSessionUserId = session.user.id;

    const identity = window.AtomKesf.Auth.extractGoogleIdentity(session.user);
    if (!isSameUser) {
      state = createDefaultState();
      state.isAuthenticated = true;
      state.userId = identity.id;
      state.userEmail = identity.email;
      state.avatarUrl = identity.avatarUrl;
      state.studentName = identity.fullName;

      const localPrefs = loadLocalUiPrefs(identity.id);
      if (localPrefs) {
        if (localPrefs.chamber) state.chamber = localPrefs.chamber;
        if (localPrefs.targetCompoundId) state.targetCompoundId = localPrefs.targetCompoundId;
        if (localPrefs.leaderboardScope) state.leaderboardScope = localPrefs.leaderboardScope;
        if (localPrefs.activeView) state.activeView = localPrefs.activeView;
      }

      try {
        const profile = await window.AtomKesf.Auth.loadOrCreateProfile(session.user);
        if (profile) {
          state.studentName = profile.full_name || identity.fullName;
          state.avatarUrl = window.AtomKesf.Auth.safeAvatarUrl(profile.avatar_url || identity.avatarUrl);
          state.studentGrade = profile.grade || "7B";
          state.studentSchool = profile.school || "Bakı 132-134 nömrəli Təhsil Kompleksi";
          state.xp = Number(profile.xp) || 0;
          state.unlockedIds = Array.isArray(profile.unlocked_ids) ? profile.unlocked_ids : [];
          state.bonusUnlockedIds = Array.isArray(profile.bonus_unlocked_ids) ? profile.bonus_unlocked_ids : [];
          state.quizAnswers = profile.quiz_answers && typeof profile.quiz_answers === "object" ? profile.quiz_answers : {};
          state.latestAchievement = profile.latest_achievement || "Laboratoriyaya Qoşuldu";
        }
      } catch (err) {
        console.error("Supabase profile hydrate error:", err);
        showToast(
          "Supabase 'profiles' cədvəli oxunmadı. supabase/schema.sql skriptini SQL Editor-da icra etdiyinizdən əmin olun.",
          "warning"
        );
      }

      syncFormInputsWithState();
      showAuthenticatedShell();
      renderAll();

      // Clean OAuth hash/code fragments from URL bar after sign-in
      if (window.location.hash.includes("access_token") || window.location.search.includes("code=")) {
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (e) {}
      }

      await refreshRemoteData(false);
    }
  }

  function handleSignedOut() {
    activeSessionUserId = null;
    state = createDefaultState();
    state.isAuthenticated = false;
    showAuthGateCard();
  }

  async function initAuthFlow() {
    checkOAuthUrlErrors();

    if (!window.AtomKesf.Auth.isConfigured()) {
      showAuthGateCard();
      return;
    }

    const client = window.AtomKesf.Auth.initClient();
    if (!client) {
      showAuthGateError("Supabase SDK yüklənə bilmədi. İnternet bağlantınızı yoxlayın.");
      showAuthGateCard();
      return;
    }

    window.AtomKesf.Auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        handleSignedOut();
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
        handleSignedIn(session);
      }
    });

    const session = await window.AtomKesf.Auth.getSession();
    if (session) {
      await handleSignedIn(session);
    } else {
      handleSignedOut();
    }
  }

  /* =========================================================
   * STATIC EVENT LISTENERS INITIALIZATION
   * ========================================================= */
  function bindEvents() {
    // Google Sign-In button on Auth Gate
    document.getElementById("google-signin-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("google-signin-btn");
      const label = document.getElementById("google-signin-btn-label");
      showAuthGateError("");
      if (btn) btn.disabled = true;
      if (label) label.textContent = "Google-a yönləndirilir...";

      try {
        await window.AtomKesf.Auth.signInWithGoogle();
      } catch (err) {
        showAuthGateError(err.message || "Google ilə giriş zamanı xəta baş verdi.");
        if (btn) btn.disabled = false;
        if (label) label.textContent = "Google hesabı ilə daxil ol";
      }
    });

    // Optional runtime Supabase Quick-Config Form (shown only if js/supabase-config.js is empty)
    document.getElementById("supabase-quick-config-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showAuthGateError("");
      const urlVal = document.getElementById("cfg-supabase-url")?.value || "";
      const keyVal = document.getElementById("cfg-supabase-key")?.value || "";
      try {
        window.AtomKesf.Auth.saveRuntimeConfig(urlVal, keyVal);
        showToast("Supabase bağlantısı yadda saxlanıldı! İndi Google ilə daxil ola bilərsiniz.", "success");
        await initAuthFlow();
      } catch (err) {
        showAuthGateError(err.message || "Konfiqurasiya xətası.");
      }
    });

    // Brand home button
    document.getElementById("brand-home-btn")?.addEventListener("click", () => actions.navigate("formula-konstruktoru"));

    // Desktop & Mobile nav links
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => actions.navigate(btn.getAttribute("data-nav")));
    });

    // Mobile drawer toggle
    document.getElementById("mobile-menu-toggle")?.addEventListener("click", () => {
      document.getElementById("mobile-nav-drawer")?.classList.toggle("hidden");
    });

    // Profile modal & Sign Out button in header
    document.getElementById("hud-profile-btn")?.addEventListener("click", () => openProfileModal());
    document.getElementById("hud-signout-btn")?.addEventListener("click", () => actions.signOut());

    // Hero CTA button
    document.getElementById("start-lab-btn")?.addEventListener("click", () => {
      document.getElementById("constructor-studio")?.scrollIntoView({ behavior: "smooth" });
    });

    // Valency filter tabs
    document.querySelectorAll("#valency-filter-tabs .filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.valencyFilter = tab.getAttribute("data-valency");
        renderElementCards();
      });
    });

    // Chamber action buttons
    document.getElementById("synthesize-action")?.addEventListener("click", () => actions.synthesize());
    document.getElementById("reset-lab-action")?.addEventListener("click", (e) => {
      const icon = e.currentTarget.querySelector(".material-symbols-outlined");
      if (icon) {
        icon.classList.add("rotate-180");
        setTimeout(() => icon.classList.remove("rotate-180"), 350);
      }
      actions.clearChamber();
      showToast("Sintez kamerası təmizləndi.", "info");
    });
    document.getElementById("help-valency-btn")?.addEventListener("click", () => openHelperModal());

    // Open full collection & full leaderboard buttons
    document.getElementById("open-full-collection-btn")?.addEventListener("click", () => actions.navigate("maddeler-kolleksiyasi"));
    document.getElementById("open-full-leaderboard-btn")?.addEventListener("click", () => actions.navigate("liderler-lovhesi"));
    document.getElementById("home-lb-refresh-btn")?.addEventListener("click", () => refreshRemoteData(true));

    // Next Target Teaser Card
    document.getElementById("next-target-card")?.addEventListener("click", () => {
      const next = getNextLockedCompound();
      if (next) {
        actions.setTargetCompound(next.id);
        actions.clearChamber();
        document.getElementById("constructor-studio")?.scrollIntoView({ behavior: "smooth" });
      } else {
        actions.navigate("tapsiriqlar-ve-sinaq");
      }
    });

    // Leaderboard scope tabs
    document.querySelectorAll("#leaderboard-scope-tabs .lb-scope-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.leaderboardScope = btn.getAttribute("data-scope");
        saveState();
        renderLeaderboard();
      });
    });

    // Profile & Cloud Sync Form on Home View
    document.getElementById("submission-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("student-name");
      const gradeSelect = document.getElementById("grade-select");
      const schoolInput = document.getElementById("student-school");

      const rawName = (nameInput?.value || "").trim();
      const grade = gradeSelect?.value || "7B";
      const school = (schoolInput?.value || "").trim() || "Bakı 132-134 nömrəli Təhsil Kompleksi";

      if (!rawName) {
        showToast("Zəhmət olmasa adınızı daxil edin.", "warning");
        return;
      }

      state.studentName = rawName;
      state.studentGrade = grade;
      state.studentSchool = school;

      const submitBtn = document.getElementById("submit-rank-btn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-lg">sync</span> <span>Supabase-də Yenilənir...</span>';
      }

      const journalEntry = {
        id: `j-sub-${Date.now()}`,
        userId: state.userId,
        studentName: rawName,
        grade,
        compound: state.latestAchievement,
        bondType: "Lövhə Təsdiqi",
        xp: state.xp,
        timestamp: getCurrentTimeLabel(),
        status: "Təsdiqlənib ✅",
        isReal: true
      };
      state.supabaseJournal.unshift(journalEntry);

      saveState();
      renderAll();

      await syncProfileToSupabase(true);
      await window.AtomKesf.Auth.insertJournalEntry(journalEntry);
      await refreshRemoteData(false);

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span class="material-symbols-outlined text-lg">check_circle</span> <span>Supabase-də Yeniləndi!</span>';
        setTimeout(() => {
          submitBtn.innerHTML = '<span>Profili Yenilə və Sinxronizə Et</span> <span class="material-symbols-outlined text-lg">rocket_launch</span>';
        }, 2200);
      }

      showToast(`${rawName} (${grade}) — profiliniz və ${state.xp} XP balınız Supabase lövhəsində yeniləndi!`, "success");
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    ["helper-modal", "compound-modal", "profile-modal"].forEach((modalId) => {
      document.getElementById(modalId)?.addEventListener("click", (e) => {
        if (e.target.id === modalId) closeModal(modalId);
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal("helper-modal");
        closeModal("compound-modal");
        closeModal("profile-modal");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    initAuthFlow();
  });
})();
