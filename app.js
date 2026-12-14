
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
function initializeSettings() {
    const thresholdSlider = document.getElementById("threshold");
    const thresholdValue = document.getElementById("thresholdValue");
    const signatureSelect = document.getElementById("signatureCount");
    const startButton = document.getElementById("startSetup");

    // Varsayılan değerler yalnızca başlangıçta atanır.
    if (!thresholdSlider.value) {
        thresholdSlider.value = 85;
    }

    threshold = Number(thresholdSlider.value);

    thresholdValue.textContent = threshold + "%";

    // Eşik değişimini anında göster.
    thresholdSlider.addEventListener("input", function () {
        threshold = Number(this.value);
        thresholdValue.textContent = threshold + "%";
    });

    startButton.addEventListener("click", function (event) {
        event.preventDefault();

        const selectedCount = Number(signatureSelect.value);
        const selectedThreshold = Number(thresholdSlider.value);

        if (![3, 5, 10].includes(selectedCount)) {
            alert("3, 5 veya 10 imza seçmelisiniz.");
            return;
        }

        if (selectedThreshold < 50 || selectedThreshold > 100) {
            alert("Benzerlik eşiği %50 ile %100 arasında olmalıdır.");
            return;
        }

        signatureCount = selectedCount;
        threshold = selectedThreshold;

        document.getElementById("totalSignatures").textContent =
            signatureCount;

        console.log("Kaydedilen imza sayısı:", signatureCount);
        console.log("Kaydedilen benzerlik eşiği:", threshold);

        showStage(2);
    });
}
