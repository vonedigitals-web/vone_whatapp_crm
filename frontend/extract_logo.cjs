const fs = require('fs');
const path = require('path');
const jpeg = require('jpeg-js');
const { PNG } = require('pngjs');

const jpegPath = path.join(__dirname, 'public', 'WhatsApp Image 2026-09-17 at 11.30.32 AM.jpeg');
const jpegData = fs.readFileSync(jpegPath);
const rawData = jpeg.decode(jpegData, { useTArray: true });

console.log(`Original size: ${rawData.width}x${rawData.height}`);

// Find bounding box of the non-white pixels (logo)
let minX = rawData.width, maxX = 0, minY = rawData.height, maxY = 0;
for (let y = 0; y < rawData.height; y++) {
  for (let x = 0; x < rawData.width; x++) {
    const idx = (y * rawData.width + x) * 4;
    const r = rawData.data[idx];
    const g = rawData.data[idx + 1];
    const b = rawData.data[idx + 2];
    const brightness = (r + g + b) / 3;
    if (brightness < 220) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}

console.log(`Logo bounds: (${minX}, ${minY}) to (${maxX}, ${maxY})`);
const w = maxX - minX + 1;
const h = maxY - minY + 1;
console.log(`Crop dimensions: ${w}x${h}`);

// Add padding to make square
const size = Math.max(w, h);
const padX = Math.floor((size - w) / 2);
const padY = Math.floor((size - h) / 2);

// Function to generate a transparent PNG with target color (e.g. white, black, or custom)
function createTransparentLogo(color = [255, 255, 255]) {
  const png = new PNG({ width: size, height: size });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 0;
    png.data[i + 1] = 0;
    png.data[i + 2] = 0;
    png.data[i + 3] = 0;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const srcIdx = ((minY + y) * rawData.width + (minX + x)) * 4;
      const r = rawData.data[srcIdx];
      const g = rawData.data[srcIdx + 1];
      const b = rawData.data[srcIdx + 2];
      const brightness = (r + g + b) / 3;

      const alpha = Math.max(0, Math.min(255, Math.round(255 - brightness)));
      if (alpha > 10) {
        const dstIdx = ((padY + y) * size + (padX + x)) * 4;
        png.data[dstIdx] = color[0];
        png.data[dstIdx + 1] = color[1];
        png.data[dstIdx + 2] = color[2];
        png.data[dstIdx + 3] = alpha;
      }
    }
  }
  return png;
}

// Function to create a styled Badge (e.g. rounded square black or green background with white logo)
function createBadge(bgGradientStart, bgGradientEnd, targetSize = 512, cornerRadiusRatio = 0.25, withBorder = false) {
  const png = new PNG({ width: targetSize, height: targetSize });
  const radius = targetSize * cornerRadiusRatio;
  
  // Render rounded background
  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const idx = (y * targetSize + x) * 4;
      
      let inside = true;
      let dist = 0;
      if (x < radius && y < radius) {
        dist = Math.hypot(x - radius, y - radius);
        if (dist > radius) inside = false;
      } else if (x > targetSize - 1 - radius && y < radius) {
        dist = Math.hypot(x - (targetSize - 1 - radius), y - radius);
        if (dist > radius) inside = false;
      } else if (x < radius && y > targetSize - 1 - radius) {
        dist = Math.hypot(x - radius, y - (targetSize - 1 - radius));
        if (dist > radius) inside = false;
      } else if (x > targetSize - 1 - radius && y > targetSize - 1 - radius) {
        dist = Math.hypot(x - (targetSize - 1 - radius), y - (targetSize - 1 - radius));
        if (dist > radius) inside = false;
      }

      if (inside) {
        const t = (x + y) / (2 * targetSize);
        let r = Math.round(bgGradientStart[0] * (1 - t) + bgGradientEnd[0] * t);
        let g = Math.round(bgGradientStart[1] * (1 - t) + bgGradientEnd[1] * t);
        let b = Math.round(bgGradientStart[2] * (1 - t) + bgGradientEnd[2] * t);
        
        // Edge anti-aliasing for corners
        if (dist > radius - 1 && dist <= radius) {
          png.data[idx + 3] = Math.round(255 * (radius - dist));
        } else {
          png.data[idx + 3] = 255;
        }

        // Optional subtle premium border highlight (e.g. for dark black badges)
        if (withBorder) {
          if (x <= 4 || x >= targetSize - 5 || y <= 4 || y >= targetSize - 5 || (dist > radius - 6 && dist <= radius)) {
            r = Math.min(255, r + 45);
            g = Math.min(255, g + 45);
            b = Math.min(255, b + 45);
          }
        }

        png.data[idx] = r;
        png.data[idx + 1] = g;
        png.data[idx + 2] = b;
      } else {
        png.data[idx + 3] = 0;
      }
    }
  }

  // Stamp white logo in center with scaling (62% of badge size)
  const logoScale = (targetSize * 0.62) / size;
  const logoScaledSize = Math.round(size * logoScale);
  const startX = Math.round((targetSize - logoScaledSize) / 2);
  const startY = Math.round((targetSize - logoScaledSize) / 2);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const srcIdx = ((minY + y) * rawData.width + (minX + x)) * 4;
      const brightness = (rawData.data[srcIdx] + rawData.data[srcIdx + 1] + rawData.data[srcIdx + 2]) / 3;
      const alpha = Math.max(0, Math.min(255, Math.round(255 - brightness)));

      if (alpha > 15) {
        const destX = startX + Math.round((padX + x) * logoScale);
        const destY = startY + Math.round((padY + y) * logoScale);

        if (destX >= 0 && destX < targetSize && destY >= 0 && destY < targetSize) {
          const dstIdx = (destY * targetSize + destX) * 4;
          const currentAlpha = png.data[dstIdx + 3];
          if (currentAlpha > 0) {
            const a = alpha / 255;
            png.data[dstIdx] = Math.round(255 * a + png.data[dstIdx] * (1 - a));
            png.data[dstIdx + 1] = Math.round(255 * a + png.data[dstIdx + 1] * (1 - a));
            png.data[dstIdx + 2] = Math.round(255 * a + png.data[dstIdx + 2] * (1 - a));
          }
        }
      }
    }
  }

  return png;
}

// 1. Transparent PNGs
const whitePng = createTransparentLogo([255, 255, 255]);
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-white.png'), PNG.sync.write(whitePng));
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo.png'), PNG.sync.write(whitePng));

const blackPng = createTransparentLogo([15, 23, 42]);
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-transparent-black.png'), PNG.sync.write(blackPng));

// 2. Pure Black / Obsidian Sleek Badge (#09090b to #18181b)
const blackBadge = createBadge([10, 10, 12], [24, 24, 27], 512, 0.25, true);
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-black.png'), PNG.sync.write(blackBadge));
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-dark.png'), PNG.sync.write(blackBadge));
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-indigo.png'), PNG.sync.write(blackBadge));
fs.writeFileSync(path.join(__dirname, 'public', 'favicon.png'), PNG.sync.write(blackBadge));
fs.writeFileSync(path.join(__dirname, 'public', 'favicon.ico'), PNG.sync.write(blackBadge));

// 3. Emerald Badge (kept as optional asset)
const emeraldBadge = createBadge([16, 185, 129], [5, 150, 105], 512, 0.25, false);
fs.writeFileSync(path.join(__dirname, 'public', 'vone-logo-emerald.png'), PNG.sync.write(emeraldBadge));

console.log('Successfully generated Black Favicon and updated all assets!');
