import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSlipText } from '../js/slip.js';

test('slip Portatree 2 lorong: RT, 60ft, 330ft, 1/8 + MPH, 1000ft, 1/4 + MPH', () => {
  const txt = `PORTATREE TIMING SYSTEMS
SEPANG DRAG BATTLE
14/12/2026 14:32
          LEFT     RIGHT
CAR #     123      456
DIAL      --       --
R/T       .512     .634
60'       1.712    1.845
330'      4.851    5.012
1/8       7.682    7.901
MPH       86.12    83.40
1000'     10.123   10.402
1/4       12.034   12.411
MPH       110.52   106.80`;
  const r = parseSlipText(txt);
  assert.equal(r.lanes.length, 2); assert.ok(r.isSlip);
  const [L, R] = r.lanes;
  assert.equal(L.rt, 0.512); assert.equal(R.rt, 0.634);
  assert.deepEqual(L.results['60ft'], { time: 1.712 });
  assert.equal(L.results['1/8 batu'].time, 7.682); assert.equal(L.results['1/8 batu'].trap, 138.6);
  assert.equal(R.results['1/4 batu'].time, 12.411); assert.equal(R.results['1/4 batu'].trap, Math.round(106.8 * 1.609344 * 100) / 100);
  assert.equal(L.results['1000ft'].time, 10.123);
  const d = new Date(r.date); assert.equal(d.getDate(), 14); assert.equal(d.getMonth(), 11); assert.equal(d.getHours(), 14);
});

test('slip 1 lorong dengan label 660/1320 dan KPH', () => {
  const r = parseSlipText(`RT 0.401\n60 FT 1.551\n330 FT 4.330\n660 FT 6.802\n660 KPH 156.5\n1320 FT 10.410\n1320 KPH 199.2`);
  assert.equal(r.lanes.length, 1);
  const L = r.lanes[0];
  assert.equal(L.rt, 0.401); assert.equal(L.results['1/8 batu'].time, 6.802); assert.equal(L.results['1/8 batu'].trap, 156.5);
  assert.equal(L.results['1/4 batu'].trap, 199.2);
});

test('teks bukan slip', () => {
  const r = parseSlipText('Hello world\nnothing here');
  assert.equal(r.lanes.length, 0); assert.ok(!r.isSlip);
});
