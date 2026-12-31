# Gancet — Editor Video Tanpa Watermark 🎬

Gancet adalah editor video web gratis untuk kreator Indonesia. Edit langsung di browser,
ekspor **tanpa watermark**, tanpa unggah file ke server — semua proses di perangkatmu.

> Gancet adalah aplikasi orisinal. Fitur dan alurnya terinspirasi kebutuhan umum editor
> video mobile (potong, gabung, teks, filter, musik), tetapi kode, nama, dan tampilannya
> dibuat sendiri — bukan salinan kode/merek aplikasi lain.

![Gambaran Gancet](render/gambaran-gancet-ui-baru.png)

## Fitur

- 📥 Impor video, foto, dan musik (klik atau seret & lepas)
- 🎞️ Timeline: tambah, hapus, gandakan, geser urutan, **belah klip di playhead**
- ✂️ Potong awal/akhir klip (trim) dengan slider
- ⏩ Kecepatan 0.5×–2×
- ◐ Filter: Cerah, Hangat sore, Sejuk, Hitam putih, Vintage, Dramatis
- T Teks & stiker dengan warna, ukuran, posisi, dan waktu tampil
- ♪ Musik latar + volume musik, volume klip, volume utama
- ▭ Rasio 9:16 (Shorts/Reels/TikTok), 16:9, 1:1, 4:5
- ⬇ **Ekspor tanpa watermark** (MP4 bila browser mendukung, selain itu WebM)
- ▶ Tombol Contoh untuk mencoba tanpa file

## Cara pakai

1. Buka `index.html` di Chrome/Edge, atau jalankan server lokal:
   ```bash
   python3 -m http.server 8000
   # buka http://localhost:8000
   ```
2. Tekan **Impor media**, pilih video/foto/musik.
3. Tekan **＋** pada media untuk masuk timeline (♪ untuk musik latar).
4. Atur klip di panel kanan, tambah teks/stiker, pilih rasio.
5. Tekan **Ekspor tanpa watermark** — video direkam realtime lalu terunduh.

Catatan ekspor: prosesnya realtime (video 30 detik = ekspor ±30 detik) karena memakai
`canvas.captureStream` + `MediaRecorder` bawaan browser. Tidak ada watermark yang
ditambahkan Gancet dalam bentuk apa pun.

## Teknologi

HTML + CSS + JavaScript murni, tanpa dependensi dan tanpa build step.
`utils.js` berisi logika waktu/timeline yang diuji unit test.

```bash
node --test tests/utils.test.js
```

## Lisensi

MIT — bebas dipakai, diubah, dan disebarkan. Lihat [LICENSE](LICENSE).
