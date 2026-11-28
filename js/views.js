/* AtomKəşf — Secondary SPA Views (Elementlər Cədvəli, Maddələr Kolleksiyası, Tapşırıqlar, Müəllim Paneli) */
window.AtomKesf = window.AtomKesf || {};

window.AtomKesf.Views = (function () {
  function accentClasses(accent) {
    const map = {
      primary: { border: "border-primary/40 hover:border-primary", text: "text-primary", shadow: "shadow-[0_0_15px_rgba(76,215,246,0.15)]" },
      tertiary: { border: "border-tertiary/40 hover:border-tertiary", text: "text-tertiary", shadow: "shadow-[0_0_15px_rgba(78,222,163,0.15)]" },
      secondary: { border: "border-secondary/40 hover:border-secondary", text: "text-secondary", shadow: "shadow-[0_0_15px_rgba(208,188,255,0.15)]" },
      amber: { border: "border-amber-400/40 hover:border-amber-400", text: "text-amber-300", shadow: "shadow-[0_0_15px_rgba(245,158,11,0.15)]" },
      lime: { border: "border-lime-400/40 hover:border-lime-400", text: "text-lime-300", shadow: "shadow-[0_0_15px_rgba(163,230,53,0.15)]" },
      yellow: { border: "border-yellow-400/40 hover:border-yellow-400", text: "text-yellow-300", shadow: "shadow-[0_0_15px_rgba(250,204,21,0.15)]" }
    };
    return map[accent] || map.primary;
  }

  /* =========================================================
   * VIEW 2: ELEMENTLƏR CƏDVƏLİ (Interactive Bohr Inspector)
   * ========================================================= */
  function renderElementsView(container, state, actions) {
    const elements = window.AtomKesf.DATA.ELEMENTS;
    const selectedSym = state.selectedElementInspector || "O";
    const activeEl = elements.find((e) => e.symbol === selectedSym) || elements[0];

    const cardsHtml = elements.map((el) => {
      const isSelected = el.symbol === activeEl.symbol;
      return `
        <button type="button" data-inspect-el="${el.symbol}"
          class="text-left p-4 rounded-2xl transition-all flex flex-col gap-2 border ${
            isSelected
              ? `bg-surface-container-high ${el.borderClass} shadow-[0_0_24px_${el.hex}35] scale-[1.01]`
              : "bg-surface-container-low/80 border-outline-variant/30 hover:border-primary/50 hover:bg-surface-container"
          }">
          <div class="flex items-center justify-between">
            <span class="font-label-sm text-xs text-on-surface-variant tabular-nums">Z = ${el.atomicNumber}</span>
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${el.badgeBg} ${el.textClass}">${el.valencyLabel}</span>
          </div>
          <div class="flex items-center gap-3 my-1">
            <div class="w-12 h-12 rounded-xl ${el.orbBg} border-2 ${el.borderClass} flex items-center justify-center font-black text-xl ${el.textClass}">
              ${el.symbol}
            </div>
            <div>
              <div class="font-title-md text-title-md font-bold text-on-surface">${el.name}</div>
              <div class="text-xs text-on-surface-variant">${el.category}</div>
            </div>
          </div>
          <div class="flex items-center justify-between text-xs text-on-surface-variant pt-2 border-t border-outline-variant/15 tabular-nums">
            <span>Ar: <strong class="text-on-surface">${el.atomicMass}</strong></span>
            <span>Qrup: <strong class="text-on-surface">${el.group}</strong></span>
            <span>Təbəqə: <strong style="color:${el.hex}">${el.shells.join("-")}</strong></span>
          </div>
        </button>
      `;
    }).join("");

    const relatedCompounds = window.AtomKesf.DATA.COMPOUNDS.filter((c) => c.composition[activeEl.symbol]);

    container.innerHTML = `
      <div class="max-w-7xl mx-auto flex flex-col gap-space-lg">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary font-label-sm uppercase mb-2">
              <span class="material-symbols-outlined text-sm">table_chart</span>
              Dövri Sistem &amp; Atom Quruluşu
            </span>
            <h1 class="font-headline-lg text-headline-lg font-extrabold text-on-surface">Elementlər Cədvəli və Bohr Orbital Modeli</h1>
            <p class="font-body-md text-on-surface-variant mt-1">Hər hansı elementə klikləyərək onun elektron təbəqələrini (K, L, M, N) və valentlik səbəbini araşdırın.</p>
          </div>
          <button type="button" data-go-lab="true" class="self-start md:self-auto px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-sm flex items-center gap-2 shadow-[0_0_18px_rgba(6,182,212,0.35)]">
            <span class="material-symbols-outlined text-lg">science</span>
            <span>Konstruktora Qayıt</span>
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-desktop items-start">
          <!-- Element Cards Grid -->
          <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${cardsHtml}
          </div>

          <!-- Bohr Atom Model Inspector -->
          <div class="lg:col-span-5 glass-panel rounded-2xl border border-primary/35 p-6 shadow-2xl flex flex-col gap-5 sticky top-24">
            <div class="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <div>
                <span class="text-xs font-bold uppercase tracking-wider text-primary">Aktiv Atom Modeli</span>
                <h2 class="font-headline-md text-headline-md font-extrabold text-on-surface">${activeEl.name} (${activeEl.symbol})</h2>
              </div>
              <span class="px-3 py-1 rounded-full font-bold text-xs ${activeEl.badgeBg} ${activeEl.textClass} border ${activeEl.borderClass}">
                ${activeEl.valencyLabel}
              </span>
            </div>

            <div class="rounded-2xl bg-surface-container-lowest/90 border border-outline-variant/25 p-4 relative overflow-hidden">
              <div class="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px] opacity-35 pointer-events-none"></div>
              <div class="relative z-10">
                ${window.AtomKesf.Visualizer.renderBohrSvg(activeEl)}
              </div>
              <div class="relative z-10 text-center text-xs text-on-surface-variant mt-1">
                Elektron konfiqurasiyası: <strong class="text-on-surface">${activeEl.shells.join(" • ")}</strong>
                (Xarici təbəqədə <strong style="color:${activeEl.hex}">${activeEl.shells[activeEl.shells.length - 1]} elektron</strong>)
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div class="p-3 rounded-xl bg-surface-container/70 border border-outline-variant/20">
                <span class="text-[11px] text-on-surface-variant block">Proton (Z)</span>
                <span class="font-title-lg font-extrabold text-primary">${activeEl.atomicNumber}</span>
              </div>
              <div class="p-3 rounded-xl bg-surface-container/70 border border-outline-variant/20">
                <span class="text-[11px] text-on-surface-variant block">Kütlə (Ar)</span>
                <span class="font-title-lg font-extrabold text-on-surface">${activeEl.atomicMass}</span>
              </div>
              <div class="p-3 rounded-xl bg-surface-container/70 border border-outline-variant/20">
                <span class="text-[11px] text-on-surface-variant block">Elektromənfilik</span>
                <span class="font-title-lg font-extrabold text-tertiary">${activeEl.electronegativity}</span>
              </div>
            </div>

            <p class="text-sm text-on-surface-variant leading-relaxed">${activeEl.description}</p>

            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-2">İştirak Etdiyi Maddələr:</span>
              <div class="flex flex-wrap gap-2">
                ${relatedCompounds.map((c) => {
                  const unlocked = state.unlockedIds.includes(c.id);
                  return `<span class="px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    unlocked ? "bg-tertiary/15 border-tertiary/40 text-tertiary" : "bg-surface-container-high border-outline-variant/30 text-on-surface-variant"
                  }">${unlocked ? "✅ " : "🔒 "}${c.formula} (${c.shortName})</span>`;
                }).join("")}
              </div>
            </div>

            <button type="button" data-send-to-lab="${activeEl.symbol}" class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-primary-container to-primary text-on-primary font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:brightness-110 transition-all">
              <span class="material-symbols-outlined text-lg">add_circle</span>
              <span>${activeEl.name} (${activeEl.symbol}) Atomunu Masaya Göndər</span>
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-inspect-el]").forEach((btn) => {
      btn.addEventListener("click", () => actions.inspectElement(btn.getAttribute("data-inspect-el")));
    });
    container.querySelectorAll("[data-send-to-lab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.addAtom(btn.getAttribute("data-send-to-lab"));
        actions.navigate("formula-konstruktoru");
      });
    });
    container.querySelectorAll("[data-go-lab]").forEach((btn) => {
      btn.addEventListener("click", () => actions.navigate("formula-konstruktoru"));
    });
  }

  /* =========================================================
   * VIEW 3: MADDƏLƏR KOLLEKSİYASI (Full 12-Compound Catalog)
   * ========================================================= */
  function renderCollectionView(container, state, actions) {
    const compounds = window.AtomKesf.DATA.COMPOUNDS;
    const filter = state.collectionFilter || "all";
    const unlockedCount = state.unlockedIds.length;
    const percent = Math.round((unlockedCount / compounds.length) * 100);

    const filtered = compounds.filter((c) => {
      const isUnlocked = state.unlockedIds.includes(c.id);
      if (filter === "unlocked") return isUnlocked;
      if (filter === "locked") return !isUnlocked;
      if (filter === "covalent") return c.bondCategory === "covalent";
      if (filter === "ionic") return c.bondCategory === "ionic";
      return true;
    });

    const filterBtns = [
      { id: "all", label: `Hamısı (${compounds.length})` },
      { id: "unlocked", label: `Açıq (${unlockedCount})` },
      { id: "locked", label: `Kilidli (${compounds.length - unlockedCount})` },
      { id: "covalent", label: "Kovalent" },
      { id: "ionic", label: "İon Rabitəsi" }
    ];

    const cardsHtml = filtered.map((c) => {
      const unlocked = state.unlockedIds.includes(c.id);
      const ac = accentClasses(c.accent);
      if (unlocked) {
        return `
          <div class="p-5 rounded-2xl bg-surface-container-low/90 border ${ac.border} ${ac.shadow} transition-all flex flex-col justify-between gap-4">
            <div class="flex items-center justify-between">
              <span class="px-2.5 py-0.5 rounded-full bg-tertiary/20 text-tertiary font-label-sm font-bold">Açıq ✅</span>
              <span class="text-xs font-bold ${ac.text}">${c.number} • +${c.xp} XP</span>
            </div>
            <div class="text-center py-2">
              <span class="font-headline-lg font-black ${ac.text} block">${c.formula}</span>
              <span class="font-title-md font-bold text-on-surface block mt-1">${c.commonName}</span>
              <span class="text-xs text-on-surface-variant block">${c.systematicName}</span>
              <span class="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-surface-container text-xs text-on-surface-variant font-mono">${c.structural}</span>
            </div>
            <p class="text-xs text-on-surface-variant leading-relaxed line-clamp-2">${c.role}</p>
            <div class="flex items-center gap-2 pt-2 border-t border-outline-variant/20">
              <button type="button" data-load-compound="${c.id}" class="flex-1 py-2 px-3 rounded-lg bg-primary/15 hover:bg-primary text-primary hover:text-on-primary text-xs font-bold transition-colors">
                Masada Göstər
              </button>
              <button type="button" data-detail-compound="${c.id}" class="py-2 px-3 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-semibold transition-colors">
                Pasport
              </button>
            </div>
          </div>
        `;
      }

      return `
        <div class="p-5 rounded-2xl bg-surface-container-lowest/75 border border-outline-variant/25 opacity-85 hover:opacity-100 hover:border-primary/40 transition-all flex flex-col justify-between gap-4">
          <div class="flex items-center justify-between">
            <span class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm font-bold">🔒 Kilidli</span>
            <span class="text-xs font-bold text-outline">${c.number} • +${c.xp} XP</span>
          </div>
          <div class="text-center py-2">
            <span class="font-headline-lg font-bold text-outline block">${c.formula}</span>
            <span class="font-title-md font-semibold text-on-surface-variant block mt-1">${c.shortName}</span>
            <span class="text-xs text-outline block mt-1">${c.bondLabel}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-surface-container-high/50 text-center text-xs text-primary font-semibold">
            İpucu: ${c.hint}
          </div>
          <button type="button" data-target-compound="${c.id}" class="w-full py-2 px-3 rounded-lg bg-secondary-container/35 hover:bg-secondary-container text-secondary-fixed text-xs font-bold border border-secondary/30 transition-colors">
            Hədəf Seç və Sintez Et →
          </button>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="max-w-7xl mx-auto flex flex-col gap-space-lg">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary/15 border border-tertiary/30 text-tertiary font-label-sm uppercase mb-2">
              <span class="material-symbols-outlined text-sm">auto_awesome</span>
              12 Kimyəvi Birləşmə Kataloqu
            </span>
            <h1 class="font-headline-lg text-headline-lg font-extrabold text-on-surface">Maddələr Kolleksiyası</h1>
            <p class="font-body-md text-on-surface-variant mt-1">Bütün 7–8-ci sinif kovalent və ion birləşmələrini kəşf edərək laboratoriyanı 100% tamamlayın.</p>
          </div>
          <div class="flex items-center gap-3 p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30">
            <div class="text-right">
              <span class="text-xs text-on-surface-variant block">Ümumi Tərəqqi</span>
              <span class="font-title-lg font-extrabold text-primary tabular-nums">${unlockedCount} / ${compounds.length} (${percent}%)</span>
            </div>
            <div class="w-28 h-3 rounded-full bg-surface-container-high overflow-hidden border border-outline-variant/30">
              <div class="h-full bg-gradient-to-r from-primary to-tertiary" style="width:${percent}%"></div>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          ${filterBtns.map((fb) => `
            <button type="button" data-col-filter="${fb.id}" class="px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${
              filter === fb.id
                ? "bg-primary text-on-primary border-primary shadow-[0_0_15px_rgba(76,215,246,0.35)]"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
            }">${fb.label}</button>
          `).join("")}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
          ${cardsHtml}
        </div>
      </div>
    `;

    container.querySelectorAll("[data-col-filter]").forEach((btn) => {
      btn.addEventListener("click", () => actions.setCollectionFilter(btn.getAttribute("data-col-filter")));
    });
    container.querySelectorAll("[data-load-compound]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.loadCompoundToLab(btn.getAttribute("data-load-compound"));
        actions.navigate("formula-konstruktoru");
      });
    });
    container.querySelectorAll("[data-detail-compound]").forEach((btn) => {
      btn.addEventListener("click", () => actions.openCompoundModal(btn.getAttribute("data-detail-compound")));
    });
    container.querySelectorAll("[data-target-compound]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.setTargetCompound(btn.getAttribute("data-target-compound"));
        actions.clearChamber();
        actions.navigate("formula-konstruktoru");
      });
    });
  }

  /* =========================================================
   * VIEW 4: TAPŞIRIQLAR & SINAQ (Interactive Quiz & Missions)
   * ========================================================= */
  function renderQuizView(container, state, actions) {
    const questions = window.AtomKesf.DATA.QUIZ_QUESTIONS;
    const answers = state.quizAnswers || {};
    const answeredCount = Object.keys(answers).length;
    const correctCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;

    const qCards = questions.map((q, idx) => {
      const userChoice = answers[q.id];
      const isAnswered = userChoice !== undefined;
      const isCorrect = userChoice === q.correctIndex;

      return `
        <div class="p-6 rounded-2xl glass-panel border ${
          !isAnswered ? "border-outline-variant/30" : isCorrect ? "border-tertiary/50" : "border-error/40"
        } flex flex-col gap-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <span class="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 text-primary font-extrabold text-sm flex items-center justify-center shrink-0">${idx + 1}</span>
              <h3 class="font-title-md text-title-md font-bold text-on-surface leading-snug">${q.question}</h3>
            </div>
            <span class="px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
              isAnswered && isCorrect ? "bg-tertiary/20 text-tertiary" : "bg-primary/10 text-primary"
            }">+${q.xp} XP</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${q.options.map((opt, optIdx) => {
              let optCls = "bg-surface-container/70 border-outline-variant/30 text-on-surface hover:border-primary/60 hover:bg-surface-container-high";
              if (isAnswered) {
                if (optIdx === q.correctIndex) {
                  optCls = "bg-tertiary/20 border-tertiary text-tertiary font-bold";
                } else if (optIdx === userChoice) {
                  optCls = "bg-error-container/40 border-error text-error";
                } else {
                  optCls = "bg-surface-container/40 border-outline-variant/15 text-on-surface-variant opacity-60";
                }
              }
              return `
                <button type="button" data-quiz-q="${q.id}" data-quiz-opt="${optIdx}" ${isAnswered ? "disabled" : ""}
                  class="text-left px-4 py-3 rounded-xl border text-sm transition-all flex items-center justify-between gap-2 ${optCls}">
                  <span>${opt}</span>
                  ${isAnswered && optIdx === q.correctIndex ? '<span class="material-symbols-outlined text-base">check_circle</span>' : ""}
                  ${isAnswered && optIdx === userChoice && optIdx !== q.correctIndex ? '<span class="material-symbols-outlined text-base">cancel</span>' : ""}
                </button>
              `;
            }).join("")}
          </div>

          ${isAnswered ? `
            <div class="p-3.5 rounded-xl text-xs leading-relaxed border ${
              isCorrect ? "bg-tertiary/10 border-tertiary/30 text-tertiary-fixed" : "bg-amber-500/10 border-amber-400/30 text-amber-200"
            }">
              <strong>${isCorrect ? "✅ Doğru cavab!" : "💡 İzah:"}</strong> ${q.explanation}
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="max-w-5xl mx-auto flex flex-col gap-space-lg">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/30 border border-secondary/35 text-secondary-fixed font-label-sm uppercase mb-2">
              <span class="material-symbols-outlined text-sm">quiz</span>
              7–8-ci Sinif Bilik Yoxlaması
            </span>
            <h1 class="font-headline-lg text-headline-lg font-extrabold text-on-surface">Tapşırıqlar &amp; İnteraktiv Sınaq</h1>
            <p class="font-body-md text-on-surface-variant mt-1">Hər düzgün cavab üçün +25 XP qazan və reytinqdə irəlilə!</p>
          </div>
          <div class="flex items-center gap-3">
            <div class="px-4 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm font-bold tabular-nums">
              Nəticə: <span class="text-tertiary">${correctCount}</span> / ${questions.length}
              <span class="text-xs text-on-surface-variant font-normal ml-1">(${answeredCount} cavablanıb)</span>
            </div>
            ${answeredCount > 0 ? `
              <button type="button" id="reset-quiz-btn" class="px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 hover:border-primary/50 text-xs font-semibold text-on-surface">
                Yenidən Başla
              </button>
            ` : ""}
          </div>
        </div>

        <div class="flex flex-col gap-4">
          ${qCards}
        </div>
      </div>
    `;

    container.querySelectorAll("[data-quiz-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.answerQuiz(btn.getAttribute("data-quiz-q"), Number(btn.getAttribute("data-quiz-opt")));
      });
    });

    const resetBtn = container.querySelector("#reset-quiz-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => actions.resetQuiz());
    }
  }

  /* =========================================================
   * VIEW 5: LİDERLƏR LÖVHƏSİ (Dedicated Supabase Leaderboard)
   * ========================================================= */
  function renderAvatarHtml(name, avatarUrl, sizeClass = "w-9 h-9", textSize = "text-xs") {
    const esc = window.AtomKesf.Auth.escapeHtml;
    const safeUrl = window.AtomKesf.Auth.safeAvatarUrl(avatarUrl);
    const initial = esc((name || "?").trim().charAt(0).toUpperCase() || "?");
    if (safeUrl) {
      return `<img src="${esc(safeUrl)}" alt="${esc(name)}" referrerpolicy="no-referrer" class="${sizeClass} rounded-full object-cover border border-primary/40 shrink-0" />`;
    }
    return `<span class="${sizeClass} rounded-full bg-gradient-to-br from-primary/25 to-secondary-container/40 border border-primary/35 flex items-center justify-center font-extrabold ${textSize} text-primary shrink-0">${initial}</span>`;
  }

  function renderLeaderboardView(container, state, actions) {
    const esc = window.AtomKesf.Auth.escapeHtml;
    const scope = state.leaderboardScope || "republic";
    const searchQuery = state.leaderboardSearch || "";
    const rankedAll = actions.getRankedLeaderboard(scope, "");
    const filteredRows = actions.getRankedLeaderboard(scope, searchQuery);
    const meRow = rankedAll.find((r) => r.isCurrentUser) || null;
    const myRank = meRow ? meRow.rank : null;
    const nextAbove = myRank && myRank > 1 ? rankedAll[myRank - 2] : null;
    const xpGap = nextAbove && meRow ? Math.max(1, nextAbove.xp - meRow.xp) : 0;
    const levelInfo = window.AtomKesf.Engine.getLevelForXp(state.xp);
    const totalCompounds = window.AtomKesf.DATA.COMPOUNDS.length;
    const realCount = rankedAll.filter((r) => r.isRealUser).length;

    const top3 = rankedAll.slice(0, 3);
    const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

    const podiumHtml = podiumOrder.map((row) => {
      const isFirst = row.rank === 1;
      const isSecond = row.rank === 2;
      const medal = isFirst ? "🥇" : isSecond ? "🥈" : "🥉";
      const borderStyle = isFirst
        ? "border-amber-400/60 bg-gradient-to-b from-amber-400/15 via-surface-container-low/95 to-surface-container-lowest/90 shadow-[0_0_35px_rgba(245,158,11,0.2)] lg:-translate-y-3"
        : isSecond
        ? "border-slate-300/45 bg-gradient-to-b from-slate-300/10 via-surface-container-low/90 to-surface-container-lowest/90"
        : "border-amber-700/50 bg-gradient-to-b from-amber-700/15 via-surface-container-low/90 to-surface-container-lowest/90";
      const badge = window.AtomKesf.Engine.getRankBadge(row.xp, row.rank);

      return `
        <div class="p-5 rounded-2xl border ${borderStyle} flex flex-col items-center text-center gap-3 relative transition-all">
          <div class="flex items-center justify-between w-full">
            <span class="text-xl">${medal}</span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${
              row.isRealUser
                ? "bg-primary/15 text-primary border border-primary/35"
                : "bg-surface-container-high text-on-surface-variant border border-outline-variant/30"
            }">${row.isRealUser ? "Google ✓" : "Demo"}</span>
          </div>
          <div class="relative">
            ${renderAvatarHtml(row.name, row.avatarUrl, isFirst ? "w-16 h-16" : "w-14 h-14", "text-lg")}
            ${isFirst ? '<span class="absolute -top-3 -right-2 text-xl">👑</span>' : ""}
          </div>
          <div>
            <div class="font-title-md font-extrabold text-on-surface flex items-center justify-center gap-1.5 flex-wrap">
              <span>${esc(row.name)}</span>
              ${row.isCurrentUser ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary font-bold">Sən</span>' : ""}
            </div>
            <div class="text-xs text-on-surface-variant mt-0.5">${esc(row.grade)} • ${esc(row.school)}</div>
          </div>
          <div class="flex items-center justify-center gap-3 w-full pt-2 border-t border-outline-variant/20 tabular-nums">
            <div>
              <span class="text-[10px] uppercase text-on-surface-variant block">XP Balı</span>
              <span class="font-mono font-black text-lg text-tertiary">${row.xp}</span>
            </div>
            <div class="w-px h-7 bg-outline-variant/25"></div>
            <div>
              <span class="text-[10px] uppercase text-on-surface-variant block">Kəşflər</span>
              <span class="font-bold text-base text-primary">${row.discoveries}/${totalCompounds}</span>
            </div>
          </div>
          <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}">${badge.label}</span>
        </div>
      `;
    }).join("");

    const rowsHtml = filteredRows.length
      ? filteredRows.map((row) => {
          const badge = window.AtomKesf.Engine.getRankBadge(row.xp, row.rank);
          let rankCircle = "bg-surface-container-high text-on-surface-variant";
          if (row.rank === 1) rankCircle = "bg-amber-400/20 border border-amber-400 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.3)]";
          else if (row.rank === 2) rankCircle = "bg-slate-300/20 border border-slate-300 text-slate-200";
          else if (row.rank === 3) rankCircle = "bg-amber-700/30 border border-amber-600 text-amber-400";

          const rowBg = row.isCurrentUser
            ? "bg-tertiary/12 hover:bg-tertiary/18 ring-1 ring-inset ring-tertiary/30"
            : row.rank === 1
            ? "bg-primary/5 hover:bg-primary/10"
            : "hover:bg-surface-container/80";

          return `
            <tr class="${rowBg} transition-colors">
              <td class="py-3.5 px-3">
                <span class="w-8 h-8 rounded-full ${rankCircle} flex items-center justify-center font-bold text-xs tabular-nums">${row.rank}</span>
              </td>
              <td class="py-3.5 px-3">
                <div class="flex items-center gap-3">
                  ${renderAvatarHtml(row.name, row.avatarUrl, "w-9 h-9", "text-xs")}
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="font-title-md text-sm ${row.rank === 1 || row.isCurrentUser ? "font-bold" : "font-semibold"} text-on-surface truncate">${esc(row.name)}</span>
                      ${row.rank === 1 ? '<span class="text-xs">👑</span>' : ""}
                      ${row.isCurrentUser ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary font-bold">Sən</span>' : ""}
                      <span class="text-[10px] px-1.5 py-0.5 rounded ${
                        row.isRealUser
                          ? "bg-primary/15 text-primary border border-primary/25"
                          : "bg-surface-container-high text-outline"
                      }">${row.isRealUser ? "Google" : "Demo"}</span>
                    </div>
                    <div class="text-xs text-on-surface-variant truncate max-w-[240px]">${esc(row.school)}</div>
                  </div>
                </div>
              </td>
              <td class="py-3.5 px-2 text-on-surface-variant font-medium whitespace-nowrap">${esc(row.grade)}</td>
              <td class="py-3.5 px-2 font-semibold text-primary tabular-nums whitespace-nowrap">${row.discoveries} / ${totalCompounds}</td>
              <td class="py-3.5 px-2 whitespace-nowrap">
                <span class="font-mono font-extrabold text-tertiary tabular-nums">${row.xp} XP</span>
              </td>
              <td class="py-3.5 px-3 text-right whitespace-nowrap">
                <span class="px-2.5 py-1 rounded-full border font-label-sm text-label-sm font-bold ${badge.cls}">
                  ${badge.label}
                </span>
              </td>
            </tr>
          `;
        }).join("")
      : `
        <tr>
          <td colspan="6" class="py-10 text-center text-on-surface-variant">
            Axtarışa uyğun iştirakçı tapılmadı.
          </td>
        </tr>
      `;

    container.innerHTML = `
      <div class="max-w-7xl mx-auto flex flex-col gap-space-lg">
        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 font-label-sm uppercase mb-2">
              <span class="material-symbols-outlined text-sm">emoji_events</span>
              Supabase Canlı Reytinq Sistemi
            </span>
            <h1 class="font-headline-lg text-headline-lg font-extrabold text-on-surface">Liderlər Lövhəsi</h1>
            <p class="font-body-md text-on-surface-variant mt-1">
              Həm öz topladığın XP balını və sıranı, həm də digər kimyaçıların reytinqini canlı izlə.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button type="button" id="lb-view-refresh-btn" class="px-4 py-2.5 rounded-xl bg-surface-container-high hover:border-primary/60 border border-outline-variant/40 text-on-surface text-xs font-bold flex items-center gap-2 transition-all">
              <span class="material-symbols-outlined text-base ${state.isLoadingLeaderboard ? "animate-spin text-primary" : ""}">refresh</span>
              <span>${state.isLoadingLeaderboard ? "Yenilənir..." : "Supabase-dən Yenilə"}</span>
            </button>
            <button type="button" id="lb-view-go-lab-btn" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-primary text-on-primary font-extrabold text-xs flex items-center gap-1.5 shadow-[0_0_18px_rgba(6,182,212,0.35)]">
              <span class="material-symbols-outlined text-base">bolt</span>
              <span>XP Qazanmaq üçün Sintez Et</span>
            </button>
          </div>
        </div>

        <!-- Personal Rank Card ("Sənin Reytinqin") -->
        <div class="p-5 sm:p-6 rounded-2xl glass-panel border border-primary/40 shadow-[0_0_35px_rgba(6,182,212,0.16)] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div class="flex items-center gap-4">
            ${renderAvatarHtml(state.studentName, state.avatarUrl, "w-16 h-16", "text-xl")}
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs font-bold uppercase tracking-wider text-primary">Sənin Cari Reytinqin</span>
                <span class="px-2 py-0.5 rounded-full bg-tertiary/15 border border-tertiary/35 text-tertiary text-[11px] font-bold">Səviyyə ${levelInfo.level}: ${levelInfo.title}</span>
              </div>
              <h2 class="font-headline-md font-extrabold text-on-surface mt-0.5">${esc(state.studentName)}</h2>
              <p class="text-xs text-on-surface-variant">${esc(state.studentGrade)} • ${esc(state.studentSchool)}</p>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3 w-full lg:w-auto tabular-nums">
            <div class="px-4 py-3 rounded-xl bg-surface-container-lowest/80 border border-amber-400/35 text-center">
              <span class="text-[11px] text-on-surface-variant uppercase block">Sıran</span>
              <span class="font-headline-md font-black text-amber-300">${myRank ? `#${myRank}` : "—"}</span>
            </div>
            <div class="px-4 py-3 rounded-xl bg-surface-container-lowest/80 border border-tertiary/35 text-center">
              <span class="text-[11px] text-on-surface-variant uppercase block">Toplanan Bal</span>
              <span class="font-headline-md font-black text-tertiary">${state.xp} XP</span>
            </div>
            <div class="px-4 py-3 rounded-xl bg-surface-container-lowest/80 border border-primary/35 text-center">
              <span class="text-[11px] text-on-surface-variant uppercase block">Kəşflər</span>
              <span class="font-headline-md font-black text-primary">${state.unlockedIds.length}/${totalCompounds}</span>
            </div>
          </div>

          <div class="w-full lg:w-64 p-3.5 rounded-xl bg-surface-container/75 border border-outline-variant/25">
            ${nextAbove ? `
              <span class="text-[11px] font-bold uppercase text-secondary-fixed block">Növbəti Hədəf Pillə</span>
              <p class="text-xs text-on-surface mt-1 leading-relaxed">
                <strong>#${nextAbove.rank} ${esc(nextAbove.name)}</strong> istifadəçisini keçmək üçün <strong class="text-tertiary">+${xpGap} XP</strong> lazımdır!
              </p>
            ` : `
              <span class="text-[11px] font-bold uppercase text-amber-300 block">Lider Statusu 👑</span>
              <p class="text-xs text-on-surface mt-1 leading-relaxed">
                Hazırda bu filtr üzrə <strong>1-ci yerdəsən!</strong> Yeni tapşırıqlarla fərqi qoru.
              </p>
            `}
          </div>
        </div>

        <!-- Top 3 Podium -->
        ${podiumOrder.length ? `
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            ${podiumHtml}
          </div>
        ` : ""}

        <!-- Scope Tabs & Search -->
        <div class="glass-panel rounded-2xl border border-outline-variant/30 p-5 sm:p-6 flex flex-col gap-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-outline-variant/20 pb-4">
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex p-1 rounded-xl bg-surface-container-highest/60 border border-outline-variant/20">
                <button type="button" data-lb-view-scope="republic" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${scope === "republic" ? "bg-primary-container text-on-primary font-bold" : "text-on-surface-variant hover:text-on-surface"}">Respublika (Hamısı)</button>
                <button type="button" data-lb-view-scope="school" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${scope === "school" ? "bg-primary-container text-on-primary font-bold" : "text-on-surface-variant hover:text-on-surface"}">Məktəb Üzrə</button>
                <button type="button" data-lb-view-scope="class" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${scope === "class" ? "bg-primary-container text-on-primary font-bold" : "text-on-surface-variant hover:text-on-surface"}">Sinif (${esc(state.studentGrade)})</button>
              </div>
              <span class="text-xs text-on-surface-variant px-2.5 py-1 rounded-full bg-surface-container-high border border-outline-variant/25 tabular-nums">
                Cəmi ${rankedAll.length} iştirakçı (${realCount} Google istifadəçisi)
              </span>
            </div>

            <div class="relative w-full md:w-64">
              <span class="material-symbols-outlined text-base text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">search</span>
              <input id="lb-search-input" type="search" value="${esc(searchQuery)}" placeholder="Ad və ya məktəb axtar..."
                class="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/40 focus:border-primary focus:outline-none text-xs text-on-surface placeholder:text-outline" />
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-outline-variant/20 text-on-surface-variant font-label-sm uppercase tracking-wider">
                  <th class="py-3 px-3">Sıra</th>
                  <th class="py-3 px-3">İştirakçı</th>
                  <th class="py-3 px-2">Sinif</th>
                  <th class="py-3 px-2">Kəşflər</th>
                  <th class="py-3 px-2">Toplanan XP</th>
                  <th class="py-3 px-3 text-right">Status / Nişan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant/15 text-sm">
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-lb-view-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        actions.setLeaderboardScope(btn.getAttribute("data-lb-view-scope"));
      });
    });

    const searchInput = container.querySelector("#lb-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        actions.setLeaderboardSearch(e.target.value);
      });
    }

    container.querySelector("#lb-view-refresh-btn")?.addEventListener("click", () => {
      actions.refreshRemoteData(true);
    });

    container.querySelector("#lb-view-go-lab-btn")?.addEventListener("click", () => {
      actions.navigate("formula-konstruktoru");
    });
  }

  /* =========================================================
   * VIEW 6: MÜƏLLİM PANELİ (Teacher Journal & Analytics)
   * ========================================================= */
  function renderTeacherView(container, state, actions) {
    const esc = window.AtomKesf.Auth.escapeHtml;
    const journal = actions.getCombinedJournal ? actions.getCombinedJournal() : (state.journal || []);
    const allLb = actions.getRankedLeaderboard ? actions.getRankedLeaderboard("republic", "") : state.leaderboard;
    const filterGrade = state.teacherGradeFilter || "all";
    const filteredJournal = filterGrade === "all" ? journal : journal.filter((j) => j.grade === filterGrade);
    const totalStudents = new Set(allLb.map((s) => s.id || s.name)).size;
    const avgXp = allLb.length
      ? Math.round(allLb.reduce((sum, s) => sum + s.xp, 0) / allLb.length)
      : 0;

    container.innerHTML = `
      <div class="max-w-7xl mx-auto flex flex-col gap-space-lg">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 font-label-sm uppercase mb-2">
              <span class="material-symbols-outlined text-sm">supervisor_account</span>
              Müəllim Nəzarət və Jurnal Sistemi
            </span>
            <h1 class="font-headline-lg text-headline-lg font-extrabold text-on-surface">Müəllim Paneli</h1>
            <p class="font-body-md text-on-surface-variant mt-1">Şagirdlərin laboratoriya sintezlərini canlı izləyin, siniflər üzrə filtrləyin və hesabatı CSV formatında yükləyin.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button type="button" id="export-csv-btn" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-tertiary-container to-tertiary text-on-tertiary font-extrabold text-sm flex items-center gap-2 shadow-[0_0_20px_rgba(78,222,163,0.35)]">
              <span class="material-symbols-outlined text-lg">download</span>
              <span>Jurnalı CSV Yüklə</span>
            </button>
            <button type="button" id="reset-demo-btn" class="px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 hover:border-error/50 text-on-surface-variant hover:text-error text-xs font-semibold flex items-center gap-1.5">
              <span class="material-symbols-outlined text-base">delete_sweep</span>
              <span>Öz Tərəqqimi Sıfırla</span>
            </button>
          </div>
        </div>

        <!-- KPI Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div class="p-5 rounded-2xl glass-panel border border-outline-variant/30">
            <span class="text-xs text-on-surface-variant uppercase font-bold">Aktiv Şagirdlər</span>
            <div class="font-headline-lg font-extrabold text-primary mt-1">${totalStudents} şagird</div>
          </div>
          <div class="p-5 rounded-2xl glass-panel border border-outline-variant/30">
            <span class="text-xs text-on-surface-variant uppercase font-bold">Qeydə Alınmış Sintezlər</span>
            <div class="font-headline-lg font-extrabold text-tertiary mt-1">${journal.length} təcrübə</div>
          </div>
          <div class="p-5 rounded-2xl glass-panel border border-outline-variant/30">
            <span class="text-xs text-on-surface-variant uppercase font-bold">Orta Sinif XP</span>
            <div class="font-headline-lg font-extrabold text-secondary-fixed mt-1">${avgXp} XP</div>
          </div>
          <div class="p-5 rounded-2xl glass-panel border border-outline-variant/30">
            <span class="text-xs text-on-surface-variant uppercase font-bold">Cari Şagird Tərəqqisi</span>
            <div class="font-headline-lg font-extrabold text-amber-300 mt-1">${state.unlockedIds.length} / ${window.AtomKesf.DATA.COMPOUNDS.length}</div>
          </div>
        </div>

        <!-- Journal Table -->
        <div class="glass-panel rounded-2xl border border-outline-variant/30 p-6 flex flex-col gap-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
            <h2 class="font-title-lg font-bold text-on-surface flex items-center gap-2">
              <span class="material-symbols-outlined text-primary">assignment_turned_in</span>
              <span>Elektron Laboratoriya Jurnalı</span>
            </h2>
            <div class="flex flex-wrap items-center gap-1.5">
              ${["all", "7B", "7A", "8A", "8B", "Digər"].map((g) => `
                <button type="button" data-teacher-grade="${g}" class="px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  filterGrade === g ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                }">${g === "all" ? "Bütün Siniflər" : g}</button>
              `).join("")}
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-outline-variant/20 text-on-surface-variant font-label-sm uppercase">
                  <th class="py-3 px-3">Şagird</th>
                  <th class="py-3 px-2">Sinif</th>
                  <th class="py-3 px-3">Sintez Edilmiş Maddə</th>
                  <th class="py-3 px-2">Rabitə Növü</th>
                  <th class="py-3 px-2">XP</th>
                  <th class="py-3 px-2">Vaxt</th>
                  <th class="py-3 px-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant/15 text-sm">
                ${filteredJournal.length ? filteredJournal.map((row) => `
                  <tr class="hover:bg-surface-container/60 transition-colors">
                    <td class="py-3 px-3 font-semibold text-on-surface">${esc(row.studentName)}</td>
                    <td class="py-3 px-2 text-on-surface-variant">${esc(row.grade)}</td>
                    <td class="py-3 px-3 font-bold text-primary">${esc(row.compound)}</td>
                    <td class="py-3 px-2 text-on-surface-variant">${esc(row.bondType)}</td>
                    <td class="py-3 px-2 font-mono font-bold text-tertiary">+${row.xp} XP</td>
                    <td class="py-3 px-2 text-xs text-on-surface-variant">${esc(row.timestamp)}</td>
                    <td class="py-3 px-2 text-right">
                      <span class="px-2.5 py-0.5 rounded-full bg-tertiary/15 border border-tertiary/35 text-tertiary text-xs font-bold">${esc(row.status)}</span>
                    </td>
                  </tr>
                `).join("") : `
                  <tr>
                    <td colspan="7" class="py-8 text-center text-on-surface-variant">Bu sinif üzrə hələ qeyd yoxdur.</td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-teacher-grade]").forEach((btn) => {
      btn.addEventListener("click", () => actions.setTeacherGradeFilter(btn.getAttribute("data-teacher-grade")));
    });
    const exportBtn = container.querySelector("#export-csv-btn");
    if (exportBtn) exportBtn.addEventListener("click", () => actions.exportJournalCsv());
    const resetDemoBtn = container.querySelector("#reset-demo-btn");
    if (resetDemoBtn) resetDemoBtn.addEventListener("click", () => actions.resetAllData());
  }

  return {
    accentClasses,
    renderAvatarHtml,
    renderElementsView,
    renderCollectionView,
    renderQuizView,
    renderLeaderboardView,
    renderTeacherView
  };
})();
