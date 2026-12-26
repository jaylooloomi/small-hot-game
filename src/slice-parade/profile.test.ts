import { expect, it } from 'vitest';
import { profile } from './profile';

it.each(['melon', 'cake', 'salmon', 'veg', 'bread', 'jelly'])(
  'keeps adjoining %s rims continuous before release',
  (type) => {
    const a = profile(type, 7, 1, 2.5);
    const b = profile(type, 7, 2, 2.5);
    const rim = (g: typeof a, y: number) => {
      const p = g.attributes.position;
      const points = [];
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) === y) points.push([p.getX(i), p.getZ(i)]);
      }
      return points;
    };
    expect(rim(a, -0.5)).toEqual(rim(b, 0.5));
    expect(a.boundingBox!.min.x).toBeLessThan(0);
    expect(a.boundingBox!.max.z).toBeGreaterThan(0);
    a.dispose();
    b.dispose();
  },
);
