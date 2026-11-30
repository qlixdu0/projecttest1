# WebXR 1:70 Duyusal Meydan – Koku & EEG Beyin Dalgası Deneyimi

Meta Quest 3 (native WebXR Hand Tracking API) ve masaüstü tarayıcılarda (MediaPipe Hand Landmarker) çalışan, **5 damla Gül yağı (%50), 3 damla Mandalina/Turunç yağı (%30) ve 2 damla Lavanta yağı (%20)** karışımının 2 dakika 16 saniyelik (`136s`) EEG kaydını **1:70 mimari ölçekli** açık bir duyusal meydanda görselleştiren statik WebXR uygulaması.

## Mekânsal Kurgu ve Veri Eşlemesi
1. **Merkezi Etkileşim Sunağı:** Canlı 3B beyin dalgası yüzeyi (`Attention`, `Meditation`, `Calm`, `Arousal`), havada süzülen 10 adet uçucu yağ damlacığı ve el ile kaydırılabilir 3B zaman çizelgesi sürgüsü.
2. **Baseline Monoliti (Sol):** Koku öncesi normal beyin dalgalarını (`0.00s - 7.30s`) temsil eden dingin kristal prizmalar.
3. **Botanik Kubbe (Sağ):** İçine yürünüp altında durulabilen pavyon — 5 Gül kemeri (`Meditation`/`Calm`), 3 Turunç ışık sütunu (`Attention`/`Arousal`) ve 2 Lavanta zemin dalga halkası.
4. **Artçı Etki Yankısı (Arka Orta):** Koku uzaklaştırıldıktan sonra (`REMOVED` evreleri) yükselen `Meditation` (`23.6 -> 35.8`) ve `Calm` (`43.0 -> 45.7`) kalıcı gevşeme etkisini temsil eden parçacık bulutu.

## El Hareketi Etkileşimleri
- **Başparmak + İşaret Pinch:** Bakılan yönde ileri yürüme / Sunaktaki yağ damlacıklarına dokunma
- **Başparmak + Serçe Pinch:** Sağa dönüş
- **Başparmak + Yüzük Pinch:** Sola dönüş
- **Eli Yüze Yaklaştırma (Inhale):** Elinizi burnunuza/kameraya yaklaştırdığınızda koku çekme (`EXPOSURE`) anında tetiklenir.

## Test ve Yayınlama
```bash
node --test tests/gestures.test.mjs
```
GitHub Pages üzerinden yayınlamak için klasör içeriğini deponuza yükleyip **Settings → Pages** altından `main` dalını seçmeniz yeterlidir.
