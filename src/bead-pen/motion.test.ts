import { describe, it, expect } from 'vitest';
import {
  contactPose,
  strokePose,
  strokeTime,
  turnFraction,
  resetTime,
  readTime,
} from './motion';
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

describe('continuous pen strokes', () => {
  it('keeps sliding while adjacent beads rise or fall and lifts between separate strokes', () => {
    for (const raising of [true, false]) {
      const surface = raising ? 0.96 : 0.19;
      for (const d of [1, Math.SQRT2]) {
        let previous = strokePose(0, d, surface, raising);
        for (let frame = 1; frame <= 60; frame++) {
          const pose = strokePose(frame / 60, d, surface, raising);
          expect(pose.travel).toBeGreaterThan(previous.travel);
          expect(pose.z).toBeLessThanOrEqual(surface + 0.056);
          expect(
            raising ? pose.bead >= previous.bead : pose.bead <= previous.bead,
          ).toBe(true);
          previous = pose;
        }
        expect(previous.bead).toBe(Number(raising));
        expect(previous.travel).toBeCloseTo(1);
      }
      expect(strokePose(0.5, 10, surface, raising).z).toBeGreaterThan(2);
    }
  });
  it('leaves the completed image visible before turning the pen over', () => {
    expect(turnFraction(readTime)).toBe(0);
    expect(turnFraction(resetTime)).toBe(0);
    expect(turnFraction(0.28)).toBeCloseTo(0.5);
    expect(turnFraction(0)).toBe(1);
    for (const spacing of [1, 1.414, 8, 32])
      expect(strokeTime(spacing, false, 1)).toBeLessThan(
        strokeTime(spacing, true, 1),
      );
  });
});
