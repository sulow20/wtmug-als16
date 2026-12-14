
"use strict";

/* ==========================================
   1. GENEL DEĞİŞKENLER
========================================== */

let signatureCount = 5;
let threshold = 85;
let savedThresholdForResults = 85;

let current = 0;
let signatures = [];
let reference = null;


/* ==========================================
   2. 320x320 GÖRÜNTÜYÜ 80x80 MATRİSE ÇEVİR
========================================== */

function toMatrix80(source) {

    if (!source || source.length !== 320 * 320) {
        throw new Error("Görüntü boyutu 320x320 olmalıdır.");
    }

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

            output[y * 80 + x] =
                ink >= 8 ? 1 : 0;

        }

    }

    return output;
}


/* ==========================================
   3. AŞAMALAR ARASI GEÇİŞ
========================================== */

function showStage(number) {

    const stages = [
        "setup",
        "document",
        "signing",
        "analysis"
    ];

    if (number < 1 || number > 4) {
        console.error("Geçersiz aşama:", number);
        return;
    }

    stages.forEach((id, index) => {

        const section = document.getElementById(id);

        if (section) {

            section.classList.toggle(
                "hidden",
                index !== number - 1
            );

        } else {

            console.error("HTML aşaması bulunamadı:", id);

        }

        const step = document.getElementById(
            "step" + (index + 1)
        );

        if (step) {

            step.classList.toggle(
                "active",
                index === number - 1
            );

        }

    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ==========================================
   4. KONTROLÖR AYARLARI
========================================== */

function initializeSettings() {

    const thresholdSlider =
        document.getElementById("threshold");

    const thresholdValue =
        document.getElementById("thresholdValue");

    const signatureSelect =
        document.getElementById("signatureCount");

    const startButton =
        document.getElementById("startSetup");

    const totalSignatures =
        document.getElementById("totalSignatures");

    // HTML elemanlarının kontrolü
    if (
        !thresholdSlider ||
        !thresholdValue ||
        !signatureSelect ||
        !startButton ||
        !totalSignatures
    ) {

        console.error(
            "Ayar alanları bulunamadı. HTML ID değerlerini kontrol edin."
        );

        return;

    }

    // Başlangıç değerlerini yalnızca boşsa ata.
    if (!thresholdSlider.value) {
        thresholdSlider.value = "85";
    }

    if (!signatureSelect.value) {
        signatureSelect.value = "5";
    }

    thresholdSlider.min = "50";
    thresholdSlider.max = "100";
    thresholdSlider.step = "1";

    threshold = Number(thresholdSlider.value);

    thresholdValue.textContent = threshold + "%";

    // Eşik değiştiğinde anında güncelle.
    thresholdSlider.addEventListener("input", function () {

        const value = Number(this.value);

        if (value >= 50 && value <= 100) {

            threshold = value;

            thresholdValue.textContent =
                value + "%";

        }

    });

    // Butona tekrar tekrar event eklenmesini önle.
    if (startButton.dataset.settingsInitialized === "true") {
        return;
    }

    startButton.dataset.settingsInitialized = "true";

    // Ayarları kaydet ve devam et.
    startButton.addEventListener("click", function (event) {

        event.preventDefault();

        const selectedCount =
            Number(signatureSelect.value);

        const selectedThreshold =
            Number(thresholdSlider.value);

        // İmza sayısı kontrolü
        if (![3, 5, 10].includes(selectedCount)) {

            alert("Lütfen 3, 5 veya 10 imza seçiniz.");

            return;

        }

        // Eşik kontrolü
        if (
            !Number.isFinite(selectedThreshold) ||
            selectedThreshold < 50 ||
            selectedThreshold > 100
        ) {

            alert("Benzerlik eşiği %50 ile %100 arasında olmalıdır.");

            return;

        }

        // Ayarları kaydet.
        signatureCount = selectedCount;

        threshold = selectedThreshold;

        savedThresholdForResults = selectedThreshold;

        // İmza sayacını güncelle.
        totalSignatures.textContent =
            String(signatureCount);

        console.log("AYARLAR KAYDEDİLDİ", {
            signatureCount: signatureCount,
            threshold: threshold,
            savedThresholdForResults: savedThresholdForResults
        });

        // İkinci aşamaya geç.
        const documentStage =
            document.getElementById("document");

        if (!documentStage) {

            alert(
                "İkinci aşama bulunamadı. HTML içerisinde id='document' olmalıdır."
            );

            return;

        }

        showStage(2);

    });

}


/* ==========================================
   5. ANALİZ EŞİĞİNİ KORU
========================================== */

function saveAnalysisThreshold() {

    savedThresholdForResults = threshold;

    console.log(
        "Analizde kullanılacak eşik:",
        savedThresholdForResults + "%"
    );

    return savedThresholdForResults;

}


/* ==========================================
   6. DOĞRULAMA KARARI
========================================== */

function checkVerification(results) {

    const requiredThreshold =
        savedThresholdForResults;

    const bestScore = Math.max(
        ...results.map(result => Number(result.score))
    );

    return {

        bestScore: bestScore,

        threshold: requiredThreshold,

        verified: bestScore >= requiredThreshold

    };

}


/* ==========================================
   7. UYGULAMA BAŞLANGICI
========================================== */

function startApplication() {

    initializeSettings();

    showStage(1);

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        startApplication,
        { once: true }
    );

} else {

    startApplication();

}

/* =====================================
   KAMERA SİSTEMİ
===================================== */

let cameraStream = null;

// Kamerayı aç
async function openCamera() {
    const video = document.getElementById("camera");

    if (!video) {
        alert("HTML içerisinde camera ID bulunamadı.");
        return;
    }

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            alert("Kamera için HTTPS bağlantısı gereklidir.");
            return;
        }

        stopCamera();

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: { ideal: "environment" }
            }
        });

        video.srcObject = cameraStream;
        video.style.display = "block";

        await video.play();

    } catch (error) {
        console.error(error);
        alert("Kamera açılamadı: " + error.message);
    }
}

