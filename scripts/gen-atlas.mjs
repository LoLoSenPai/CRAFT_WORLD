/**
 * Generates Phaser JSON Hash atlas files for each building spritesheet.
 * Detects frame boundaries via pixel analysis (column/row non-transparent bands).
 */
import fs from "fs";
import path from "path";
import zlib from "zlib";

function decodePNG(filePath) {
  const buf = fs.readFileSync(filePath);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const colorType = buf[25]; // 6 = RGBA, 2 = RGB, etc.
  const bitDepth = buf[24];

  // Collect IDAT chunks
  let off = 8;
  const idats = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    if (type === "IDAT") idats.push(buf.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));

  // Determine bytes per pixel
  let bpp;
  if (colorType === 6)
    bpp = 4; // RGBA
  else if (colorType === 2)
    bpp = 3; // RGB (no alpha)
  else if (colorType === 4)
    bpp = 2; // Greyscale + alpha
  else if (colorType === 0)
    bpp = 1; // Greyscale
  else throw new Error(`Unsupported color type: ${colorType}`);

  const rowBytes = w * bpp + 1; // +1 for filter byte

  // Reconstruct filtered rows (handle basic PNG filtering)
  const pixels = Buffer.alloc(w * h * bpp);
  const prevRow = Buffer.alloc(w * bpp);

  for (let y = 0; y < h; y++) {
    const filterType = raw[y * rowBytes];
    const rowStart = y * rowBytes + 1;
    const outStart = y * w * bpp;

    for (let x = 0; x < w * bpp; x++) {
      const rawByte = raw[rowStart + x];
      let a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      let b = prevRow[x];
      let c = x >= bpp ? prevRow[x - bpp] : 0;

      let val;
      switch (filterType) {
        case 0:
          val = rawByte;
          break;
        case 1:
          val = (rawByte + a) & 0xff;
          break;
        case 2:
          val = (rawByte + b) & 0xff;
          break;
        case 3:
          val = (rawByte + Math.floor((a + b) / 2)) & 0xff;
          break;
        case 4: {
          // Paeth
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          val = (rawByte + pr) & 0xff;
          break;
        }
        default:
          val = rawByte;
      }
      pixels[outStart + x] = val;
    }
    // Copy current row to prevRow for next iteration
    pixels.copy(prevRow, 0, outStart, outStart + w * bpp);
  }

  return { w, h, bpp, pixels };
}

function isPixelTransparent(pixels, bpp, w, x, y) {
  if (bpp === 4) return pixels[y * w * 4 + x * 4 + 3] === 0;
  if (bpp === 2) return pixels[y * w * 2 + x * 2 + 1] === 0;
  // For RGB or greyscale without alpha, never transparent
  return false;
}

function detectColumns(img) {
  const { w, h, bpp, pixels } = img;
  // Find columns that are entirely transparent
  const colHasContent = new Array(w).fill(false);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (!isPixelTransparent(pixels, bpp, w, x, y)) {
        colHasContent[x] = true;
        break;
      }
    }
  }
  // Find contiguous bands of columns with content
  const bands = [];
  let inBand = false,
    start = 0;
  for (let x = 0; x <= w; x++) {
    const hasContent = x < w ? colHasContent[x] : false;
    if (hasContent && !inBand) {
      inBand = true;
      start = x;
    }
    if (!hasContent && inBand) {
      inBand = false;
      bands.push({ x: start, w: x - start });
    }
  }
  return bands;
}

function detectFramesInColumn(img, colX, colW, mergeGap = 10) {
  const { w, h, bpp, pixels } = img;
  // For each row, check if there's any content in this column range
  const rowHasContent = new Array(h).fill(false);
  for (let y = 0; y < h; y++) {
    for (let x = colX; x < colX + colW; x++) {
      if (!isPixelTransparent(pixels, bpp, w, x, y)) {
        rowHasContent[y] = true;
        break;
      }
    }
  }
  // Find contiguous bands of rows with content, merging small gaps
  const rawBands = [];
  let inBand = false,
    start = 0;
  for (let y = 0; y <= h; y++) {
    const has = y < h ? rowHasContent[y] : false;
    if (has && !inBand) {
      inBand = true;
      start = y;
    }
    if (!has && inBand) {
      inBand = false;
      rawBands.push({ y: start, h: y - start });
    }
  }
  // Merge bands that are close together (internal transparency within a sprite)
  const merged = [];
  for (const band of rawBands) {
    if (
      merged.length > 0 &&
      band.y - (merged[merged.length - 1].y + merged[merged.length - 1].h) <=
        mergeGap
    ) {
      const prev = merged[merged.length - 1];
      prev.h = band.y + band.h - prev.y;
    } else {
      merged.push({ ...band });
    }
  }
  return merged;
}

