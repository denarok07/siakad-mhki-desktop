# SIAKAD S2 MHKI — Aplikasi Desktop Windows (`.exe`)

Paket pembungkus **Windows Desktop Native (Electron + NSIS + Portable)** untuk **Portal SIAKAD Pascasarjana (S2) Magister Hukum Keluarga Islam (MHKI) — Institut Agama Islam Nurul Iman**.

## Dua File `.exe` yang Dihasilkan Otomatis oleh GitHub Actions
1. **`SIAKAD-S2-MHKI-Setup-1.0.0.exe` (Installer Resmi):** Memasang shortcut **SIAKAD S2 MHKI** berikon resmi di Desktop & Start Menu Windows 10/11 (tanpa wajib hak Administrator penuh sehingga aman untuk PC Lab/TU).
2. **`SIAKAD-S2-MHKI-Portable-1.0.0.exe` (Versi Portabel):** Langsung klik-jalan dari flashdisk atau folder jaringan kampus tanpa instalasi.

## Keunggulan Khusus Operasional Pascasarjana & Anjungan Kampus
- **Bebas Bentrok Akun Google (`persist:siakad-s2-mhki`):** Ruang sesi terisolasi dari Chrome/Edge PC kampus sehingga tidak pernah terkena error multi-akun Google Drive/Apps Script.
- **ID Aplikasi Terpisah (`ac.id.iaini.mhki.siakad.desktop`):** Bisa diinstal berdampingan dengan aplikasi Desktop **SIAKAD IAINI S1** di komputer TU/Lab yang sama.
- **Simpan & Buka PDF Instan:** Unduhan Kartu SPP, KHS, Transkrip, dan BAP Sidang langsung memunculkan dialog simpan Windows + tombol buka PDF 1 klik.
- **Mode Anjungan / Lab (`F11` & `Ctrl+Shift+Delete`):** Tersedia menu **Ganti Pengguna / Bersihkan Sesi Anjungan** di bilah atas aplikasi.

## Cara Build Otomatis
1. URL `/exec` produksi Portal SIAKAD S2 MHKI sudah dikonfigurasi di `config.json`.
2. Push ke branch `main` — workflow `Build Windows Desktop EXE SIAKAD S2 MHKI` akan merakit kedua file `.exe` di tab **Actions → Artifacts**.
3. Push tag rilis `v*` (misalnya `v1.0.0`) untuk melampirkan file Setup dan Portable ke **GitHub Releases**.
