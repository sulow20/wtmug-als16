
function toMatrix80(source) {
  const output = new Uint8Array(80 * 80);

  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 80; x++) {
      let ink = 0;

      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 4; dx++) {
          ink += source[
            (y * 4 + dy) * 320 + x * 4 + dx
          ];
        }
      }

      output[y * 80 + x] = ink >= 8 ? 1 : 0;
    }
  }

  return output;
}
