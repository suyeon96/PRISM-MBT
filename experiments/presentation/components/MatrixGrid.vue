<template>
  <div class="matrix-grid">
    <div class="col-labels">
      <span class="row-label-spacer"></span>
      <span v-for="(c, j) in colCount" :key="j" class="col-label">P{{ c }}</span>
    </div>
    <div v-for="(row, i) in cells" :key="i" class="row">
      <span class="row-label">SUT {{ i + 1 }}</span>
      <span
        v-for="(cell, j) in row"
        :key="j"
        class="cell"
        :class="cell ? 'pass' : 'fail'"
      >{{ cell ? "✓" : "✗" }}</span>
    </div>
  </div>
</template>

<script setup>
// 실제 raw data — results/raw_5way/claude-sonnet-4-6/b3b/run_*_vibe_eval.json
// 5 SUT 모두 같은 패턴: ✓✓✓✗✓✓✓✓✓✓✓✓✗✗✗✗✓✓✓✓✓
const ROW = [
  true, true, true, false, true,
  true, true, true, true, true,
  true, true, false, false, false,
  false, true, true, true, true, true,
];
const cells = [ROW, ROW, ROW, ROW, ROW];
const colCount = ROW.length;
</script>

<style scoped>
.matrix-grid {
  font-family: "JetBrains Mono", monospace;
  display: inline-block;
}
.col-labels, .row {
  display: flex;
  gap: 2px;
  margin-bottom: 2px;
  align-items: center;
}
.row-label-spacer { width: 56px; }
.col-label {
  width: 24px;
  text-align: center;
  font-size: 9px;
  color: #888;
}
.row-label {
  width: 56px;
  font-size: 11px;
  color: #555;
  text-align: right;
  padding-right: 6px;
}
.cell {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: bold;
  border-radius: 3px;
  border: 1px solid;
}
.cell.pass { background: #DCFCE7; color: #15803D; border-color: #86EFAC; }
.cell.fail { background: #FEE2E2; color: #B91C1C; border-color: #FCA5A5; }
</style>
