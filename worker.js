
const SIZE = 80;
const RANGE = 12;
const TOTAL = 41 * 61 * 25 * 25;

function popcount(v) {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) +
      ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0F0F0F0F) *
    0x01010101) >>> 24;
}

function blur(data) {
  const out = new Uint8Array(data.length);
  const kernel = [1, 2, 1];

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      let weight = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;

          if (xx < 0 || xx >= SIZE ||
              yy < 0 || yy >= SIZE) continue;

          const w = kernel[dx + 1] * kernel[dy + 1];

          sum += data[yy * SIZE + xx] * w;
          weight += w;
        }
      }

      out[y * SIZE + x] = sum / weight;
    }
  }

  return out;
}

function prepare(source) {
  let minX = SIZE, minY = SIZE;
  let maxX = -1, maxY = -1;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (source[y * SIZE + x] > 0) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  const output = new Uint8Array(SIZE * SIZE);

  if (maxX < minX || maxY < minY) {
    return output;
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const scale = Math.min(72 / width, 72 / height);

  const newW = Math.max(1, Math.round(width * scale));
  const newH = Math.max(1, Math.round(height * scale));

  const offsetX = Math.floor((SIZE - newW) / 2);
  const offsetY = Math.floor((SIZE - newH) / 2);

  for (let y = 0; y < newH; y++) {
    for (let x = 0; x < newW; x++) {
      const sx = minX + Math.min(width - 1, Math.floor(x / scale));
      const sy = minY + Math.min(height - 1, Math.floor(y / scale));

      output[(offsetY + y) * SIZE + offsetX + x] =
        source[sy * SIZE + sx];
    }
  }

  return blur(output);
}

function makeBits(data) {
  const rows = new Uint32Array(SIZE * 3);
  let count = 0;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (data[y * SIZE + x] > 0) {
        rows[y * 3 + (x >> 5)] |=
          (1 << (x & 31));
        count++;
      }
    }
  }

  return { rows, count };
}

function transform(data, scale, angle) {
  const output = new Uint8Array(SIZE * SIZE);

  const rad = angle * Math.PI / 180;
  const cos = Math.cos(rad) * scale;
  const sin = Math.sin(rad) * scale;
  const center = (SIZE - 1) / 2;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!data[y * SIZE + x]) continue;

      const dx = x - center;
      const dy = y - center;

      const nx = Math.round(center + dx * cos - dy * sin);
      const ny = Math.round(center + dx * sin + dy * cos);

      if (nx >= 0 && nx < SIZE &&
          ny >= 0 && ny < SIZE) {
        output[ny * SIZE + nx] = 1;
      }
    }
  }

  return output;
}

function compareBits(reference, candidate) {
  let intersection = 0;
  let union = 0;

  const a = reference.rows;
  const b = candidate.rows;

  for (let i = 0; i < a.length; i++) {
    const both = a[i] & b[i];
    const either = a[i] | b[i];

    intersection += popcount(both);
    union += popcount(either);
  }

  return union ? (2 * intersection / union) * 100 : 0;
}

function shiftedBits(data, dx, dy) {
  const rows = new Uint32Array(SIZE * 3);

  for (let y = 0; y < SIZE; y++) {
    const ny = y + dy;

    if (ny < 0 || ny >= SIZE) continue;

    for (let x = 0; x < SIZE; x++) {
      const nx = x + dx;

      if (nx < 0 || nx >= SIZE) continue;

      if (data[y * SIZE + x]) {
        rows[ny * 3 + (nx >> 5)] |=
          (1 << (nx & 31));
      }
    }
  }

  return rows;
}

function compareShifted(reference, rows, candidateCount) {
  let intersection = 0;
  let union = 0;

  for (let i = 0; i < rows.length; i++) {
    const a = reference.rows[i];
    const b = rows[i];

    intersection += popcount(a & b);
    union += popcount(a | b);
  }

  return union
    ? (2 * intersection / union) * 100
    : 0;
}

self.onmessage = function(event) {
  const { reference, signatures } = event.data;

  const preparedReference = prepare(
    new Uint8Array(reference)
  );

  const referenceBits = makeBits(preparedReference);

  const results = [];
  let totalDone = 0;

  for (let s = 0; s < signatures.length; s++) {
    const signature = prepare(
      new Uint8Array(signatures[s])
    );

    let best = {
      score: 0,
      scale: 100,
      angle: 0,
      x: 0,
      y: 0
    };

    for (let scale = 80; scale <= 120; scale++) {
      for (let angle = -30; angle <= 30; angle++) {
        const transformed = transform(
          signature,
          scale / 100,
          angle
        );

        const candidateBits = makeBits(transformed);

        for (let dy = -RANGE; dy <= RANGE; dy++) {
          for (let dx = -RANGE; dx <= RANGE; dx++) {
            const shifted = shiftedBits(
              transformed,
              dx,
              dy
            );

            const score = compareShifted(
              referenceBits,
              { rows: shifted },
              candidateBits.count
            );

            totalDone++;

            if (score > best.score) {
              best = {
                score,
                scale,
                angle,
                x: dx,
                y: dy
              };
            }
          }
        }
      }

      self.postMessage({
        type: "progress",
        signature: s + 1,
        total: signatures.length,
        scale,
        positions: totalDone,
        progress: totalDone /
          (TOTAL * signatures.length) * 100
      });
    }

    results.push(best);
  }

  self.postMessage({
    type: "complete",
    results
  });
};
