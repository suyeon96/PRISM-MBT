<template>
  <div class="scatter-wrap">
    <svg viewBox="0 0 700 500" class="scatter-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- chart area: x 100..600 (500w), y 50..400 (350h) -->
      <!-- quadrant tint -->
      <rect x="350" y="50" width="250" height="175" fill="#DCFCE7" />
      <rect x="350" y="225" width="250" height="175" fill="#FEE2E2" />
      <!-- chart border -->
      <rect x="100" y="50" width="500" height="350" fill="none" stroke="#9CA3AF" stroke-width="1.5" />
      <!-- grid lines (vertical) -->
      <g v-for="v in gridVals" :key="'v' + v">
        <line :x1="100 + v * 500" y1="50" :x2="100 + v * 500" y2="400"
          stroke="#E5E7EB" stroke-dasharray="3,3" />
      </g>
      <!-- grid lines (horizontal) -->
      <g v-for="v in gridVals" :key="'h' + v">
        <line x1="100" :y1="50 + (1 - v) * 350" x2="600" :y2="50 + (1 - v) * 350"
          stroke="#E5E7EB" stroke-dasharray="3,3" />
      </g>
      <!-- axis ticks -->
      <g v-for="v in axisVals" :key="'xt' + v">
        <text :x="100 + v * 500" y="420" font-size="13" fill="#6B7280" text-anchor="middle">
          {{ v.toFixed(2) }}
        </text>
      </g>
      <g v-for="v in axisVals" :key="'yt' + v">
        <text x="90" :y="50 + (1 - v) * 350 + 5" font-size="13" fill="#6B7280" text-anchor="end">
          {{ v.toFixed(2) }}
        </text>
      </g>
      <!-- axis titles -->
      <text x="350" y="450" font-size="15" fill="#1A1A1A" font-weight="700" text-anchor="middle">
        Test Jaccard (결정성) →
      </text>
      <text x="35" y="225" font-size="15" fill="#1A1A1A" font-weight="700" text-anchor="middle"
        transform="rotate(-90 35 225)">
        ↑ Defect Detection (정확성)
      </text>
      <!-- quadrant captions -->
      <text x="590" y="72" font-size="13" fill="#15803D" text-anchor="end" font-weight="600">
        ✓ deterministic + correct
      </text>
      <text x="590" y="390" font-size="13" fill="#B91C1C" text-anchor="end" font-weight="700">
        ⚠ deterministic but WRONG
      </text>
      <!-- points -->
      <g v-for="p in points" :key="p.label">
        <circle
          :cx="100 + p.x * 500"
          :cy="50 + (1 - p.y) * 350"
          :r="p.r || 8"
          :fill="p.color"
          stroke="white"
          stroke-width="2"
        />
        <text
          :x="100 + p.x * 500 + (p.lx || 14)"
          :y="50 + (1 - p.y) * 350 + (p.ly || 4)"
          font-size="13"
          font-weight="700"
          :fill="p.color"
        >{{ p.label }}</text>
      </g>
    </svg>
  </div>
</template>

<script setup>
const gridVals = [0.25, 0.5, 0.75];
const axisVals = [0, 0.25, 0.5, 0.75, 1];

const points = [
  { label: "B1 (사람)", x: 1.0, y: 1.0, color: "#15803D", r: 10, lx: -90, ly: -10 },
  { label: "B2-A Opus", x: 0.25, y: 0.87, color: "#003876", lx: 14, ly: -4 },
  { label: "B2-A Sonnet", x: 0.16, y: 0.33, color: "#003876", lx: 14, ly: 4 },
  { label: "B3a Opus", x: 0.10, y: 0.40, color: "#7C3AED", lx: 14, ly: -10 },
  { label: "B3a Sonnet", x: 0.08, y: 0.40, color: "#7C3AED", lx: 14, ly: 10 },
  { label: "B3b Opus", x: 0.94, y: 0.27, color: "#DC2626", lx: -95, ly: -4 },
  { label: "B3b Sonnet (vibe)", x: 1.0, y: 0.0, color: "#DC2626", r: 10, lx: -165, ly: -10 },
];
</script>

<style scoped>
.scatter-wrap {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
}
.scatter-svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 380px;
}
</style>
