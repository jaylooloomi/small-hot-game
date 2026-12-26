import { describe, it, expect } from 'vitest';
import { contactPose } from './motion';
describe('magnetic contact', () => {
  it('lifts the bead at the tip and presses it back after reaching the socket', () => {
    for (const distance of [0, 1, 1.41, 8, 35]) {
      for (const raising of [true, false]) {
        const fromZ = raising ? 0.19 : 0.96;
        const start = contactPose(0, distance, fromZ, raising);
        expect(start).toMatchObject({
          bead: Number(!raising),
          z: fromZ,
          travel: 0,
        });
        let previous = start;
        for (let i = 1; i <= 100; i++) {
          const pose = contactPose(i / 100, distance, fromZ, raising);
          expect(pose.travel).toBeGreaterThanOrEqual(previous.travel);
          expect(
            (pose.bead - previous.bead) * (raising ? 1 : -1),
          ).toBeGreaterThanOrEqual(0);
          if (!raising && pose.bead < 1) expect(pose.travel).toBe(1);
          if (pose.travel === 1)
            expect(pose.z).toBeGreaterThan(
              -0.063 + 0.89 * pose.bead + 0.15 * Math.sin(Math.PI * pose.bead),
            );
          previous = pose;
        }
        expect(previous.bead).toBe(Number(raising));
        expect(previous.z).toBeCloseTo(raising ? 0.96 : 0.19);
      }
    }
  });
});
