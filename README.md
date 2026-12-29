# SONIC AURA — Müziğe Duyarlı 3D Görsel Sanat Motoru

Three.js (ES Modules CDN) ve Web Audio API ile tamamen tarayıcıda çalışan, gerçek zamanlı müziğe duyarlı 3D görselleştirici.

**Canlı Demo:** https://kondehes.github.io/audio-visualizer/

## Özellikler

- **Ses Kaynakları**
  - MP3 / WAV / OGG / M4A / FLAC dosya yükleme (sürükle-bırak ve dosya seçici)
  - Canlı Mikrofon girişi (feedback korumalı)
  - Web Audio API ile sentezlenmiş **Demo Ritim** (124 BPM elektronik döngü)
- **3D Sahne & Gerçek Zamanlı Frekans Tepkisi**
  - Merkezde özel GLSL 3D Simplex Noise shader'lı organik geometri + tel kafes + parlayan iç çekirdek
  - 3.600 parçacıklı spiral galaksi ve yıldız alanı
  - **Bas (Low)**: Merkez geometrinin nabzı, sivrilmesi ve mikro kamera titremesi
  - **Orta (Mid)**: Galaksi parçacıklarının dönüş hızı ve dalgalanması
  - **Tiz (High)**: Işık yoğunluğu, bloom ve renk parlamaları
  - Fare ve dokunmatik ekran desteği (`OrbitControls`)
- **Canlı Tema Değiştirici**
  - **Cyberpunk Neon** (Fuşya, Camgöbeği, karanlık siber grid)
  - **Sıvı Altın** (Altın, kehribar, obsidyen siyahı)
  - **Derin Galaksi** (Mor, elektrik mavisi, yoğun yıldız tozu)
- **HUD & Kayıt**
  - Alt glassmorphism kontrol paneli (Oynat/Duraklat, Hassasiyet, Tema, Tam Ekran, Arayüzü Gizle/Göster)
  - `MediaRecorder` API ile canvas görüntüsü ve sesi **WebM** video olarak kaydetme ve indirme

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| `Boşluk` | Oynat / Duraklat |
| `1` / `2` / `3` | Tema değiştir |
| `F` | Tam ekran |
| `H` | Arayüzü gizle / göster |

## Yerel Çalıştırma

ES Module (`type="module"`) kullanıldığı için yerel bir HTTP sunucusuyla açın:

```bash
python3 -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresine gidin.
