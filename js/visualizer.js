/* AtomKəşf — Dynamic SVG Molecular Bond & Bohr Orbital Visualizer */
window.AtomKesf = window.AtomKesf || {};

window.AtomKesf.Visualizer = (function () {
  const WIDTH = 320;
  const HEIGHT = 270;

  function getEl(symbol) {
    return window.AtomKesf.Engine.getElement(symbol);
  }

  /**
   * Builds coordinates & bond descriptors for known geometries or arbitrary unbonded atoms.
   */
  function buildLayout(analysis) {
    const { cleanCounts, matchedCompound } = analysis;
    const nodes = [];
    const bonds = [];

    if (analysis.totalAtoms === 0) {
      return { nodes, bonds, empty: true };
    }

    if (matchedCompound) {
      const comp = matchedCompound;
      const geo = comp.geometry;
      const entries = Object.entries(cleanCounts);

      if (geo === "bent" || geo === "bent-ionic") {
        // 1 central atom (bottom center) + 2 outer atoms (top left & top right) — matches H2O Stitch design
        const centerSym = comp.centralAtom;
        const outerSym = entries.find(([s]) => s !== centerSym)[0];
        const centerEl = getEl(centerSym);
        const outerEl = getEl(outerSym);
        const isIonic = comp.bondCategory === "ionic";

        nodes.push({
          id: "c0",
          symbol: centerSym,
          el: centerEl,
          x: 160,
          y: 174,
          size: "lg",
          label: `Mərkəzi Atom (${centerEl.name})`,
          badge: `${centerEl.valencyRoman} Valent`,
          lonePairs: !isIonic && (centerSym === "O" || centerSym === "S"),
          charge: isIonic ? "2−" : null
        });
        nodes.push({
          id: "o1",
          symbol: outerSym,
          el: outerEl,
          x: 68,
          y: 78,
          size: "md",
          label: `${outerEl.name} 1`,
          badge: outerEl.valencyRoman,
          charge: isIonic ? "+" : null
        });
        nodes.push({
          id: "o2",
          symbol: outerSym,
          el: outerEl,
          x: 252,
          y: 78,
          size: "md",
          label: `${outerEl.name} 2`,
          badge: outerEl.valencyRoman,
          charge: isIonic ? "+" : null
        });

        bonds.push({ from: nodes[1], to: nodes[0], order: 1, ionic: isIonic });
        bonds.push({ from: nodes[2], to: nodes[0], order: 1, ionic: isIonic });
        return { nodes, bonds, empty: false };
      }

      if (geo === "linear-triatomic" || geo === "linear-triatomic-ionic") {
        const centerSym = comp.centralAtom;
        const outerSym = entries.find(([s]) => s !== centerSym)[0];
        const centerEl = getEl(centerSym);
        const outerEl = getEl(outerSym);
        const isIonic = comp.bondCategory === "ionic";

        nodes.push({
          id: "c0",
          symbol: centerSym,
          el: centerEl,
          x: 160,
          y: 132,
          size: "lg",
          label: `Mərkəzi (${centerEl.name})`,
          badge: `${centerEl.valencyRoman} Valent`,
          charge: isIonic ? "2+" : null
        });
        nodes.push({
          id: "o1",
          symbol: outerSym,
          el: outerEl,
          x: 56,
          y: 132,
          size: "md",
          label: `${outerEl.name} 1`,
          badge: outerEl.valencyRoman,
          charge: isIonic ? "−" : null
        });
        nodes.push({
          id: "o2",
          symbol: outerSym,
          el: outerEl,
          x: 264,
          y: 132,
          size: "md",
          label: `${outerEl.name} 2`,
          badge: outerEl.valencyRoman,
          charge: isIonic ? "−" : null
        });

        bonds.push({ from: nodes[1], to: nodes[0], order: comp.bondOrder || 1, ionic: isIonic });
        bonds.push({ from: nodes[2], to: nodes[0], order: comp.bondOrder || 1, ionic: isIonic });
        return { nodes, bonds, empty: false };
      }

      if (geo === "tetrahedral") {
        const centerSym = comp.centralAtom;
        const outerSym = entries.find(([s]) => s !== centerSym)[0];
        const centerEl = getEl(centerSym);
        const outerEl = getEl(outerSym);

        nodes.push({
          id: "c0",
          symbol: centerSym,
          el: centerEl,
          x: 160,
          y: 134,
          size: "lg",
          label: centerEl.name,
          badge: `${centerEl.valencyRoman} Valent`
        });

        const coords = [
          { x: 160, y: 40 },
          { x: 66, y: 120 },
          { x: 254, y: 120 },
          { x: 160, y: 224 }
        ];
        coords.forEach((pt, idx) => {
          nodes.push({
            id: `o${idx}`,
            symbol: outerSym,
            el: outerEl,
            x: pt.x,
            y: pt.y,
            size: "sm",
            label: `${outerEl.name} ${idx + 1}`,
            badge: outerEl.valencyRoman
          });
          bonds.push({ from: nodes[nodes.length - 1], to: nodes[0], order: 1, ionic: false });
        });
        return { nodes, bonds, empty: false };
      }

      if (geo === "diatomic-ionic" || geo === "diatomic-covalent") {
        const isIonic = geo === "diatomic-ionic";
        let leftSym, rightSym;
        if (entries.length === 1) {
          leftSym = entries[0][0];
          rightSym = entries[0][0];
        } else {
          leftSym = comp.centralAtom;
          rightSym = entries.find(([s]) => s !== leftSym)[0];
        }
        const leftEl = getEl(leftSym);
        const rightEl = getEl(rightSym);

        nodes.push({
          id: "n1",
          symbol: leftSym,
          el: leftEl,
          x: 84,
          y: 132,
          size: "lg",
          label: leftEl.name,
          badge: `${leftEl.valencyRoman} Valent`,
          charge: isIonic ? (leftEl.valency === 2 ? "2+" : "+") : null
        });
        nodes.push({
          id: "n2",
          symbol: rightSym,
          el: rightEl,
          x: 236,
          y: 132,
          size: "lg",
          label: rightEl.name,
          badge: `${rightEl.valencyRoman} Valent`,
          charge: isIonic ? (rightEl.valency === 2 ? "2−" : "−") : null
        });
        bonds.push({ from: nodes[0], to: nodes[1], order: comp.bondOrder || 1, ionic: isIonic });
        return { nodes, bonds, empty: false };
      }
    }

    // Generic / Unbalanced Layout: place atoms neatly in a ring around center
    const flatAtoms = [];
    Object.entries(cleanCounts).forEach(([sym, count]) => {
      for (let i = 0; i < count; i++) {
        flatAtoms.push({ sym, index: i + 1 });
      }
    });

    if (flatAtoms.length === 1) {
      const el = getEl(flatAtoms[0].sym);
      nodes.push({
        id: "g0",
        symbol: el.symbol,
        el,
        x: 160,
        y: 132,
        size: "lg",
        label: el.name,
        badge: `${el.valencyRoman} Valent`,
        pending: true
      });
    } else {
      const radius = flatAtoms.length <= 3 ? 78 : 92;
      flatAtoms.forEach((item, idx) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * idx) / flatAtoms.length;
        const el = getEl(item.sym);
        nodes.push({
          id: `g${idx}`,
          symbol: el.symbol,
          el,
          x: Math.round(160 + radius * Math.cos(angle)),
          y: Math.round(134 + radius * Math.sin(angle) * 0.85),
          size: flatAtoms.length > 4 ? "sm" : "md",
          label: `${el.name} ${item.index}`,
          badge: el.valencyRoman,
          pending: true
        });
      });

      // Subtle dashed preview connectors to center
      for (let i = 1; i < nodes.length; i++) {
        bonds.push({ from: nodes[0], to: nodes[i], order: 1, pending: true });
      }
    }

    return { nodes, bonds, empty: false };
  }

  /**
   * Renders the dynamic SVG bonds + interactive atom nodes inside #molecule-canvas.
   */
  function renderChamber(containerEl, analysis, onRemoveAtom) {
    if (!containerEl) return;
    const layout = buildLayout(analysis);

    if (layout.empty) {
      containerEl.innerHTML = `
        <div class="flex flex-col items-center justify-center text-center px-6 py-8 rounded-2xl border border-dashed border-primary/30 bg-surface-container-low/40 max-w-[260px]">
          <div class="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center mb-3 text-primary animate-pulse">
            <span class="material-symbols-outlined text-3xl">add_circle</span>
          </div>
          <p class="font-title-md text-title-md text-on-surface font-bold">Sintez Kamerası Boşdur</p>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">
            Sol paneldən element kartlarına klikləyərək atomları reaksiya masasına əlavə et.
          </p>
        </div>
      `;
      return;
    }

    // Build SVG bond lines
    let defsHtml = `
      <filter id="laserGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3" result="glow"></feGaussianBlur>
        <feComposite in="SourceGraphic" in2="glow" operator="over"></feComposite>
      </filter>
    `;

    let linesHtml = "";
    layout.bonds.forEach((b, idx) => {
      const x1 = b.from.x;
      const y1 = b.from.y;
      const x2 = b.to.x;
      const y2 = b.to.y;
      const gradId = `bondGrad_${idx}`;

      if (b.pending) {
        linesHtml += `
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="#f59e0b" stroke-opacity="0.45" stroke-width="2.5" stroke-dasharray="5,6" />
        `;
        return;
      }

      defsHtml += `
        <linearGradient id="${gradId}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${b.from.el.hex}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="${b.to.el.hex}" stop-opacity="0.95" />
        </linearGradient>
      `;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      if (b.order === 2) {
        const offset = 6;
        linesHtml += `
          <line class="bond-energy-line" x1="${x1 + nx * offset}" y1="${y1 + ny * offset}" x2="${x2 + nx * offset}" y2="${y2 + ny * offset}"
            stroke="url(#${gradId})" stroke-width="3.5" stroke-dasharray="7,4" filter="url(#laserGlow)" />
          <line class="bond-energy-line" x1="${x1 - nx * offset}" y1="${y1 - ny * offset}" x2="${x2 - nx * offset}" y2="${y2 - ny * offset}"
            stroke="url(#${gradId})" stroke-width="3.5" stroke-dasharray="7,4" filter="url(#laserGlow)" />
        `;
      } else {
        linesHtml += `
          <line class="bond-energy-line" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="url(#${gradId})" stroke-width="4" stroke-dasharray="${b.ionic ? "3,5" : "6,4"}" filter="url(#laserGlow)" />
        `;
      }

      // Shared electron dots along the bond
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      if (b.ionic) {
        linesHtml += `
          <circle cx="${mx}" cy="${my}" r="5" fill="#fbbf24" filter="url(#laserGlow)" />
          <text x="${mx}" y="${my - 10}" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="700">e⁻ →</text>
        `;
      } else {
        const dotOffset = 6;
        linesHtml += `
          <circle cx="${mx - (dx / len) * dotOffset}" cy="${my - (dy / len) * dotOffset}" r="4.2" fill="${b.from.el.hex}" filter="url(#laserGlow)" />
          <circle cx="${mx + (dx / len) * dotOffset}" cy="${my + (dy / len) * dotOffset}" r="4.2" fill="${b.to.el.hex}" filter="url(#laserGlow)" />
        `;
      }
    });

    // Build HTML atom spheres
    const nodesHtml = layout.nodes.map((node) => {
      const sizeClasses =
        node.size === "lg"
          ? "w-[74px] h-[74px] text-2xl ring-4"
          : node.size === "sm"
          ? "w-12 h-12 text-base ring-2"
          : "w-14 h-14 text-xl ring-2";

      const ringColor = node.pending ? "ring-amber-400/50" : "ring-white/20";
      const chargePill = node.charge
        ? `<span class="absolute -right-2 -top-2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] shadow-md">${node.charge}</span>`
        : "";
      const lonePairHtml = node.lonePairs
        ? `<div class="absolute -bottom-1.5 flex gap-2">
             <span class="w-2 h-2 rounded-full bg-white shadow-[0_0_6px_#fff]"></span>
             <span class="w-2 h-2 rounded-full bg-white shadow-[0_0_6px_#fff]"></span>
           </div>`
        : "";

      return `
        <button type="button"
          class="atom-node group flex flex-col items-center focus:outline-none"
          data-remove-atom="${node.symbol}"
          title="${node.el.name} atomunu kameradan çıxarmaq üçün kliklə"
          style="left: ${node.x}px; top: ${node.y}px;">
          <div class="atom-sphere relative ${sizeClasses} rounded-full bg-gradient-to-br ${node.el.sphereGrad} ${node.el.sphereText} ${ringColor} font-black flex items-center justify-center transition-transform cursor-pointer"
            style="box-shadow: 0 0 26px ${node.el.hex}80;">
            <span>${node.symbol}</span>
            <span class="absolute -top-2.5 px-1.5 py-0.5 rounded-full bg-surface-container-lowest border text-[10px] font-bold whitespace-nowrap"
              style="border-color: ${node.el.hex}80; color: ${node.el.hex};">
              ${node.badge}
            </span>
            ${chargePill}
            ${lonePairHtml}
            <span class="absolute inset-0 rounded-full bg-red-500/80 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-bold">
              <span class="material-symbols-outlined text-lg">remove</span>
            </span>
          </div>
          <span class="mt-1 font-label-sm text-[11px] font-bold whitespace-nowrap drop-shadow" style="color: ${node.el.hex};">
            ${node.label}
          </span>
        </button>
      `;
    }).join("");

    containerEl.innerHTML = `
      <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 ${WIDTH} ${HEIGHT}">
        <defs>${defsHtml}</defs>
        ${linesHtml}
      </svg>
      ${nodesHtml}
    `;

    containerEl.querySelectorAll("[data-remove-atom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof onRemoveAtom === "function") {
          onRemoveAtom(btn.getAttribute("data-remove-atom"));
        }
      });
    });
  }

  /**
   * Renders an animated Bohr Atom Model SVG for the Periodic Table / Element Inspector view.
   */
  function renderBohrSvg(el) {
    const cx = 120;
    const cy = 120;
    const shellNames = ["K", "L", "M", "N"];
    const baseRadii = [34, 56, 78, 100];

    let orbitsHtml = "";
    el.shells.forEach((electronCount, shellIdx) => {
      const r = baseRadii[shellIdx];
      const isOuter = shellIdx === el.shells.length - 1;
      const strokeColor = isOuter ? el.hex : "#64748b";
      const dash = isOuter ? "5,4" : "3,5";
      let dots = "";

      for (let i = 0; i < electronCount; i++) {
        const angle = (2 * Math.PI * i) / electronCount - Math.PI / 2;
        const ex = cx + r * Math.cos(angle);
        const ey = cy + r * Math.sin(angle);
        dots += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${isOuter ? 4.5 : 3.2}" fill="${isOuter ? el.hex : "#94a3b8"}" />`;
      }

      orbitsHtml += `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${strokeColor}" stroke-opacity="${isOuter ? 0.65 : 0.3}" stroke-width="${isOuter ? 1.8 : 1.2}" stroke-dasharray="${dash}" />
        <text x="${cx + r - 3}" y="${cy - 4}" fill="${strokeColor}" font-size="9" font-weight="700" opacity="0.7">${shellNames[shellIdx]}</text>
        <g class="bohr-orbit-group bohr-orbit-${shellIdx + 1}">
          ${dots}
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 240 240" class="w-60 h-60 mx-auto">
        <defs>
          <radialGradient id="bohrCore_${el.symbol}" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
            <stop offset="45%" stop-color="${el.hex}" />
            <stop offset="100%" stop-color="${el.hexDark}" />
          </radialGradient>
        </defs>
        ${orbitsHtml}
        <circle cx="${cx}" cy="${cy}" r="20" fill="url(#bohrCore_${el.symbol})" />
        <text x="${cx}" y="${cy + 2}" text-anchor="middle" dominant-baseline="middle" fill="#090e1c" font-size="14" font-weight="900">${el.symbol}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#090e1c" font-size="8" font-weight="800">+${el.atomicNumber}</text>
      </svg>
    `;
  }

  return {
    renderChamber,
    renderBohrSvg
  };
})();
