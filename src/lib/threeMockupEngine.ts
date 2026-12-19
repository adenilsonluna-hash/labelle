import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  ArtworkPlacement,
  MockupCameraAngle,
  MockupProductSpec,
  MockupScenario,
} from '../types';

export interface VideoExportOptions {
  format: 'square-1080' | 'reels-1080x1920' | 'landscape-1280';
  durationSec?: number;
  onProgress?: (pct: number) => void;
}

export interface VideoExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(34, 24, 44, 0.46)');
  grad.addColorStop(0.55, 'rgba(34, 24, 44, 0.18)');
  grad.addColorStop(1, 'rgba(34, 24, 44, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createPaperEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FCF9F3';
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(130, 118, 138, 0.22)' : 'rgba(216, 194, 160, 0.14)';
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createScenarioBackdropTexture(scenario: MockupScenario, customImg?: HTMLImageElement | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  if (customImg && customImg.naturalWidth > 0) {
    const scale = Math.max(canvas.width / customImg.naturalWidth, canvas.height / customImg.naturalHeight);
    const dw = customImg.naturalWidth * scale;
    const dh = customImg.naturalHeight * scale;
    ctx.drawImage(customImg, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, scenario.bgTop);
    grad.addColorStop(0.65, scenario.bgBottom);
    grad.addColorStop(1, scenario.floorColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle studio vignette light halo in center
    const halo = ctx.createRadialGradient(512, 430, 60, 512, 450, 560);
    halo.addColorStop(0, 'rgba(255,255,255,0.28)');
    halo.addColorStop(0.6, 'rgba(255,255,255,0.05)');
    halo.addColorStop(1, 'rgba(57,52,61,0.10)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintArtworkCanvas(
  canvas: HTMLCanvasElement,
  product: MockupProductSpec,
  placement: ArtworkPlacement,
  img: HTMLImageElement | null,
  face: 'front' | 'back'
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Base surface color
  ctx.fillStyle = placement.bodyColor || product.defaultBodyColor || '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  if (img && img.naturalWidth > 0) {
    ctx.save();
    const imgAspect = img.naturalWidth / img.naturalHeight;
    // On a cylindrical mug, non-panoramic logos/photos center onto the camera-facing front face (u ~ 0.79)
    const baseCenterX = product.geometry === 'mug' && imgAspect < 1.55 ? w * 0.79 : w / 2;
    ctx.translate(baseCenterX + placement.offsetX * w, h / 2 + placement.offsetY * h);
    ctx.rotate((placement.rotationDeg * Math.PI) / 180);

    const canvasAspect = w / h;
    let drawW = w;
    let drawH = h;
    if (product.geometry === 'mug' && imgAspect < 1.55) {
      // Fit neatly on the visible front panel of the mug
      const panelH = h * 0.84;
      const panelW = w * 0.36;
      if (imgAspect > panelW / panelH) {
        drawW = panelW;
        drawH = drawW / imgAspect;
      } else {
        drawH = panelH;
        drawW = drawH * imgAspect;
      }
    } else if (placement.fitMode === 'cover') {
      if (imgAspect > canvasAspect) {
        drawH = h;
        drawW = h * imgAspect;
      } else {
        drawW = w;
        drawH = w / imgAspect;
      }
    } else {
      if (imgAspect > canvasAspect) {
        drawW = w * 0.88;
        drawH = drawW / imgAspect;
      } else {
        drawH = h * 0.88;
        drawW = drawH * imgAspect;
      }
    }
    drawW *= placement.scale;
    drawH *= placement.scale;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    // Rich boutique LA'BELLE studio artwork with balanced contrast under PBR lighting
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#EFE4F8');
    grad.addColorStop(0.5, '#DEC9F0');
    grad.addColorStop(1, '#EBE0F6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const drawBoutiquePanel = (cx: number, panelW: number, subtitle: string) => {
      const padX = Math.round(panelW * 0.08);
      const padY = Math.round(h * 0.09);

      // Decorative soft lilac watercolor blooms
      ctx.fillStyle = 'rgba(130, 88, 168, 0.16)';
      ctx.beginPath();
      ctx.arc(cx - panelW * 0.24, h * 0.25, Math.min(panelW, h) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + panelW * 0.25, h * 0.76, Math.min(panelW, h) * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Double editorial champagne frame
      ctx.strokeStyle = '#B89664';
      ctx.lineWidth = Math.max(3, Math.round(Math.min(panelW, h) * 0.007));
      ctx.strokeRect(cx - panelW / 2 + padX, padY, panelW - padX * 2, h - padY * 2);

      ctx.strokeStyle = 'rgba(110, 74, 145, 0.35)';
      ctx.lineWidth = Math.max(1.5, Math.round(Math.min(panelW, h) * 0.003));
      const innerPad = padX + 10;
      ctx.strokeRect(cx - panelW / 2 + innerPad, padY + 10, panelW - innerPad * 2, h - (padY + 10) * 2);

      // Small champagne diamond flourish above brand
      ctx.fillStyle = '#B89664';
      ctx.beginPath();
      const dy = h * 0.31;
      const dr = Math.max(6, Math.round(Math.min(panelW, h) * 0.018));
      ctx.moveTo(cx, dy - dr);
      ctx.lineTo(cx + dr, dy);
      ctx.lineTo(cx, dy + dr);
      ctx.lineTo(cx - dr, dy);
      ctx.closePath();
      ctx.fill();

      // Monogram emblem
      ctx.fillStyle = '#5F3E7E';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleSize = Math.round(Math.min(panelW, h) * 0.115);
      ctx.font = `700 ${titleSize}px Georgia, serif`;
      ctx.fillText('LA’BELLE', cx, h * 0.45);

      ctx.fillStyle = '#2B2531';
      const subSize = Math.round(Math.min(panelW, h) * 0.048);
      ctx.font = `600 ${subSize}px Inter, system-ui, sans-serif`;
      ctx.fillText(subtitle.slice(0, 28), cx, h * 0.57);

      ctx.fillStyle = '#6A5B78';
      const hintSize = Math.round(Math.min(panelW, h) * 0.036);
      ctx.font = `500 ${hintSize}px Inter, system-ui, sans-serif`;
      ctx.fillText('Arte & Personalizados', cx, h * 0.67);
    };

    if (product.geometry === 'mug') {
      // Place primary emblem squarely facing front camera (u ~ 0.79) and matching reverse emblem (u ~ 0.25) for 360° spins
      drawBoutiquePanel(w * 0.79, w * 0.36, product.name);
      drawBoutiquePanel(w * 0.25, w * 0.36, 'Sua criatividade, nossa identidade.');
    } else {
      drawBoutiquePanel(
        w / 2,
        w,
        face === 'back' ? 'Sua criatividade, nossa identidade.' : product.name
      );
    }
  }

  // Caneca Mágica thermochromic reveal overlay
  if (product.isMagicHeatReveal) {
    const reveal = Math.max(0, Math.min(100, placement.heatRevealPercent ?? 78));
    const darkAlpha = (100 - reveal) / 100;
    if (darkAlpha > 0.01) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, `rgba(28, 24, 32, ${Math.min(0.96, darkAlpha * 1.15)})`);
      grad.addColorStop(0.55, `rgba(28, 24, 32, ${darkAlpha * 0.88})`);
      grad.addColorStop(1, `rgba(28, 24, 32, ${darkAlpha * 0.5})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.roughnessMap) std.roughnessMap.dispose();
        if (std.normalMap) std.normalMap.dispose();
        m.dispose();
      }
    }
  });
}

/**
 * Builds composite multi-part procedural 3D product groups (3–12 parts each),
 * all resting cleanly on y = 0 with bottom-center ground pivots.
 */
function buildCompositeProductMesh(
  product: MockupProductSpec,
  placement: ArtworkPlacement,
  frontTexture: THREE.CanvasTexture,
  backTexture: THREE.CanvasTexture,
  paperEdgeTexture: THREE.CanvasTexture
): THREE.Group {
  const group = new THREE.Group();
  const bodyColor = new THREE.Color(placement.bodyColor || product.defaultBodyColor || '#FFFFFF');
  const interiorColor = new THREE.Color(placement.interiorColor || product.defaultInteriorColor || '#F5EFF9');
  const accentColor = new THREE.Color(placement.accentColor || product.defaultAccentColor || '#D8C2A0');

  const glossyCeramicMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });

  const interiorMat = new THREE.MeshPhysicalMaterial({
    color: interiorColor,
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.65,
    side: THREE.DoubleSide,
  });

  const accentMetalMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.28,
    metalness: 0.72,
  });

  const artworkMat = new THREE.MeshPhysicalMaterial({
    map: frontTexture,
    roughness: product.geometry === 'mug' || product.geometry === 'tile' ? 0.14 : 0.48,
    metalness: 0.02,
    clearcoat: product.geometry === 'mug' || product.geometry === 'tile' ? 0.85 : 0.12,
    clearcoatRoughness: 0.12,
  });

  const backArtworkMat = new THREE.MeshStandardMaterial({
    map: backTexture,
    roughness: 0.48,
    metalness: 0.02,
  });

  if (product.geometry === 'mug') {
    // 1. Hollow ceramic shell via LatheGeometry (bottom, inner cavity, rim lip, outer base)
    const radius = 0.82;
    const height = 1.92;
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(radius - 0.08, 0.0),
      new THREE.Vector2(radius - 0.03, 0.06),
      new THREE.Vector2(radius, 0.12),
      new THREE.Vector2(radius, height - 0.06),
      new THREE.Vector2(radius - 0.025, height),
      new THREE.Vector2(radius - 0.08, height),
      new THREE.Vector2(radius - 0.095, height - 0.08),
      new THREE.Vector2(radius - 0.105, 0.16),
      new THREE.Vector2(0.0, 0.16),
    ];
    const outerShell = new THREE.Mesh(new THREE.LatheGeometry(lathePoints, 56), glossyCeramicMat);
    outerShell.castShadow = true;
    outerShell.receiveShadow = true;
    group.add(outerShell);

    // 2. Colored interior liner (for Caneca Interior & Alça Coloridos / Colorida)
    const innerCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius - 0.098, radius - 0.108, height - 0.18, 48, 1, true),
      interiorMat
    );
    innerCyl.position.y = height / 2 + 0.07;
    group.add(innerCyl);

    const innerFloor = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.106, 40), interiorMat);
    innerFloor.rotation.x = -Math.PI / 2;
    innerFloor.position.y = 0.165;
    group.add(innerFloor);

    // 3. Top rim accent ring
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.052, 0.042, 18, 56),
      new THREE.MeshPhysicalMaterial({
        color: interiorColor,
        roughness: 0.15,
        clearcoat: 0.85,
      })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = height - 0.015;
    group.add(rimRing);

    // 4. Curved C-handle (TubeGeometry along smooth Bezier path)
    const handleCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(radius - 0.04, height * 0.78, 0),
      new THREE.Vector3(radius + 0.62, height * 0.84, 0),
      new THREE.Vector3(radius + 0.62, height * 0.22, 0),
      new THREE.Vector3(radius - 0.04, height * 0.25, 0)
    );
    const handleMat = new THREE.MeshPhysicalMaterial({
      color: accentColor,
      roughness: 0.16,
      clearcoat: 0.85,
    });
    const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 32, 0.105, 16, false), handleMat);
    handleMesh.castShadow = true;
    group.add(handleMesh);

    // 5. Sublimation wrap artwork sleeve (open cylinder slightly outside wall, facing front +Z, gap at handle +X)
    const wrapArc = Math.PI * 1.66;
    const wrapGeo = new THREE.CylinderGeometry(
      radius + 0.008,
      radius + 0.008,
      height * 0.84,
      64,
      1,
      true,
      Math.PI * 0.5 + (Math.PI * 2 - wrapArc) / 2,
      wrapArc
    );
    const wrapMesh = new THREE.Mesh(wrapGeo, artworkMat);
    wrapMesh.position.y = height * 0.5;
    group.add(wrapMesh);

    // 6. Subtle ceramic foot ring at bottom
    const footRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.1, 0.025, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#EAE5EE', roughness: 0.72 })
    );
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.02;
    group.add(footRing);

    // Frame handle gracefully on right silhouette while front wrap artwork faces the camera
    group.rotation.y = 0.14;
    return group;
  }

  if (product.geometry === 'bottle' || product.geometry === 'tumbler') {
    const isTumbler = product.geometry === 'tumbler';
    const baseR = isTumbler ? 0.56 : 0.62;
    const topR = isTumbler ? 0.68 : 0.62;
    const bodyH = isTumbler ? 2.15 : 2.05;

    // 1. Main body cylinder
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(topR, baseR, bodyH, 56),
      new THREE.MeshPhysicalMaterial({
        color: bodyColor,
        roughness: 0.22,
        metalness: 0.18,
        clearcoat: 0.6,
      })
    );
    body.position.y = bodyH / 2 + 0.06;
    body.castShadow = true;
    group.add(body);

    // 2. Artwork print wrap
    const wrapH = bodyH * 0.76;
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(
        THREE.MathUtils.lerp(baseR, topR, 0.88) + 0.007,
        THREE.MathUtils.lerp(baseR, topR, 0.12) + 0.007,
        wrapH,
        64,
        1,
        true
      ),
      artworkMat
    );
    wrap.position.y = bodyH / 2 + 0.04;
    wrap.rotation.y = Math.PI;
    group.add(wrap);

    // 3. Base metallic trim
    const baseTrim = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.005, baseR - 0.02, 0.1, 48), accentMetalMat);
    baseTrim.position.y = 0.05;
    group.add(baseTrim);

    if (isTumbler) {
      // 4. Tumbler clear/champagne lid + drinking rim
      const lidRim = new THREE.Mesh(new THREE.CylinderGeometry(topR + 0.02, topR, 0.14, 48), accentMetalMat);
      lidRim.position.y = bodyH + 0.12;
      group.add(lidRim);
      const lidTop = new THREE.Mesh(
        new THREE.CylinderGeometry(topR - 0.04, topR + 0.01, 0.1, 48),
        new THREE.MeshStandardMaterial({ color: '#39343D', roughness: 0.35 })
      );
      lidTop.position.y = bodyH + 0.22;
      group.add(lidTop);
    } else {
      // 4. Tapered bottle shoulder
      const shoulder = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, topR, 0.42, 48),
        new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.22, metalness: 0.18 })
      );
      shoulder.position.y = bodyH + 0.27;
      group.add(shoulder);
      // 5. Metallic collar + screw cap + loop
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.09, 40), accentMetalMat);
      collar.position.y = bodyH + 0.51;
      group.add(collar);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.32, 0.34, 40),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.32, metalness: 0.5 })
      );
      cap.position.y = bodyH + 0.72;
      group.add(cap);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 12, 32), accentMetalMat);
      loop.position.y = bodyH + 0.94;
      group.add(loop);
    }

    return group;
  }

  if (product.geometry === 'book' || product.geometry === 'binder') {
    const isLandscape = product.widthMm > product.heightMm;
    const isBinder = product.geometry === 'binder';
    const w = isLandscape ? 2.25 : 1.72;
    const h = isLandscape ? 1.65 : 2.34;
    const thickness = isBinder ? 0.42 : 0.26;
    const coverT = 0.036;

    const spineMat = new THREE.MeshStandardMaterial({
      color: placement.spineColor || placement.accentColor || '#9874B8',
      roughness: 0.52,
      metalness: 0.05,
    });

    const boardMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.55,
      metalness: 0.04,
    });

    // 1. Paper block (cream pages with striated edges)
    const paperMat = new THREE.MeshStandardMaterial({
      map: paperEdgeTexture,
      color: '#FFFDF8',
      roughness: 0.85,
    });
    const paperBlock = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.1, h - 0.1, thickness - coverT * 2),
      paperMat
    );
    paperBlock.position.set(0.03, h / 2 + 0.02, 0);
    paperBlock.castShadow = true;
    group.add(paperBlock);

    // 2. Front hardcover board with artwork on front face
    const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(w, h, coverT), [
      boardMat,
      boardMat,
      boardMat,
      boardMat,
      artworkMat, // +Z front
      boardMat,
    ]);
    frontBoard.position.set(0, h / 2 + 0.02, thickness / 2);
    frontBoard.castShadow = true;
    group.add(frontBoard);

    // 3. Back hardcover board with back cover artwork on -Z
    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(w, h, coverT), [
      boardMat,
      boardMat,
      boardMat,
      boardMat,
      boardMat,
      backArtworkMat, // -Z back
    ]);
    backBoard.position.set(0, h / 2 + 0.02, -thickness / 2);
    backBoard.castShadow = true;
    group.add(backBoard);

    // 4. Spine or Wire-o double-loop rings
    if (isBinder) {
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, thickness + coverT), spineMat);
      spine.position.set(-w / 2, h / 2 + 0.02, 0);
      group.add(spine);
      // Spine metallic label holder
      const labelHolder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.2), accentMetalMat);
      labelHolder.position.set(-w / 2 - 0.015, h * 0.68, 0);
      group.add(labelHolder);
    } else {
      // Wire-o double spiral rings along left edge
      const ringCount = 12;
      const ringMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.22,
        metalness: 0.85,
      });
      const ringGeo = new THREE.TorusGeometry(thickness * 0.56, 0.02, 10, 24);
      for (let i = 0; i < ringCount; i++) {
        const t = (i + 0.5) / ringCount;
        const yPos = 0.16 + t * (h - 0.28);
        const r1 = new THREE.Mesh(ringGeo, ringMat);
        r1.position.set(-w / 2 - 0.03, yPos, 0);
        r1.rotation.y = Math.PI / 2;
        group.add(r1);
      }
    }

    // 5. Boutique elastic closure band on right side
    const elasticBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, h + 0.015, thickness + coverT + 0.02),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72 })
    );
    elasticBand.position.set(w * 0.34, h / 2 + 0.02, 0);
    group.add(elasticBand);

    // 6. Satin bookmark ribbon peeking from bottom
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.28, 0.008),
      new THREE.MeshStandardMaterial({ color: '#D8C2A0', roughness: 0.38, metalness: 0.15 })
    );
    ribbon.position.set(w * 0.1, 0.08, 0.02);
    ribbon.rotation.z = 0.12;
    group.add(ribbon);

    // Slight upright editorial tilt so cover faces camera naturally
    group.rotation.x = -0.08;
    group.rotation.y = -0.22;
    return group;
  }

  if (product.geometry === 'box') {
    const bw = 2.05;
    const bh = 0.92;
    const bd = 1.75;
    const baseMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.52 });
    const innerBoxMat = new THREE.MeshStandardMaterial({ color: interiorColor, roughness: 0.6 });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: accentColor,
      roughness: 0.32,
      metalness: 0.15,
      clearcoat: 0.25,
    });

    // 1. Rigid box base
    const base = new THREE.Mesh(new THREE.BoxGeometry(bw, bh * 0.74, bd), baseMat);
    base.position.y = bh * 0.37;
    base.castShadow = true;
    group.add(base);

    // 2. Inner shoulder reveal lip
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.04, 0.06, bd - 0.04), innerBoxMat);
    shoulder.position.y = bh * 0.76;
    group.add(shoulder);

    // 3. Beveled lid with artwork on top (+Y face index 2)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, bh * 0.28, bd + 0.06), [
      baseMat,
      baseMat,
      artworkMat, // +Y top
      baseMat,
      baseMat,
      baseMat,
    ]);
    lid.position.y = bh * 0.9;
    lid.castShadow = true;
    group.add(lid);

    // 4. Cross satin ribbon bands
    const bandX = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, bh + 0.04, 0.14), ribbonMat);
    bandX.position.y = bh * 0.52;
    group.add(bandX);
    const bandZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, bh + 0.04, bd + 0.08), ribbonMat);
    bandZ.position.y = bh * 0.52;
    group.add(bandZ);

    // 5. Sculpted satin bow loops on top
    const bowLoopGeo = new THREE.TorusGeometry(0.16, 0.04, 12, 24);
    const leftLoop = new THREE.Mesh(bowLoopGeo, ribbonMat);
    leftLoop.position.set(-0.16, bh + 0.14, 0);
    leftLoop.rotation.set(0.35, 0.2, 0.45);
    group.add(leftLoop);
    const rightLoop = new THREE.Mesh(bowLoopGeo, ribbonMat);
    rightLoop.position.set(0.16, bh + 0.14, 0);
    rightLoop.rotation.set(0.35, -0.2, -0.45);
    group.add(rightLoop);
    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), ribbonMat);
    bowKnot.position.set(0, bh + 0.11, 0);
    group.add(bowKnot);

    group.rotation.y = -0.35;
    return group;
  }

  if (product.geometry === 'tile' || product.geometry === 'mousepad') {
    const isMousepad = product.geometry === 'mousepad';
    const aspect = product.widthMm / product.heightMm;
    const w = aspect >= 1 ? 2.1 : 1.65;
    const h = w / aspect;
    const d = isMousepad ? 0.07 : 0.12;
    const edgeMat = new THREE.MeshStandardMaterial({
      color: isMousepad ? '#2C2731' : '#F4F1F6',
      roughness: isMousepad ? 0.85 : 0.35,
    });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      artworkMat,
      edgeMat,
    ]);
    if (isMousepad) {
      // Lay mousepad gently flat with slight presentation pitch
      slab.rotation.x = -Math.PI / 2 + 0.38;
      slab.position.y = 0.58;
    } else {
      // Ceramic tile resting on small champagne wooden easel stand
      slab.position.set(0, h / 2 + 0.08, 0);
      slab.rotation.x = -0.14;

      const standMat = new THREE.MeshStandardMaterial({ color: '#D8C2A0', roughness: 0.62 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), standMat);
      legL.position.set(-w * 0.28, 0.4, -0.32);
      legL.rotation.x = 0.35;
      group.add(legL);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), standMat);
      legR.position.set(w * 0.28, 0.4, -0.32);
      legR.rotation.x = 0.35;
      group.add(legR);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.08, 0.16), standMat);
      lip.position.set(0, 0.05, 0.12);
      group.add(lip);
    }
    slab.castShadow = true;
    group.add(slab);
    group.rotation.y = -0.18;
    return group;
  }

  if (product.geometry === 'pillow') {
    // Puffed fabric cushion using scaled Sphere + edge piping + front/back artwork planes
    const pillowGeo = new THREE.BoxGeometry(1.95, 1.95, 0.55, 20, 20, 6);
    const pos = pillowGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nx = x / 0.975;
      const ny = y / 0.975;
      const puff = Math.max(0, 1 - (nx * nx * 0.42 + ny * ny * 0.42));
      pos.setZ(i, z * (0.45 + puff * 0.95));
    }
    pillowGeo.computeVertexNormals();

    const fabricSideMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.88 });
    const fabricFrontMat = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.85 });
    const fabricBackMat = new THREE.MeshStandardMaterial({ map: backTexture, roughness: 0.85 });

    const pillowMesh = new THREE.Mesh(pillowGeo, [
      fabricSideMat,
      fabricSideMat,
      fabricSideMat,
      fabricSideMat,
      fabricFrontMat,
      fabricBackMat,
    ]);
    pillowMesh.position.y = 1.04;
    pillowMesh.castShadow = true;
    group.add(pillowMesh);

    // Subtle edge seam trim
    const seamMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.78 });
    const topSeam = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.96, 12), seamMat);
    topSeam.rotation.z = Math.PI / 2;
    topSeam.position.set(0, 2.02, 0);
    group.add(topSeam);
    const botSeam = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.96, 12), seamMat);
    botSeam.rotation.z = Math.PI / 2;
    botSeam.position.set(0, 0.06, 0);
    group.add(botSeam);

    group.rotation.y = -0.22;
    return group;
  }

  if (product.geometry === 'tote') {
    const canvasMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.92 });
    const printFabricMat = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.88 });

    // 1. Tote bag body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.05, 0.24), [
      canvasMat,
      canvasMat,
      canvasMat,
      canvasMat,
      printFabricMat,
      canvasMat,
    ]);
    body.position.y = 1.04;
    body.castShadow = true;
    group.add(body);

    // 2. Top folded hem
    const hem = new THREE.Mesh(new THREE.BoxGeometry(1.87, 0.11, 0.27), canvasMat);
    hem.position.y = 2.03;
    group.add(hem);

    // 3. Twin arched cotton shoulder straps
    const strapMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.86 });
    for (const zOff of [0.1, -0.1]) {
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-0.46, 2.02, zOff),
        new THREE.Vector3(-0.42, 2.92, zOff),
        new THREE.Vector3(0.42, 2.92, zOff),
        new THREE.Vector3(0.46, 2.02, zOff)
      );
      const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.042, 10, false), strapMat);
      group.add(strap);
    }

    group.rotation.y = -0.2;
    return group;
  }

  if (product.geometry === 'shirt') {
    const cottonMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.88 });
    const printMat = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.82 });

    // 1. Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.15, 0.28), cottonMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    group.add(torso);

    // 2. Left & Right sleeves
    const sleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.25), cottonMat);
    sleeveL.position.set(-1.02, 1.82, 0);
    sleeveL.rotation.z = 0.42;
    group.add(sleeveL);
    const sleeveR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.25), cottonMat);
    sleeveR.position.set(1.02, 1.82, 0);
    sleeveR.rotation.z = -0.42;
    group.add(sleeveR);

    // 3. Ribbed collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.05, 12, 32, Math.PI),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.85 })
    );
    collar.position.set(0, 2.16, 0.02);
    collar.rotation.z = Math.PI;
    group.add(collar);

    // 4. Chest print area (A4/A3 proportion)
    const printPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.32), printMat);
    printPlane.position.set(0, 1.24, 0.146);
    group.add(printPlane);

    group.rotation.y = -0.18;
    return group;
  }

  if (product.geometry === 'keychain') {
    // 1. Acrylic/polymer medallion
    const medallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 0.11, 56),
      new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.12, clearcoat: 0.95 })
    );
    medallion.rotation.x = Math.PI / 2;
    medallion.position.y = 0.88;
    medallion.castShadow = true;
    group.add(medallion);

    // 2. Front & back circular artwork decals
    const frontDisc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 56), artworkMat);
    frontDisc.position.set(0, 0.88, 0.06);
    group.add(frontDisc);
    const backDisc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 56), backArtworkMat);
    backDisc.position.set(0, 0.88, -0.06);
    backDisc.rotation.y = Math.PI;
    group.add(backDisc);

    // 3. Top eyelet + chain link + metallic keyring
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 12, 24), accentMetalMat);
    eyelet.position.set(0, 1.72, 0);
    group.add(eyelet);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 10, 20), accentMetalMat);
    chain.position.set(0, 1.92, 0);
    chain.rotation.y = Math.PI / 2;
    group.add(chain);
    const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 14, 36), accentMetalMat);
    keyRing.position.set(0, 2.3, 0);
    group.add(keyRing);

    group.rotation.y = -0.22;
    return group;
  }

  // Default: 'pouch' (Necessaire / Estojo Box with zipper & pull tab)
  const pw = product.widthMm >= 205 ? 2.15 : 1.95;
  const ph = product.heightMm <= 100 ? 0.96 : 1.32;
  const pd = 0.76;
  const pouchSideMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.74 });
  const pouchFrontMat = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.68 });

  const pouchBody = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), [
    pouchSideMat,
    pouchSideMat,
    pouchSideMat,
    pouchSideMat,
    pouchFrontMat,
    pouchSideMat,
  ]);
  pouchBody.position.y = ph / 2 + 0.02;
  pouchBody.castShadow = true;
  group.add(pouchBody);

  // Top zipper track + metallic slider pull
  const zipperTrack = new THREE.Mesh(
    new THREE.BoxGeometry(pw + 0.02, 0.055, 0.08),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42, metalness: 0.45 })
  );
  zipperTrack.position.set(0, ph + 0.04, 0);
  group.add(zipperTrack);

  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), accentMetalMat);
  slider.position.set(pw * 0.42, ph + 0.07, 0);
  group.add(slider);

  const pullTab = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 10, 20), accentMetalMat);
  pullTab.position.set(pw * 0.49, ph + 0.04, 0.05);
  pullTab.rotation.y = 0.4;
  group.add(pullTab);

  group.rotation.y = -0.25;
  return group;
}

export class ThreeMockupEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;
  private resizeObserver: ResizeObserver;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private contactShadowMesh: THREE.Mesh;
  private floorMesh: THREE.Mesh;
  private paperEdgeTexture: THREE.CanvasTexture;

  private productGroup: THREE.Group | null = null;
  private frontCanvas: HTMLCanvasElement;
  private backCanvas: HTMLCanvasElement;
  private frontTexture: THREE.CanvasTexture;
  private backTexture: THREE.CanvasTexture;
  private backdropTexture: THREE.CanvasTexture | null = null;

  private currentProduct: MockupProductSpec;
  private currentPlacement: ArtworkPlacement;
  private currentScenario: MockupScenario;

  private renderPending = false;
  private disposed = false;
  private updateToken = 0;

  constructor(
    container: HTMLElement,
    initialProduct: MockupProductSpec,
    initialPlacement: ArtworkPlacement,
    initialScenario: MockupScenario
  ) {
    this.container = container;
    this.currentProduct = initialProduct;
    this.currentPlacement = initialPlacement;
    this.currentScenario = initialScenario;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(320, container.clientWidth || 640);
    const height = Math.max(320, container.clientHeight || 480);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // PMREM Studio RoomEnvironment calibrated for rich glossy ceramic & metallic highlights without washing out pastels
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    this.camera.position.set(0.35, 1.85, 5.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.02, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 9.0;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.minPolarAngle = 0.12;
    this.controls.addEventListener('change', () => this.requestRender());

    // 3-point boutique studio lighting balanced for crisp pastel & white contrast
    this.hemiLight = new THREE.HemisphereLight('#FFFFFF', '#D4C2E6', 0.4);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF7EE', 1.28);
    this.keyLight.position.set(3.8, 5.6, 4.4);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#E5DCF5', 0.42);
    this.fillLight.position.set(-4.2, 2.8, 3.0);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#FFEDCF', 0.58);
    this.rimLight.position.set(-1.5, 4.0, -4.5);
    this.scene.add(this.rimLight);

    // Subtle studio plinth/floor
    this.floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 64),
      new THREE.MeshStandardMaterial({
        color: initialScenario.floorColor,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -0.01;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    // Grounded soft contact shadow plane directly beneath the product
    const shadowTex = createContactShadowTexture();
    this.contactShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: initialScenario.shadowOpacity,
        depthWrite: false,
      })
    );
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.y = 0.002;
    this.scene.add(this.contactShadowMesh);

    this.paperEdgeTexture = createPaperEdgeTexture();

    // Dynamic 2D artwork canvases mapped onto 3D product UV surfaces
    this.frontCanvas = document.createElement('canvas');
    this.frontCanvas.width = 1024;
    this.frontCanvas.height = 1024;
    this.frontTexture = new THREE.CanvasTexture(this.frontCanvas);
    this.frontTexture.colorSpace = THREE.SRGBColorSpace;
    this.frontTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.backCanvas = document.createElement('canvas');
    this.backCanvas.width = 1024;
    this.backCanvas.height = 1024;
    this.backTexture = new THREE.CanvasTexture(this.backCanvas);
    this.backTexture.colorSpace = THREE.SRGBColorSpace;
    this.backTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    void this.applyScenario(initialScenario);
    void this.rebuildProduct(initialProduct, initialPlacement);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(280, this.container.clientWidth);
    const height = Math.max(260, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  }

  private afterDraw(fn: () => void): void {
    if (!this.isSoftwareGl) {
      requestAnimationFrame(fn);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.TIMEOUT_EXPIRED) {
            setTimeout(poll, 8);
          } else {
            gl.deleteSync(sync);
            fn();
          }
        };
        setTimeout(poll, 4);
        return;
      }
    }
    setTimeout(fn, 16);
  }

  public requestRender(): void {
    if (this.disposed || this.renderPending) return;
    this.renderPending = true;
    const run = () => {
      if (this.disposed) return;
      this.renderPending = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    if (this.isSoftwareGl) {
      this.afterDraw(run);
    } else {
      requestAnimationFrame(run);
    }
  }

  public async applyScenario(scenario: MockupScenario): Promise<void> {
    this.currentScenario = scenario;
    const customImg = scenario.customImageUrl ? await loadHtmlImage(scenario.customImageUrl) : null;
    if (this.disposed) return;

    if (this.backdropTexture) {
      this.backdropTexture.dispose();
    }
    this.backdropTexture = createScenarioBackdropTexture(scenario, customImg);
    this.scene.background = this.backdropTexture;

    const floorMat = this.floorMesh.material as THREE.MeshStandardMaterial;
    floorMat.color.set(scenario.floorColor);
    floorMat.needsUpdate = true;

    const shadowMat = this.contactShadowMesh.material as THREE.MeshBasicMaterial;
    shadowMat.opacity = Math.max(0.05, Math.min(0.65, scenario.shadowOpacity));
    shadowMat.needsUpdate = true;

    // Warmth shift on key light
    const warmHex = scenario.lightWarmth >= 0 ? '#FFF3E0' : '#EBF2FF';
    this.keyLight.color.set('#FFFFFF').lerp(new THREE.Color(warmHex), Math.abs(scenario.lightWarmth) * 0.75);
    this.rimLight.color.set(scenario.accentLightColor || '#FFF0DB');

    this.requestRender();
  }

  public async rebuildProduct(product: MockupProductSpec, placement: ArtworkPlacement): Promise<void> {
    const token = ++this.updateToken;
    this.currentProduct = product;
    this.currentPlacement = placement;

    const [frontImg, backImg] = await Promise.all([
      placement.imageUrl ? loadHtmlImage(placement.imageUrl) : Promise.resolve(null),
      placement.backImageUrl ? loadHtmlImage(placement.backImageUrl) : Promise.resolve(null),
    ]);
    if (this.disposed || token !== this.updateToken) return;

    // Match aspect ratio of artwork texture cleanly to product printable mm
    const ratio = product.widthMm / Math.max(1, product.heightMm);
    const texW = ratio >= 1 ? 1024 : Math.max(512, Math.round(1024 * ratio));
    const texH = ratio >= 1 ? Math.max(512, Math.round(1024 / ratio)) : 1024;
    if (this.frontCanvas.width !== texW || this.frontCanvas.height !== texH) {
      this.frontCanvas.width = texW;
      this.frontCanvas.height = texH;
      this.backCanvas.width = texW;
      this.backCanvas.height = texH;
      this.frontTexture.dispose();
      this.backTexture.dispose();
      this.frontTexture = new THREE.CanvasTexture(this.frontCanvas);
      this.frontTexture.colorSpace = THREE.SRGBColorSpace;
      this.frontTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.backTexture = new THREE.CanvasTexture(this.backCanvas);
      this.backTexture.colorSpace = THREE.SRGBColorSpace;
      this.backTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }

    paintArtworkCanvas(this.frontCanvas, product, placement, frontImg, 'front');
    paintArtworkCanvas(this.backCanvas, product, placement, backImg || frontImg, 'back');
    this.frontTexture.needsUpdate = true;
    this.backTexture.needsUpdate = true;

    if (this.productGroup) {
      this.scene.remove(this.productGroup);
      // Dispose only non-shared geometries/materials
      this.productGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m.dispose();
        }
      });
      this.productGroup = null;
    }

    this.productGroup = buildCompositeProductMesh(
      product,
      placement,
      this.frontTexture,
      this.backTexture,
      this.paperEdgeTexture
    );
    this.scene.add(this.productGroup);

    // Frame camera target cleanly to product bounding box center
    const box = new THREE.Box3().setFromObject(this.productGroup);
    const center = new THREE.Vector3();
    box.getCenter(center);
    this.controls.target.set(0, Math.max(0.55, center.y), 0);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  public setCameraAngle(angle: MockupCameraAngle): void {
    if (this.disposed) return;
    const targetY = this.controls.target.y || 1.0;
    const dist = 5.1;
    switch (angle) {
      case 'front':
        this.camera.position.set(0, targetY + 0.18, dist);
        break;
      case 'three-quarter':
        this.camera.position.set(dist * 0.56, targetY + 0.95, dist * 0.78);
        break;
      case 'side':
        this.camera.position.set(dist, targetY + 0.28, 0.25);
        break;
      case 'back':
        this.camera.position.set(0.25, targetY + 0.28, -dist);
        break;
      case 'top':
        this.camera.position.set(0.15, targetY + dist * 0.95, 1.35);
        break;
    }
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  public setZoomDelta(factor: number): void {
    if (this.disposed) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 2.5, 8.6);
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  public exportSnapshot(mimeType: 'image/png' | 'image/jpeg' = 'image/png', quality = 0.95): string {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL(mimeType, quality);
  }

  /**
   * Real promotional 360° turntable video recorder directly from the WebGL canvas.
   */
  public async recordPromotionalVideo(options: VideoExportOptions): Promise<VideoExportResult> {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Este navegador não suporta gravação de vídeo via MediaRecorder.');
    }

    const durationMs = Math.max(2500, Math.min(10000, (options.durationSec ?? 4.5) * 1000));
    const prevWidth = this.renderer.domElement.width;
    const prevHeight = this.renderer.domElement.height;
    const prevStyleW = this.renderer.domElement.style.width;
    const prevStyleH = this.renderer.domElement.style.height;
    const prevPos = this.camera.position.clone();
    const prevRotY = this.productGroup?.rotation.y ?? 0;

    // Target resolution capped sensibly on software GL so recording stays responsive
    const targetDims =
      options.format === 'reels-1080x1920'
        ? this.isSoftwareGl
          ? { w: 540, h: 960 }
          : { w: 1080, h: 1920 }
        : options.format === 'landscape-1280'
          ? this.isSoftwareGl
            ? { w: 640, h: 360 }
            : { w: 1280, h: 720 }
          : this.isSoftwareGl
            ? { w: 600, h: 600 }
            : { w: 1080, h: 1080 };

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const extension: 'mp4' | 'webm' = chosenMime.includes('mp4') ? 'mp4' : 'webm';

    this.camera.aspect = targetDims.w / targetDims.h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(targetDims.w, targetDims.h, false);

    const stream = this.renderer.domElement.captureStream(30);
    const recorder = new MediaRecorder(stream, {
      mimeType: chosenMime,
      videoBitsPerSecond: 4_500_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<VideoExportResult>((resolve, reject) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: chosenMime });
        const url = URL.createObjectURL(blob);
        resolve({ blob, url, mimeType: chosenMime, extension });
      };
      recorder.onerror = () => reject(new Error('Falha durante a gravação do vídeo promocional.'));
    });

    recorder.start(100);
    const startTime = performance.now();
    const targetY = this.controls.target.y || 1.0;

    await new Promise<void>((resolve) => {
      const step = () => {
        if (this.disposed) {
          resolve();
          return;
        }
        const elapsed = performance.now() - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        options.onProgress?.(Math.round(progress * 100));

        // Smooth 360° turntable rotation + subtle boutique dolly zoom
        const angle = progress * Math.PI * 2;
        const zoomDist = 5.15 - Math.sin(progress * Math.PI) * 0.55;
        this.camera.position.set(
          Math.sin(angle) * zoomDist,
          targetY + 0.65 + Math.sin(progress * Math.PI * 2) * 0.14,
          Math.cos(angle) * zoomDist
        );
        this.camera.lookAt(this.controls.target);
        this.renderer.render(this.scene, this.camera);

        if (progress < 1) {
          this.afterDraw(step);
        } else {
          resolve();
        }
      };
      step();
    });

    recorder.stop();
    stream.getTracks().forEach((t) => t.stop());

    // Restore viewport size & camera smoothly
    this.camera.position.copy(prevPos);
    if (this.productGroup) this.productGroup.rotation.y = prevRotY;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.style.width = prevStyleW;
    this.renderer.domElement.style.height = prevStyleH;
    this.handleResize();
    if (prevWidth && prevHeight) {
      this.requestRender();
    }

    return donePromise;
  }

  public dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.controls.dispose();
    if (this.productGroup) {
      this.scene.remove(this.productGroup);
      disposeObjectTree(this.productGroup);
    }
    this.frontTexture.dispose();
    this.backTexture.dispose();
    this.paperEdgeTexture.dispose();
    if (this.backdropTexture) this.backdropTexture.dispose();
    this.envRT.dispose();
    disposeObjectTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
