import { describe, it, expect } from 'vitest';
import { Resolution } from './quality';

describe('render resolution', () => {
  it('reduces sustained overload, ignoring single stalls and idle intervals', () => {
    const quality = new Resolution();
    quality.reset(1200, 2);
    expect(quality.size).toBe(1800);
    quality.sample(2);
    for (let i = 0; i < 25; i++) quality.sample(0.05);
    quality.skip();
    for (let i = 0; i < 25; i++) quality.sample(0.05);
    expect(quality.size).toBe(1800);
    for (let i = 0; i < 20; i++) quality.sample(0.05);
    expect(quality.size).toBe(1440);
    for (let i = 0; i < 300; i++) quality.sample(0.05);
    expect(quality.size).toBe(640);
    quality.skip(); // Begin recovery at a fresh sampling window.
    for (let i = 0; i < 500; i++) quality.sample(1 / 60);
    expect(quality.size).toBe(640);
    for (let i = 0; i < 150; i++) quality.sample(1 / 60);
    expect(quality.size).toBeGreaterThan(640);
  });
  it('never enlarges a small display under load', () => {
    const quality = new Resolution();
    quality.reset(360, 1);
    for (let i = 0; i < 180; i++) quality.sample(0.1);
    expect(quality.size).toBe(360);
  });
});
