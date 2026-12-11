"""Kullanım: python3 -I build.py <girdi_klasoru>   (xlsx'leri cikti/ klasörüne yazar)"""
import sys, os, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doktorlib import load_istanbul, load_antalya, load_turkiye, load_sevil
from doktorlib.export import write_sheet

HERE = os.path.dirname(os.path.abspath(__file__))
IN = sys.argv[1]
OUT = os.path.join(HERE, "cikti"); os.makedirs(OUT, exist_ok=True)
f = lambda pat: glob.glob(os.path.join(IN, pat))[0]

ist = load_istanbul(f("*STANBUL_DR*"))
write_sheet(os.path.join(OUT, "istanbul-doktorlar-temiz.xlsx"), "İstanbul Doktorlar",
    [("Hekim","hekim",28),("Klinik","klinik",30),("Branş","brans",18),("İl","il",12),("İlçe","ilce",16),
     ("E-posta","eposta",32),("Telefon","telefon",18),("Telefon (çözülemeyen ham)","telefon_ham",20)],
    sorted(ist, key=lambda r: (r["ilce"], r["hekim"])), filter_col=True)

ant = load_antalya(f("*ANTALYA*"))
write_sheet(os.path.join(OUT, "antalya-musteriler-temiz.xlsx"), "Müşteriler",
    [("Ad","ad",28),("Tür","tur",18),("İl","il",14),("İlçe","ilce",16),("Telefon","telefon",18),
     ("Son sipariş tarihi","son_siparis_tarihi",14),("Son sipariş tutarı","son_siparis_tutari",14),
     ("Son aktivite","son_aktivite",18),("Son ziyaret sonucu","son_ziyaret_sonucu",18),("Son arama sonucu","son_arama_sonucu",18)],
    sorted(ant, key=lambda r: (r["il"], r["ilce"], r["ad"])), filter_col=True)

tr = load_turkiye(f("*TU_RKI*"))
write_sheet(os.path.join(OUT, "turkiye-klinikler-temiz.xlsx"), "Türkiye Klinikler",
    [("Bölge","bolge",10),("Şehir","sehir",14),("Klinik","klinik",30),("Klinik türü","klinik_turu",14),("Adres","adres",50),
     ("Klinik tel","klinik_tel",18),("Klinik tel 2","klinik_tel2",18),("Unvan","unvan",10),("Hekim","hekim",28),
     ("Uzmanlık","uzmanlik",22),("Hekim tel","hekim_tel",18),("E-posta","eposta",30),
     ("Satınalma","satinalma",20),("Satınalma tel","satinalma_tel",18),("Satınalma e-posta","satinalma_eposta",28)],
    tr, filter_col=True)

sev = load_sevil(f("*SEV_L*"), os.path.join(HERE, "data", "sevil_arastirma.csv"))
write_sheet(os.path.join(OUT, "sevil-sac-ekim-iletisim.xlsx"), "Saç ekim klinikleri",
    [("Listedeki ad","ham_ad",20),("İlçe","ilce",14),("Bulunan klinik adı","klinik_adi",30),("Telefon","telefon",20),
     ("Adres","adres",46),("Web / Instagram","web_instagram",24),("Güven","guven",14),("Not","not",50),("Kaynak","kaynak",50)],
    sev, filter_col=True, link_col="kaynak")
print(len(ist), len(ant), len(tr), len(sev))
