import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
});

async function transformTexture(tex, maxDim, pixelFn, quality = 84) {
  const raw = Buffer.from(tex.getImage());
  const img = sharp(raw).resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true });
  if (pixelFn) {
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
      pixelFn(data, i);
    }
    const out = await sharp(data, {
      raw: { width: info.width, height: info.height, channels: 4 },
    })
      .webp({ quality })
      .toBuffer();
    tex.setImage(out);
    tex.setMimeType('image/webp');
  } else {
    const out = await img.webp({ quality }).toBuffer();
    tex.setImage(out);
    tex.setMimeType('image/webp');
  }
}

function gradeOrangeTabby(data, i) {
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Preserve bright white chest/paws/muzzle fur
  if (lum > 0.76 && sat < 0.24) {
    data[i] = Math.min(255, Math.round(r * 1.03));
    data[i + 1] = Math.min(255, Math.round(g * 1.01));
    data[i + 2] = Math.min(255, Math.round(b * 0.96));
    return;
  }

  // Shift brown tabby fur toward rich golden-orange ginger tabby while keeping stripe contrast
  const nr = Math.min(255, Math.round(Math.pow(r / 255, 0.8) * 255 * 1.24 + 14));
  const ng = Math.min(255, Math.round(Math.pow(g / 255, 0.92) * 255 * 0.86 + 4));
  const nb = Math.min(255, Math.round(Math.pow(b / 255, 1.15) * 255 * 0.44));
  data[i] = nr;
  data[i + 1] = ng;
  data[i + 2] = nb;
}

function gradeOwnerOliveAndBlackHair(data, i) {
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Heather-grey T-shirt pixels -> Olive green (#556343) preserving fabric wrinkles
  if (lum > 0.26 && lum < 0.66 && sat < 0.18 && Math.abs(r - b) < 26) {
    const shade = lum / 0.46;
    data[i] = Math.min(255, Math.round(86 * shade));
    data[i + 1] = Math.min(255, Math.round(102 * shade));
    data[i + 2] = Math.min(255, Math.round(66 * shade));
    return;
  }

  // Dark brown hair pixels -> Natural deep East Asian black hair
  if (lum > 0.06 && lum < 0.36 && r > b + 6 && g > b + 2 && r - g < 35) {
    data[i] = Math.round(r * 0.32);
    data[i + 1] = Math.round(g * 0.33);
    data[i + 2] = Math.round(b * 0.38);
  }
}

function gradeCharcoalChair(data, i) {
  const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  const v = Math.max(16, Math.min(72, Math.round(lum * 85)));
  data[i] = v;
  data[i + 1] = v + 2;
  data[i + 2] = v + 5;
}

function gradeTealBookshelf(data, i) {
  const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  data[i] = Math.min(255, Math.round(24 * (0.4 + lum * 1.15)));
  data[i + 1] = Math.min(255, Math.round(68 * (0.4 + lum * 1.15)));
  data[i + 2] = Math.min(255, Math.round(72 * (0.4 + lum * 1.15)));
}

function gradePinkEraser(data, i) {
  const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  data[i] = Math.min(255, Math.round(236 * (0.45 + lum * 0.65)));
  data[i + 1] = Math.min(255, Math.round(166 * (0.45 + lum * 0.65)));
  data[i + 2] = Math.min(255, Math.round(174 * (0.45 + lum * 0.65)));
}

async function processModel({
  input,
  output,
  simplifyRatio = 1,
  texSize = 1024,
  baseColorGrader = null,
  matFilter = null,
}) {
  const doc = await io.read(input);

  // Process textures
  for (const mat of doc.getRoot().listMaterials()) {
    const matName = mat.getName();
    const shouldGrade = !matFilter || matFilter(matName);
    const bc = mat.getBaseColorTexture();
    if (bc) {
      await transformTexture(bc, texSize, shouldGrade ? baseColorGrader : null, 85);
    }
    const nm = mat.getNormalTexture();
    if (nm) await transformTexture(nm, texSize, null, 88);
    const mr = mat.getMetallicRoughnessTexture();
    if (mr) await transformTexture(mr, Math.min(texSize, 512), null, 82);
    const oc = mat.getOcclusionTexture();
    if (oc && oc !== mr) await transformTexture(oc, Math.min(texSize, 512), null, 82);
  }

  const transforms = [dedup(), prune()];
  if (simplifyRatio < 1) {
    transforms.push(
      weld({ tolerance: 0.0001 }),
      simplify({
        simplifier: MeshoptSimplifier,
        ratio: simplifyRatio,
        error: 0.004,
      })
    );
  }
  transforms.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));

  await doc.transform(...transforms);
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  await io.write(output, doc);

  const kb = (fs.statSync(output).size / 1024).toFixed(0);
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const idx = p.getIndices();
      tris += idx ? idx.getCount() / 3 : (p.getAttribute('POSITION')?.getCount() || 0) / 3;
    }
  }
  console.log(`OUT ${output} -> ${kb} KB | tris=${Math.round(tris).toLocaleString()}`);
}

await processModel({
  input: 'public/assets/models/cat_rigged.glb',
  output: 'public/assets/models/cat_orange.glb',
  simplifyRatio: 0.12, // 300k -> ~36k tris, crisp close-up cat!
  texSize: 1024,
  baseColorGrader: gradeOrangeTabby,
});

await processModel({
  input: 'public/assets/models/owner_rigged.glb',
  output: 'public/assets/models/owner_olive.glb',
  simplifyRatio: 0.09, // 300k -> ~27k tris, smooth background human!
  texSize: 1024,
  baseColorGrader: gradeOwnerOliveAndBlackHair,
});

await processModel({
  input: 'public/assets/models/office_chair.glb',
  output: 'public/assets/models/office_chair_dark.glb',
  simplifyRatio: 0.6,
  texSize: 512,
  baseColorGrader: gradeCharcoalChair,
});

await processModel({
  input: 'public/assets/models/bookshelf.glb',
  output: 'public/assets/models/bookshelf_teal.glb',
  simplifyRatio: 0.7,
  texSize: 512,
  baseColorGrader: gradeTealBookshelf,
  matFilter: (name) => !name.includes('plant'),
});

await processModel({
  input: 'public/assets/models/houseplant.glb',
  output: 'public/assets/models/houseplant_opt.glb',
  simplifyRatio: 0.55,
  texSize: 512,
});

await processModel({
  input: 'public/assets/models/eraser.glb',
  output: 'public/assets/models/eraser_pink.glb',
  simplifyRatio: 1,
  texSize: 256,
  baseColorGrader: gradePinkEraser,
});

await processModel({
  input: 'public/assets/models/desk_lamp_arm_01/desk_lamp_arm_01.gltf',
  output: 'public/assets/models/desk_lamp.glb',
  simplifyRatio: 0.65,
  texSize: 512,
});

await processModel({
  input: 'public/assets/models/Camera_01/Camera_01.gltf',
  output: 'public/assets/models/vintage_camera.glb',
  simplifyRatio: 0.5,
  texSize: 512,
});

await processModel({
  input: 'public/assets/models/book_encyclopedia_set_01/book_encyclopedia_set_01.gltf',
  output: 'public/assets/models/books_set.glb',
  simplifyRatio: 0.45,
  texSize: 512,
});
