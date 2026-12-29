# SONIC AURA — Müziğe Duyarlı 3D Görsel Sanat Motoru

Three.js (ES Modules CDN) ve Web Audio API ile tamamen tarayıcıda çalışan, 4 farklı 3D sahne modlu, Reels/Shorts (9:16) uyumlu ve 60 FPS optimize edilmiş müziğe duyarlı görselleştirici.

**Canlı Demo:** https://kondehes.github.io/audio-visualizer/

## 4 Seçilebilir 3D Sahne Modu

- **Kara Delik** (`Q`) — Koyu olay ufku çekirdeği, hızla dönen parlayan akresyon diski ve kütleçekimsel bükülen ışık halkaları.
- **Hiper Tünel** (`W`) — Kameranın içinden uçtuğu, ritimle daralıp genişleyen ve bükülen sonsuz neon geometrik tünel.
- **DNA Sarmalı** (`E`) — Dikey (9:16) ekranı boydan boya dolduran, dönen ve parlayan çift parçacık sarmalı ile enerji bağları.
- **Kırık Kristal** (`R`) — Bas vurduğunda 48 parçaya ayrılıp genişleyen (`InstancedMesh`), sakinleşince merkezde tekrar birleşen çok parçalı 3D kristal.

## Çok Katmanlı Müzik Tepkisi

- **Bas (Low)**: Ana objenin patlaması/genişlemesi, alttaki 3D siber gridin dalgalanması ve sert vuruşlarda kamerada hafif **zoom-punch** tepkisi.
- **Vokal / Melodi (Mid)**: Tema renklerinde yumuşak ton (hue) kayması, enerji halkaları/akresyon diski/DNA bükülmesi ve sinematik yörünge hareketi.
- **Tiz / Hi-Hat (High)**: Rastgele çakan elektrik kıvılcımları, hızlanıp ışık çizgisine dönüşen warp parçacıkları ve kontrollü `UnrealBloomPass` parlamaları.
- **Drop (Ani Enerji Zirvesi)**: Genişleyen şok dalgası halkası, ekstra parçacık patlaması ve üst HUD'da anlık `DROP` göstergesi.

## Canlı Temalar & Ses Kaynakları

- **Temalar**: Cyberpunk Neon (`1`), Sıvı Altın (`2`), Derin Galaksi (`3`).
- **Ses**: MP3/WAV sürükle-bırak & dosya seçme, geri besleme korumalı Canlı Mikrofon ve 128 BPM Drop'lu sentezlenmiş **Demo Ritim**.
- **Kayıt**: `MediaRecorder` API ile canvas görüntüsü ve sesi **WebM** video olarak indirilebilir kaydetme.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| `Q` / `W` / `E` / `R` | Kara Delik / Hiper Tünel / DNA Sarmalı / Kırık Kristal |
| `1` / `2` / `3` | Cyberpunk / Sıvı Altın / Derin Galaksi |
| `Boşluk` | Oynat / Duraklat |
| `F` | Tam ekran |
| `H` | Arayüzü gizle / göster |

## Yerel Çalıştırma

```bash
python3 -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini açın.
