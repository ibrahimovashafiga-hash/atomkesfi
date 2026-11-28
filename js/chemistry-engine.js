/* AtomKəşf — Chemistry Valency Engine & Pedagogical Feedback */
window.AtomKesf = window.AtomKesf || {};

window.AtomKesf.Engine = (function () {
  function getElement(symbol) {
    return window.AtomKesf.DATA.ELEMENTS.find((e) => e.symbol === symbol) || null;
  }

  function normalizeCounts(atomCounts) {
    const clean = {};
    Object.keys(atomCounts || {}).forEach((sym) => {
      const n = Number(atomCounts[sym]) || 0;
      if (n > 0) clean[sym] = n;
    });
    return clean;
  }

  function sameComposition(a, b) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => a[k] === b[k]);
  }

  function findMatchingCompound(cleanCounts) {
    const { COMPOUNDS, BONUS_COMPOUNDS } = window.AtomKesf.DATA;
    const mainMatch = COMPOUNDS.find((c) => sameComposition(c.composition, cleanCounts));
    if (mainMatch) return { compound: mainMatch, isBonus: false };
    const bonusMatch = BONUS_COMPOUNDS.find((c) => sameComposition(c.composition, cleanCounts));
    if (bonusMatch) return { compound: bonusMatch, isBonus: true };
    return { compound: null, isBonus: false };
  }

  function formatCompositionText(cleanCounts) {
    const entries = Object.entries(cleanCounts);
    if (!entries.length) return "Boş kamera";
    return entries.map(([sym, count]) => `${count}${sym}`).join(" + ");
  }

  function getLevelForXp(xp) {
    const levels = window.AtomKesf.DATA.LEVELS;
    let current = levels[0];
    for (let i = 0; i < levels.length; i++) {
      if (xp >= levels[i].minXp) current = levels[i];
    }
    return current;
  }

  function getRankBadge(xp, rank) {
    if (rank === 1 || xp >= 600) {
      return {
        label: "🥇 Baş Kimyaçı",
        cls: "bg-amber-400/15 border-amber-400/40 text-amber-300"
      };
    }
    if (rank === 2 || xp >= 480) {
      return {
        label: "🥈 Laboratoriya Ustası",
        cls: "bg-slate-400/15 border-slate-400/40 text-slate-200"
      };
    }
    if (rank === 3 || xp >= 400) {
      return {
        label: "🥉 Fəal Tədqiqatçı",
        cls: "bg-amber-600/15 border-amber-600/40 text-amber-300"
      };
    }
    return {
      label: "🔬 Gənc Təcrübəçi",
      cls: "bg-secondary-container/20 border-secondary/30 text-secondary-fixed"
    };
  }

  /**
   * Computes a friendly Azerbaijani pedagogical hint when a student's atoms are incomplete or mismatched.
   */
  function buildHint(cleanCounts, audit) {
    const { COMPOUNDS } = window.AtomKesf.DATA;
    const keys = Object.keys(cleanCounts);
    if (keys.length === 0) {
      return "Sol paneldən ən azı iki element seçərək sintez kamerasına əlavə et.";
    }

    // Check if current selection is a strict subset of a known curriculum compound
    const possibleTargets = COMPOUNDS.filter((c) => {
      const cKeys = Object.keys(c.composition);
      return keys.every((k) => c.composition[k] && cleanCounts[k] <= c.composition[k]);
    });

    if (possibleTargets.length > 0) {
      // Pick the closest target (fewest missing atoms)
      possibleTargets.sort((a, b) => {
        const missA = Object.entries(a.composition).reduce((s, [k, v]) => s + (v - (cleanCounts[k] || 0)), 0);
        const missB = Object.entries(b.composition).reduce((s, [k, v]) => s + (v - (cleanCounts[k] || 0)), 0);
        return missA - missB;
      });
      const target = possibleTargets[0];
      const missingParts = [];
      Object.entries(target.composition).forEach(([k, req]) => {
        const diff = req - (cleanCounts[k] || 0);
        if (diff > 0) {
          const el = getElement(k);
          missingParts.push(`${diff} ədəd ${el ? el.name : k} (${k})`);
        }
      });
      if (missingParts.length > 0) {
        return `${target.shortName} (${target.formula}) sintez etmək üçün əlavə et: ${missingParts.join(" və ")}.`;
      }
    }

    if (keys.length === 1) {
      const el = getElement(keys[0]);
      return `Hazırda yalnız ${el.name} (${el.valencyRoman} valentli) var. Birləşmə yaratmaq üçün başqa bir uyğun element əlavə et.`;
    }

    if (keys.length === 2) {
      const [a, b] = audit;
      if (a.totalUnits !== b.totalUnits) {
        return `${a.name} (${a.totalUnits} rabitə vahidi) və ${b.name} (${b.totalUnits} rabitə vahidi) balanslaşmır. Rabitə vahidləri bərabər olmalıdır!`;
      }
      return "Bu iki elementin (məsələn, iki metalın) birləşməsi bu laboratoriya proqramında stabil rabitə yaratmır. Metal + Qeyri-metal və ya iki Qeyri-metal sına!";
    }

    return "7–8-ci sinif binar (iki elementli) birləşmə qaydalarına görə eyni anda 2 fərqli element növü seçməyiniz tövsiyə olunur.";
  }

  /**
   * Analyzes the current reaction chamber state in real time.
   */
  function analyzeChamber(atomCounts) {
    const clean = normalizeCounts(atomCounts);
    const keys = Object.keys(clean);
    const totalAtoms = Object.values(clean).reduce((a, b) => a + b, 0);

    const audit = keys.map((sym) => {
      const el = getElement(sym);
      return {
        symbol: sym,
        name: el.name,
        count: clean[sym],
        valency: el.valency,
        valencyRoman: el.valencyRoman,
        totalUnits: clean[sym] * el.valency,
        textClass: el.textClass,
        hex: el.hex
      };
    });

    if (totalAtoms === 0) {
      return {
        cleanCounts: clean,
        totalAtoms: 0,
        status: "empty",
        statusText: "Atom gözlənilir",
        balancePercent: 0,
        balanceLabel: "Gözləyir",
        matchedCompound: null,
        isBonus: false,
        audit,
        hint: buildHint(clean, audit)
      };
    }

    const { compound, isBonus } = findMatchingCompound(clean);
    if (compound) {
      return {
        cleanCounts: clean,
        totalAtoms,
        status: "ready",
        statusText: `Rabitə Hazırdır: ${formatCompositionText(clean)}`,
        balancePercent: 100,
        balanceLabel: "100% Balanslaşdırılmış",
        matchedCompound: compound,
        isBonus,
        audit,
        hint: "Valentlik qaydası tam ödənildi! Heç bir sərbəst rabitə qalmadı."
      };
    }

    // Calculate approximate balance percentage for 2-element mixtures
    let balancePercent = 0;
    if (audit.length === 1) {
      balancePercent = 25;
    } else if (audit.length === 2) {
      const minU = Math.min(audit[0].totalUnits, audit[1].totalUnits);
      const maxU = Math.max(audit[0].totalUnits, audit[1].totalUnits);
      balancePercent = maxU > 0 ? Math.min(95, Math.round((minU / maxU) * 100)) : 0;
    } else {
      balancePercent = 40;
    }

    return {
      cleanCounts: clean,
      totalAtoms,
      status: "unbalanced",
      statusText: `Valentlik Yarımçıq: ${formatCompositionText(clean)}`,
      balancePercent,
      balanceLabel: `${balancePercent}% Tamamlanmayıb`,
      matchedCompound: null,
      isBonus: false,
      audit,
      hint: buildHint(clean, audit)
    };
  }

  return {
    getElement,
    normalizeCounts,
    analyzeChamber,
    formatCompositionText,
    getLevelForXp,
    getRankBadge
  };
})();
