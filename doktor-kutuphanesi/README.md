# doktor-kutuphanesi

Doktor/klinik listelerini temizleyen ve ortak şemaya çeviren bağımsız Python kütüphanesi (yalnızca `openpyxl`).

- `doktorlib/normalize.py`: Türkçe duyarlı ad düzeltme, telefon (`+90 5XX XXX XX XX`), e-posta, şehir, branş
- `doktorlib/loaders.py`: İstanbul, Antalya, Türkiye ve Sevil Saç Ekim dosyaları için yükleyiciler
- `doktorlib/export.py`: biçimli xlsx çıktısı (başlık, filtre, sabit satır, bağlantılar)
- `data/sevil_arastirma.csv`: Sevil listesi için web araştırması sonuçları (güven düzeyi ve kaynakla)

Kullanım: `python3 -I build.py <xlsx_klasoru>` → `cikti/` altına 4 temiz xlsx yazar.
Kişisel veri içerdiği için `cikti/` git'e eklenmez.