function getTightBounds(img, rx, ry, rw, rh) {
  const { w, bpp, pixels } = img;
  let minX = rx + rw,
    maxX = rx,
    minY = ry + rh,
    maxY = ry;
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      if (!isPixelTransparent(pixels, bpp, w, x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX > maxX) return null; // Fully empty
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Building definitions: name, expected frame count
const buildings = [
  { name: "Stone", frames: 7 },
  { name: "Clay", frames: 8 },
  { name: "Copper", frames: 10 },
  { name: "Energy", frames: 10 },
  { name: "Storage", frames: 1 },
  { name: "Earth", frames: 2 },
  { name: "GenericRuin", frames: 1 },
];

const srcDir = "public/assets/buildings";
const outDir = "public/assets/buildings";

for (const bld of buildings) {
  const pngPath = path.join(srcDir, bld.name + ".png");
  console.log(`\nProcessing ${bld.name} (${bld.frames} frames)...`);
  const img = decodePNG(pngPath);
  console.log(`  Image: ${img.w}x${img.h}, bpp=${img.bpp}`);

  const colBands = detectColumns(img);
  console.log(
    `  Columns: ${colBands.map((c) => `x:${c.x} w:${c.w}`).join(", ")}`,
  );

  const numCols = colBands.length;
  const numRows = Math.ceil(bld.frames / numCols);
  console.log(`  Grid: ${numCols} cols x ${numRows} rows`);

  // Detect frame row boundaries per column
  const colFrames = colBands.map((col, ci) => {
    const frames = detectFramesInColumn(img, col.x, col.w);
    console.log(
      `  Col ${ci} (x:${col.x}): ${frames.length} frame groups: ${frames.map((f) => `y:${f.y} h:${f.h}`).join(", ")}`,
    );
    return frames;
  });

  // Build frame list: scan left-to-right, top-to-bottom
  // We need to interleave columns row by row
  const frameRects = [];

  if (numCols === 1) {
    // Simple vertical strip
    for (const f of colFrames[0]) {
      const tight = getTightBounds(img, 0, f.y, img.w, f.h);
      if (tight) frameRects.push(tight);
    }
  } else {
    // Multi-column: merge rows from all columns by Y position
    // Pair frames across columns by sorted Y position
    const allFrames = [];
    for (let ci = 0; ci < numCols; ci++) {
      for (let fi = 0; fi < colFrames[ci].length; fi++) {
        const f = colFrames[ci][fi];
        allFrames.push({
          col: ci,
          y: f.y,
          h: f.h,
          colX: colBands[ci].x,
          colW: colBands[ci].w,
        });
      }
    }
    // Sort by Y then by col index to get row-major order
    allFrames.sort((a, b) => a.y - b.y || a.col - b.col);

    // Group into rows by proximity (frames on the same row have similar Y)
    const rows = [];
    let currentRow = [allFrames[0]];
    for (let i = 1; i < allFrames.length; i++) {
      const prev = currentRow[0];
      if (Math.abs(allFrames[i].y - prev.y) < 30) {
        currentRow.push(allFrames[i]);
      } else {
        rows.push(currentRow);
        currentRow = [allFrames[i]];
      }
    }
    rows.push(currentRow);

    // Flatten rows in order, left-to-right within each row
    for (const row of rows) {
      row.sort((a, b) => a.col - b.col);
      for (const f of row) {
        // Get tight bounds within the frame's column area
        const tight = getTightBounds(img, f.colX, f.y, f.colW, f.h);
        if (tight) frameRects.push(tight);
      }
    }
  }

  console.log(
    `  Detected ${frameRects.length} frames (expected ${bld.frames})`,
  );

  // If we got too many frames, pick the N largest by area
  if (frameRects.length > bld.frames) {
    console.log(`  WARNING: Too many frames, keeping ${bld.frames} largest`);
    frameRects.sort((a, b) => b.w * b.h - a.w * a.h);
    frameRects.length = bld.frames;
    // Re-sort by position (top-to-bottom, left-to-right)
    frameRects.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  // Generate Phaser JSON Hash atlas
  const atlas = {
    frames: {},
    meta: {
      image: bld.name + ".png",
      format: "RGBA8888",
      size: { w: img.w, h: img.h },
      scale: "1",
    },
  };

  // Find the max frame dimensions for sourceSize
  const maxW = Math.max(...frameRects.map((f) => f.w));
  const maxH = Math.max(...frameRects.map((f) => f.h));

  for (let i = 0; i < frameRects.length; i++) {
    const r = frameRects[i];
    atlas.frames[`${bld.name.toLowerCase()}_${i}`] = {
      frame: { x: r.x, y: r.y, w: r.w, h: r.h },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: 0, y: 0, w: r.w, h: r.h },
      sourceSize: { w: r.w, h: r.h },
    };
    console.log(`    Frame ${i}: x=${r.x} y=${r.y} w=${r.w} h=${r.h}`);
  }

  const jsonPath = path.join(outDir, bld.name + ".json");
  fs.writeFileSync(jsonPath, JSON.stringify(atlas, null, 2));
  console.log(`  Wrote ${jsonPath}`);
}

console.log("\nDone!");
