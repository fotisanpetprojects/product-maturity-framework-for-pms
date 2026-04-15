const DEFAULT_COLORS = ["#0c7c59", "#d1495b", "#f77f00", "#3a86ff", "#6d597a", "#2a9d8f"];

function polarToCartesian(cx, cy, radius, angle) {
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function pointsToPath(points) {
  if (!points.length) return "";
  const [first, ...rest] = points;
  return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${rest
    .map((point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ")} Z`;
}

function makeSvgNode(name, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

export function renderRadarChart(svg, dimensions, series, options = {}) {
  const width = Number(svg.viewBox.baseVal.width) || 420;
  const height = Number(svg.viewBox.baseVal.height) || 420;
  const cx = options.cx || width / 2;
  const cy = options.cy || height / 2;
  const levels = options.levels || 5;
  const outerRadius = options.outerRadius || Math.min(width, height) * 0.25;
  const angleStep = (Math.PI * 2) / dimensions.length;

  svg.innerHTML = "";

  const gridGroup = makeSvgNode("g");
  const labelGroup = makeSvgNode("g");
  const dataGroup = makeSvgNode("g");
  const axisGroup = makeSvgNode("g");

  for (let level = 1; level <= levels; level += 1) {
    const radius = (outerRadius / levels) * level;
    const points = dimensions.map((_, index) => {
      const angle = -Math.PI / 2 + index * angleStep;
      return polarToCartesian(cx, cy, radius, angle);
    });

    gridGroup.appendChild(
      makeSvgNode("path", {
        d: pointsToPath(points),
        fill: level % 2 === 0 ? "rgba(12, 124, 89, 0.03)" : "rgba(255,255,255,0.12)",
        stroke: "rgba(47, 55, 67, 0.14)",
        "stroke-width": 1,
      }),
    );
  }

  dimensions.forEach((dimension, index) => {
    const angle = -Math.PI / 2 + index * angleStep;
    const axisPoint = polarToCartesian(cx, cy, outerRadius, angle);
    const labelPoint = polarToCartesian(cx, cy, outerRadius + 34, angle);

    axisGroup.appendChild(
      makeSvgNode("line", {
        x1: cx,
        y1: cy,
        x2: axisPoint.x,
        y2: axisPoint.y,
        stroke: "rgba(47, 55, 67, 0.18)",
        "stroke-width": 1,
      }),
    );

    const label = makeSvgNode("text", {
      x: labelPoint.x,
      y: labelPoint.y,
      fill: "#1f2933",
      "font-size": 12,
      "font-weight": 700,
      "text-anchor":
        labelPoint.x < cx - 12 ? "end" : labelPoint.x > cx + 12 ? "start" : "middle",
      "dominant-baseline": "middle",
    });
    label.textContent = dimension.name;
    labelGroup.appendChild(label);
  });

  series.forEach((entry, index) => {
    const color = entry.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length];
    const points = dimensions.map((dimension, dimensionIndex) => {
      const angle = -Math.PI / 2 + dimensionIndex * angleStep;
      const score = Math.max(0, Math.min(5, entry.values[dimension.id] || 0));
      const radius = (score / 5) * outerRadius;
      return polarToCartesian(cx, cy, radius, angle);
    });

    dataGroup.appendChild(
      makeSvgNode("path", {
        d: pointsToPath(points),
        fill: `${color}22`,
        stroke: color,
        "stroke-width": 2.4,
      }),
    );

    points.forEach((point) => {
      dataGroup.appendChild(
        makeSvgNode("circle", {
          cx: point.x,
          cy: point.y,
          r: 4,
          fill: color,
          stroke: "#ffffff",
          "stroke-width": 2,
        }),
      );
    });
  });

  svg.append(gridGroup, axisGroup, dataGroup, labelGroup);
}

export function seriesColor(index) {
  return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
}