// Kamerayı kapat
function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    const video = document.getElementById("camera");

    if (video) {
        video.srcObject = null;
        video.style.display = "none";
    }
}

// Fotoğraf çek
function capturePhoto() {
    const video = document.getElementById("camera");

    if (!cameraStream || !video.videoWidth) {
        alert("Önce kamerayı açın.");
        return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");

    ctx.drawImage(video, 0, 0);

    const photo = new Image();

    photo.onload = function () {
        image = photo;

        zoom = 1;
        panX = 0;
        panY = 0;

        redrawImage();
    };

    photo.src = canvas.toDataURL("image/png");

    stopCamera();
}

// Butonları bağla
document.addEventListener("DOMContentLoaded", function () {

    const cameraButton = document.getElementById("cameraBtn");
    const captureButton = document.getElementById("captureBtn");

    if (cameraButton) {
        cameraButton.addEventListener("click", openCamera);
    }

    if (captureButton) {
        captureButton.addEventListener("click", capturePhoto);
    }

});

/* =====================================
   EVRAK İMZASINI ONAYLA
===================================== */

document.addEventListener("DOMContentLoaded", function () {

    const approveButton = document.getElementById("goToSign");

    if (!approveButton) {
        console.error("goToSign butonu bulunamadı!");
        return;
    }

    approveButton.addEventListener("click", function (event) {

        event.preventDefault();

        // Görüntü kontrolü
        if (typeof bwReady === "undefined" || !bwReady) {
            alert("Önce evrak imzasını siyah-beyaz hâle getiriniz.");
            return;
        }

        if (typeof cropCtx === "undefined") {
            alert("İmza görüntüsü bulunamadı.");
            return;
        }

        // Referans imzayı hazırla
        const data = cropCtx.getImageData(0, 0, 320, 320);

        if (typeof imageToBinary !== "function") {
            alert("Görüntü işleme fonksiyonu bulunamadı.");
            return;
        }

        const binary = imageToBinary(data);

        if (typeof countInk === "function" && countInk(binary) < 5) {
            alert("Evrak imzası algılanamadı. Lütfen görüntüyü kontrol edin.");
            return;
        }

        // Referans imzayı kaydet
        reference = binary;

        // İmza aşamasını hazırla
        signatures = [];
        current = 0;

        document.getElementById("currentSignature").textContent = "1";

        document.getElementById("totalSignatures").textContent =
            signatureCount;

        if (typeof clearSignature === "function") {
            clearSignature();
        }

        if (typeof updateSignatureCounter === "function") {
            updateSignatureCounter();
        }

        // Üçüncü aşamaya geç
        showStage(3);

    });

});
