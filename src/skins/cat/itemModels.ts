import * as THREE from 'three';

function mat(
  color: number,
  roughness = 0.45,
  metalness = 0.05,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function enableShadows(group: THREE.Object3D): THREE.Group {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group as THREE.Group;
}

/**
 * Procedural 3D models for all 11 Paw-ty Crasher items (docs/game-spec-cat.md §6.1).
 * Easy to replace with glTF loaders later without touching engine or scene logic.
 */
export function createCatItemMesh(itemId: string): THREE.Group {
  const g = new THREE.Group();

  switch (itemId) {
    case 'eraser': {
      const white = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), mat(0xfafafa, 0.7));
      white.position.y = 0.07;
      g.add(white);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.155, 0.255), mat(0x2563eb, 0.5));
      sleeve.position.set(-0.04, 0.072, 0);
      g.add(sleeve);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.26), mat(0x1e293b, 0.45));
      stripe.position.set(0.06, 0.072, 0);
      g.add(stripe);
      break;
    }

    case 'pen': {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.92, 12),
        mat(0x2563eb, 0.28, 0.2)
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.rotation.y = 0.22;
      barrel.position.y = 0.055;
      g.add(barrel);

      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.16, 12),
        mat(0xe2e8f0, 0.2, 0.7)
      );
      tip.rotation.z = -Math.PI / 2;
      tip.rotation.y = 0.22;
      tip.position.set(0.52, 0.055, -0.11);
      g.add(tip);

      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12),
        mat(0x1e293b, 0.7)
      );
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = 0.22;
      grip.position.set(0.26, 0.055, -0.055);
      g.add(grip);
      break;
    }

    case 'mug': {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.56, 20),
        mat(0xfff6e8, 0.28)
      );
      body.position.y = 0.28;
      g.add(body);

      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.326, 0.308, 0.14, 20, 1, true),
        mat(0xe86f52, 0.32)
      );
      stripe.position.y = 0.31;
      g.add(stripe);

      const coffee = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.27, 0.04, 18),
        mat(0x4a2c2a, 0.15)
      );
      coffee.position.y = 0.54;
      g.add(coffee);

      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.045, 10, 18, Math.PI),
        mat(0xfff6e8, 0.28)
      );
      handle.rotation.z = -Math.PI / 2;
      handle.position.set(0.3, 0.3, 0);
      g.add(handle);
      break;
    }

    case 'succulent': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.24, 0.42, 16),
        mat(0xc96d46, 0.75)
      );
      pot.position.y = 0.21;
      g.add(pot);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.35, 0.09, 16),
        mat(0xd87b54, 0.7)
      );
      rim.position.y = 0.4;
      g.add(rim);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.31, 0.04, 14),
        mat(0x4b3621, 0.95)
      );
      soil.position.y = 0.43;
      g.add(soil);

      const leafMat = mat(0x5da05c, 0.55);
      const leafTipMat = mat(0x82c975, 0.5);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 8),
          i % 2 ? leafMat : leafTipMat
        );
        leaf.scale.set(1.2, 0.55, 0.8);
        leaf.position.set(Math.cos(angle) * 0.16, 0.5, Math.sin(angle) * 0.16);
        leaf.rotation.y = -angle;
        leaf.rotation.z = 0.35;
        g.add(leaf);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), leafTipMat);
      center.position.y = 0.57;
      g.add(center);
      break;
    }

    case 'remote': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.28), mat(0x282c34, 0.45));
      body.position.y = 0.05;
      g.add(body);
      const powerBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12),
        mat(0xef4444, 0.3)
      );
      powerBtn.position.set(0.32, 0.11, -0.06);
      g.add(powerBtn);
      const btnMat = mat(0x94a3b8, 0.4);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          const btn = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.065), btnMat);
          btn.position.set(-0.28 + i * 0.14, 0.11, -0.055 + j * 0.11);
          g.add(btn);
        }
      }
      break;
    }

    case 'gamepad': {
      const center = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.34), mat(0x23262e, 0.35));
      center.position.y = 0.12;
      g.add(center);

      const leftGrip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.24, 8, 10),
        mat(0x2ec4ff, 0.35)
      );
      leftGrip.rotation.x = Math.PI / 2;
      leftGrip.rotation.z = 0.25;
      leftGrip.position.set(-0.3, 0.1, 0.08);
      g.add(leftGrip);

      const rightGrip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.24, 8, 10),
        mat(0xff4d5a, 0.35)
      );
      rightGrip.rotation.x = Math.PI / 2;
      rightGrip.rotation.z = -0.25;
      rightGrip.position.set(0.3, 0.1, 0.08);
      g.add(rightGrip);

      for (const sx of [-0.14, 0.14]) {
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.04, 0.09, 12),
          mat(0xf8fafc, 0.4)
        );
        stick.position.set(sx, 0.22, 0);
        g.add(stick);
      }
      break;
    }

    case 'vase': {
      const pts = [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.22, 0.02),
        new THREE.Vector2(0.36, 0.28),
        new THREE.Vector2(0.32, 0.56),
        new THREE.Vector2(0.16, 0.72),
        new THREE.Vector2(0.22, 0.88),
        new THREE.Vector2(0.18, 0.88),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat(0xf6f8fc, 0.18));
      g.add(vase);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.365, 0.34, 0.18, 24, 1, true),
        mat(0x3664b5, 0.22)
      );
      band.position.y = 0.38;
      g.add(band);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8),
        mat(0x4c9a55, 0.6)
      );
      stem.position.set(0.04, 0.96, 0);
      stem.rotation.z = -0.15;
      g.add(stem);

      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), mat(0xff8fab, 0.4));
      flower.position.set(0.08, 1.15, 0);
      g.add(flower);
      break;
    }

    case 'glasses': {
      const frameMat = mat(0x3b2c26, 0.28, 0.3);
      const lensMat = mat(0xdff6ff, 0.08, 0.1, { transparent: true, opacity: 0.68 });
      for (const sx of [-0.19, 0.19]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 10, 20), frameMat);
        rim.position.set(sx, 0.15, 0.16);
        g.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.125, 18), lensMat);
        lens.position.set(sx, 0.15, 0.16);
        g.add(lens);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.56), frameMat);
        arm.position.set(sx > 0 ? 0.32 : -0.32, 0.17, -0.11);
        g.add(arm);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), frameMat);
      bridge.position.set(0, 0.17, 0.16);
      g.add(bridge);
      break;
    }

    case 'phone': {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.055, 0.78),
        mat(0x1f242e, 0.22, 0.65)
      );
      body.position.y = 0.03;
      g.add(body);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.7),
        mat(0x7dd3fc, 0.1, 0, { emissive: 0x3b82f6, emissiveIntensity: 0.55 })
      );
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.06;
      g.add(screen);
      break;
    }

    case 'laptop': {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.06, 0.7),
        mat(0xd3d8e0, 0.25, 0.72)
      );
      base.position.y = 0.03;
      g.add(base);

      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.38), mat(0x282c34, 0.45));
      kb.position.set(0, 0.065, -0.05);
      g.add(kb);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.06, -0.34);
      lidPivot.rotation.x = -0.25;

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.68, 0.045),
        mat(0xcfd4dc, 0.22, 0.75)
      );
      lid.position.set(0, 0.34, 0);
      lidPivot.add(lid);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 0.58),
        mat(0x7be0ff, 0.1, 0, { emissive: 0x3b82f6, emissiveIntensity: 0.65 })
      );
      screen.position.set(0, 0.34, 0.026);
      lidPivot.add(screen);

      const bar1 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.07),
        mat(0xffffff, 0.1, 0, { emissive: 0xffffff, emissiveIntensity: 0.9 })
      );
      bar1.position.set(-0.12, 0.46, 0.029);
      lidPivot.add(bar1);

      const bar2 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.07),
        mat(0xfde047, 0.1, 0, { emissive: 0xfde047, emissiveIntensity: 0.8 })
      );
      bar2.position.set(-0.04, 0.33, 0.029);
      lidPivot.add(bar2);

      g.add(lidPivot);
      break;
    }

    case 'figure': {
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.08, 20),
        mat(0x22252d, 0.3, 0.5)
      );
      stand.position.y = 0.04;
      g.add(stand);

      const goldMat = mat(0xffd700, 0.2, 0.85, {
        emissive: 0x5c3d00,
        emissiveIntensity: 0.22,
      });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.22), mat(0x3a86ff, 0.25, 0.3));
      torso.position.y = 0.42;
      g.add(torso);

      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), goldMat);
      chest.position.y = 0.48;
      g.add(chest);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), mat(0xf8f9fa, 0.25));
      head.position.y = 0.74;
      g.add(head);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.08, 0.25),
        mat(0x00f5d4, 0.1, 0.2, { emissive: 0x00c9a7, emissiveIntensity: 0.75 })
      );
      visor.position.y = 0.75;
      g.add(visor);

      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), goldMat);
      fin.position.set(0, 0.95, 0.06);
      g.add(fin);

      for (const sx of [-0.09, 0.09]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.12), mat(0xe63946, 0.3));
        leg.position.set(sx, 0.18, 0);
        g.add(leg);
      }
      break;
    }

    default: {
      const fallback = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), mat(0xff9f1c, 0.35));
      fallback.position.y = 0.225;
      g.add(fallback);
    }
  }

  return enableShadows(g);
}
