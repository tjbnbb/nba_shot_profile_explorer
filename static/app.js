const state = {
  meta: null,
  mode: "frequency",
  primary: null,
  comparison: null,
};

const court = {
  width: 500,
  height: 470,
  xMin: -250,
  xMax: 250,
  yMin: -52.5,
  yMax: 417.5,
};

const HEX_RADIUS = 8;

const colorStops = {
  frequency: [
    { value: 0, color: "#fff5cd" },
    { value: 0.18, color: "#f8d99b" },
    { value: 0.36, color: "#eba96f" },
    { value: 0.56, color: "#d87255" },
    { value: 0.76, color: "#b84b43" },
    { value: 1, color: "#783447" },
  ],
};

const hexGrid = buildHexGrid(HEX_RADIUS);
const hexGridIndex = new Map(hexGrid.map((cell) => [cell.key, cell]));

function courtX(xValue) {
  return ((xValue - court.xMin) / (court.xMax - court.xMin)) * court.width;
}

function courtY(yValue) {
  return court.height - ((yValue - court.yMin) / (court.yMax - court.yMin)) * court.height;
}

function svgEl(name, attrs = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function clear(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function option(value, label = value) {
  const item = document.createElement("option");
  item.value = value;
  item.textContent = label;
  return item;
}

function drawCourt(svg) {
  const baseline = courtY(court.yMin);
  const hoopX = courtX(0);
  const hoopY = courtY(0);
  const threePointRadius = 237.5;
  const cornerX = 220;
  const breakY = Math.sqrt(threePointRadius ** 2 - cornerX ** 2);
  const paintTopY = 137.5;

  svg.appendChild(svgEl("rect", {
    x: 0,
    y: 0,
    width: 500,
    height: 470,
    fill: "transparent",
    "pointer-events": "none",
  }));
  svg.appendChild(svgEl("line", {
    class: "court-line",
    x1: 0,
    y1: baseline,
    x2: 500,
    y2: baseline,
  }));
  svg.appendChild(svgEl("circle", {
    class: "court-line",
    cx: hoopX,
    cy: hoopY,
    r: 7.5,
  }));
  svg.appendChild(svgEl("path", {
    class: "court-line",
    d: describeCourtArc(40, -40, 40),
  }));
  svg.appendChild(svgEl("rect", {
    class: "court-fill",
    x: courtX(-80),
    y: courtY(paintTopY),
    width: courtX(80) - courtX(-80),
    height: baseline - courtY(paintTopY),
  }));
  svg.appendChild(svgEl("circle", {
    class: "court-line",
    cx: hoopX,
    cy: courtY(paintTopY),
    r: 60,
  }));
  svg.appendChild(svgEl("path", {
    class: "court-line",
    d: `M ${courtX(-cornerX)} ${baseline} L ${courtX(-cornerX)} ${courtY(breakY)} M ${courtX(cornerX)} ${baseline} L ${courtX(cornerX)} ${courtY(breakY)}`,
  }));
  svg.appendChild(svgEl("path", {
    class: "court-line",
    d: describeCourtArc(threePointRadius, -cornerX, cornerX),
  }));
}

function describeCourtArc(radius, startX, endX) {
  const points = [];
  const step = 6;

  for (let xValue = startX; xValue <= endX; xValue += step) {
    const yValue = Math.sqrt(Math.max(0, radius ** 2 - xValue ** 2));
    points.push(`${courtX(xValue)} ${courtY(yValue)}`);
  }

  if (points.length === 0 || !points[points.length - 1].startsWith(`${courtX(endX)}`)) {
    const yValue = Math.sqrt(Math.max(0, radius ** 2 - endX ** 2));
    points.push(`${courtX(endX)} ${courtY(yValue)}`);
  }

  return `M ${points.join(" L ")}`;
}

function hexPoints(cx, cy, radius) {
  const points = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    points.push(`${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`);
  }
  return points.join(" ");
}

function buildHexGrid(radius) {
  const cells = [];
  const colStep = Math.sqrt(3) * radius;
  const rowStep = 1.5 * radius;
  let row = 0;

  for (let y = radius; y <= court.height - radius; y += rowStep) {
    const offset = row % 2 === 0 ? 0 : colStep / 2;
    let col = 0;

    for (let x = radius + offset; x <= court.width - radius; x += colStep) {
      const key = `${row}:${col}`;
      cells.push({ key, row, col, x, y });
      col += 1;
    }

    row += 1;
  }

  return cells;
}

function cloneGrid() {
  return hexGrid.map((cell) => ({
    ...cell,
    attempts: 0,
    made: 0,
    points: 0,
    zones: {},
  }));
}

function nearestGridCell(screenX, screenY) {
  const colStep = Math.sqrt(3) * HEX_RADIUS;
  const rowStep = 1.5 * HEX_RADIUS;
  const rowGuess = Math.round((screenY - HEX_RADIUS) / rowStep);
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let row = rowGuess - 1; row <= rowGuess + 1; row += 1) {
    if (row < 0) continue;
    const offset = row % 2 === 0 ? 0 : colStep / 2;
    const colGuess = Math.round((screenX - HEX_RADIUS - offset) / colStep);

    for (let col = colGuess - 1; col <= colGuess + 1; col += 1) {
      const candidate = hexGridIndex.get(`${row}:${col}`);
      if (!candidate) continue;

      const distance = (candidate.x - screenX) ** 2 + (candidate.y - screenY) ** 2;
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
  }

  return best;
}

function binShots(shots) {
  const bins = cloneGrid();
  const binsByKey = new Map(bins.map((bin) => [bin.key, bin]));

  shots.forEach((shot) => {
    const sx = courtX(shot.x);
    const sy = courtY(shot.y);
    const gridCell = nearestGridCell(sx, sy);
    if (!gridCell) return;

    const bin = binsByKey.get(gridCell.key);
    bin.attempts += 1;
    bin.made += shot.made ? 1 : 0;
    bin.points += shot.made ? shot.points : 0;
    bin.zones[shot.zone] = (bin.zones[shot.zone] || 0) + 1;
  });

  return bins;
}

function colorForBin(bin, maxAttempts, mode) {
  if (bin.attempts === 0) {
    return "rgba(255, 253, 247, 0.26)";
  }

  if (mode === "frequency") {
    const ratio = Math.log1p(bin.attempts) / Math.log1p(Math.max(1, maxAttempts));
    return colorScale(Math.pow(ratio, 1.15), colorStops.frequency);
  }

  const pointsPerShot = bin.points / Math.max(1, bin.attempts);
  const ratio = clamp((pointsPerShot - 0.55) / 1.05, 0, 1);
  return colorScale(ratio, colorStops.frequency);
}

function colorScale(value, stops) {
  const normalized = clamp(value, 0, 1);

  for (let index = 1; index < stops.length; index += 1) {
    const left = stops[index - 1];
    const right = stops[index];
    if (normalized <= right.value) {
      const local = (normalized - left.value) / (right.value - left.value);
      return interpolateColor(left.color, right.color, local);
    }
  }

  return stops[stops.length - 1].color;
}

function interpolateColor(startColor, endColor, amount) {
  const start = hexToRgb(startColor);
  const end = hexToRgb(endColor);
  const mixed = {
    r: Math.round(start.r + (end.r - start.r) * amount),
    g: Math.round(start.g + (end.g - start.g) * amount),
    b: Math.round(start.b + (end.b - start.b) * amount),
  };
  return `rgb(${mixed.r}, ${mixed.g}, ${mixed.b})`;
}

function hexToRgb(hexColor) {
  const hex = hexColor.replace("#", "");
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function drawShotMap(svg, shots, title, mode, withTooltip = false) {
  clear(svg);

  const bins = binShots(shots);
  const maxAttempts = Math.max(1, ...bins.map((bin) => bin.attempts));
  const shotLayer = svgEl("g");
  svg.appendChild(shotLayer);

  bins.forEach((bin) => {
    const polygon = svgEl("polygon", {
      class: "hex",
      points: hexPoints(bin.x, bin.y, HEX_RADIUS),
      fill: colorForBin(bin, maxAttempts, mode),
      opacity: bin.attempts === 0 ? 0.38 : 0.92,
    });

    if (withTooltip && bin.attempts > 0) {
      polygon.addEventListener("mousemove", (event) => showTooltip(event, bin, title));
      polygon.addEventListener("mouseleave", hideTooltip);
    }

    shotLayer.appendChild(polygon);
  });

  drawCourt(svg);

  const label = svgEl("text", {
    x: 18,
    y: 28,
    class: "chart-label",
  });
  label.textContent = title;
  svg.appendChild(label);
}

function showTooltip(event, bin, title) {
  const tooltip = document.getElementById("tooltip");
  const fgPct = bin.made / Math.max(1, bin.attempts);
  const pointsPerShot = bin.points / Math.max(1, bin.attempts);
  tooltip.hidden = false;
  tooltip.style.left = `${event.clientX + 12}px`;
  tooltip.style.top = `${event.clientY + 12}px`;
  tooltip.innerHTML = `
    <strong>${title}</strong><br />
    <strong>${bin.attempts} attempts</strong><br />
    FG%: ${(fgPct * 100).toFixed(1)}%<br />
    Points / Shot: ${pointsPerShot.toFixed(2)}
  `;
}

function hideTooltip() {
  document.getElementById("tooltip").hidden = true;
}

function drawZoneBars(primarySummary, comparisonSummary) {
  const container = document.getElementById("zoneBars");
  clear(container);
  const maxAttempts = Math.max(
    1,
    ...primarySummary.zoneSummary.map((item) => item.attempts),
    ...comparisonSummary.zoneSummary.map((item) => item.attempts),
  );

  primarySummary.zoneSummary.forEach((primaryItem, index) => {
    const comparisonItem = comparisonSummary.zoneSummary[index];
    const row = document.createElement("div");
    row.className = "zone-row";

    const header = document.createElement("div");
    header.className = "zone-row-header";

    const label = document.createElement("strong");
    label.textContent = primaryItem.zone;

    const value = document.createElement("span");
    value.textContent = `${formatNumber(primaryItem.attempts)} vs ${formatNumber(comparisonItem.attempts)} attempts`;

    header.append(label, value);

    row.append(
      header,
      zoneMetric("Explore", primaryItem, maxAttempts, "primary"),
      zoneMetric("Compare", comparisonItem, maxAttempts, "compare"),
    );

    container.appendChild(row);
  });
}

function zoneMetric(label, item, maxAttempts, variant) {
  const metric = document.createElement("div");
  metric.className = "zone-metric";

  const name = document.createElement("span");
  name.className = "zone-metric-label";
  name.textContent = label;

  const track = document.createElement("div");
  track.className = "bar-track";

  const fill = document.createElement("div");
  fill.className = `bar-fill ${variant}`;
  fill.style.width = `${(item.attempts / maxAttempts) * 100}%`;
  track.appendChild(fill);

  const value = document.createElement("span");
  value.textContent = `${formatNumber(item.attempts)} | ${(item.fgPct * 100).toFixed(0)}%`;

  metric.append(name, track, value);
  return metric;
}

async function fetchPayload(filters) {
  const params = new URLSearchParams(filters);
  const response = await fetch(`/api/shots?${params.toString()}`);
  return response.json();
}

function currentFilters() {
  const exploreType = document.getElementById("exploreTypeSelect").value;
  const entity = document.getElementById("exploreSelect").value;
  const season = document.getElementById("seasonSelect").value;

  if (exploreType === "team") {
    return { type: exploreType, entity, player: "All", team: entity, season };
  }

  return { type: exploreType, entity, player: entity, team: "All", season };
}

async function update() {
  const filters = currentFilters();
  state.primary = await fetchPayload(filters);

  const comparisonType = document.getElementById("compareTypeSelect").value;
  const comparisonPlayer = document.getElementById("compareSelect").value;
  const comparisonSeason = document.getElementById("compareSeasonSelect").value;
  const comparisonFilters = comparisonType === "team"
    ? { player: "All", team: comparisonPlayer, season: comparisonSeason }
    : { player: comparisonPlayer, team: "All", season: comparisonSeason };
  state.comparison = await fetchPayload(comparisonFilters);

  const mainCourt = document.getElementById("mainCourt");
  const compareCourt = document.getElementById("compareCourt");
  drawShotMap(mainCourt, state.primary.shots, filters.entity, state.mode, true);
  drawShotMap(compareCourt, state.comparison.shots, comparisonPlayer, state.mode, true);
  drawZoneBars(state.primary.summary, state.comparison.summary);
  updateStats(state.primary.summary, state.comparison.summary, filters.entity, comparisonPlayer);
  updateLabels(filters, comparisonPlayer, comparisonSeason, comparisonType);
}

function updateStats(primarySummary, comparisonSummary, primaryLabel, comparisonLabel) {
  document.getElementById("primaryStatLabel").textContent = primaryLabel;
  document.getElementById("attemptsStat").textContent = formatNumber(primarySummary.totalAttempts);
  document.getElementById("fgStat").textContent = `${(primarySummary.fgPct * 100).toFixed(1)}%`;
  document.getElementById("ppsStat").textContent = primarySummary.pointsPerShot.toFixed(2);

  document.getElementById("compareStatLabel").textContent = comparisonLabel;
  document.getElementById("compareAttemptsStat").textContent = formatNumber(comparisonSummary.totalAttempts);
  document.getElementById("compareFgStat").textContent = `${(comparisonSummary.fgPct * 100).toFixed(1)}%`;
  document.getElementById("comparePpsStat").textContent = comparisonSummary.pointsPerShot.toFixed(2);
}

function formatNumber(value) {
  return Number(value).toLocaleString();
}

function updateLabels(filters, comparisonPlayer, comparisonSeason, comparisonType) {
  document.getElementById("mainTitle").textContent = filters.entity;
  document.getElementById("selectionLabel").textContent =
    `${filters.type}: ${filters.entity} (${filters.season}) | Compare ${comparisonType}: ${comparisonPlayer} (${comparisonSeason})`;
}

function populateControls(meta) {
  const compareSelect = document.getElementById("compareSelect");
  const seasonSelect = document.getElementById("seasonSelect");
  const compareSeasonSelect = document.getElementById("compareSeasonSelect");
  const latestSeason = meta.seasons[meta.seasons.length - 1];

  seasonSelect.appendChild(option("All", "All seasons"));
  meta.seasons.forEach((season) => seasonSelect.appendChild(option(season)));
  seasonSelect.value = latestSeason;

  compareSeasonSelect.appendChild(option("All", "All seasons"));
  meta.seasons.forEach((season) => compareSeasonSelect.appendChild(option(season)));
  compareSeasonSelect.value = latestSeason;

  populateExploreOptions();
  populateComparisonOptions();
  compareSelect.value = "DeMar DeRozan";
}

function populateExploreOptions() {
  const exploreType = document.getElementById("exploreTypeSelect").value;
  const exploreSelect = document.getElementById("exploreSelect");
  const label = document.getElementById("exploreEntityLabel");
  clear(exploreSelect);

  if (exploreType === "team") {
    label.textContent = "Selected team";
    state.meta.teams.forEach((team) => exploreSelect.appendChild(option(team)));
    setPreferredValue(exploreSelect, "Golden State Warriors");
    return;
  }

  label.textContent = "Selected player";
  state.meta.players.forEach((player) => exploreSelect.appendChild(option(player.name)));
  setPreferredValue(exploreSelect, "Stephen Curry");
}

function populateComparisonOptions() {
  const compareType = document.getElementById("compareTypeSelect").value;
  const compareSelect = document.getElementById("compareSelect");
  const label = document.getElementById("compareEntityLabel");
  clear(compareSelect);

  if (compareType === "team") {
    label.textContent = "Comparison team";
    state.meta.teams.forEach((team) => compareSelect.appendChild(option(team)));
    setPreferredValue(compareSelect, "Golden State Warriors");
    return;
  }

  label.textContent = "Comparison player";
  state.meta.players.forEach((player) => compareSelect.appendChild(option(player.name)));
  setPreferredValue(compareSelect, "DeMar DeRozan");
}

function setPreferredValue(select, preferredValue) {
  const hasPreferredValue = Array.from(select.options).some((item) => item.value === preferredValue);
  select.value = hasPreferredValue ? preferredValue : select.options[0]?.value;
}

function wireEvents() {
  ["exploreSelect", "seasonSelect", "compareSelect", "compareSeasonSelect"].forEach((id) => {
    document.getElementById(id).addEventListener("change", update);
  });

  document.getElementById("exploreTypeSelect").addEventListener("change", () => {
    populateExploreOptions();
    update();
  });

  document.getElementById("compareTypeSelect").addEventListener("change", () => {
    populateComparisonOptions();
    update();
  });

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-mode]").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      state.mode = button.dataset.mode;
      update();
    });
  });
}

async function init() {
  const response = await fetch("/api/meta");
  state.meta = await response.json();
  populateControls(state.meta);
  wireEvents();
  await update();
}

init();
