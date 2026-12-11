"""Dört kaynak dosyayı ortak, temiz bir şemaya çevirir. Her kayıt bir dict."""
import csv, os
import openpyxl
from .normalize import (title_tr, norm_phone, norm_email, norm_city, norm_specialty, clean_dr_name)

def _rows(path, sheet=None, skip=1):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb[sheet] if sheet else wb.active
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i < skip:
            continue
        if not any(c not in (None, "") for c in r):
            continue
        yield r

def load_istanbul(path):
    out = []
    for r in _rows(path):
        r = list(r) + [None] * 7
        ph = norm_phone(r[6])
        out.append(dict(hekim=title_tr(r[0]), klinik=title_tr(r[1]), brans=norm_specialty(r[2]),
                        il=norm_city(r[3]), ilce=title_tr(r[4]), eposta=norm_email(r[5]) or "",
                        telefon=ph or "", telefon_ham=("" if ph or r[6] in (None, "") else str(r[6]))))
    return out

def load_antalya(path):
    out = []
    for r in _rows(path, sheet="ANTALYA"):
        r = list(r) + [None] * 12
        ph = norm_phone(r[4])
        out.append(dict(ad=title_tr(r[0]), tur=norm_specialty(r[1]), il=norm_city(r[2]), ilce=title_tr(r[3]),
                        telefon=ph or "", son_siparis_tarihi=str(r[8] or "")[:10], son_siparis_tutari=r[9] or 0,
                        son_aktivite=str(r[7] or "")[:16], son_ziyaret_sonucu=r[10] or "", son_arama_sonucu=r[11] or ""))
    return out

def load_turkiye(path):
    out = []
    for r in _rows(path, skip=2):
        r = list(r) + [None] * 16
        unvan, ad = clean_dr_name(r[8])
        out.append(dict(bolge=title_tr(r[1]), sehir=norm_city(r[2]), klinik=title_tr(r[3]), klinik_turu=title_tr(r[4]),
                        adres=(r[5] or "").strip(), klinik_tel=norm_phone(r[6]) or "", klinik_tel2=norm_phone(r[7]) or "",
                        hekim=ad, unvan=unvan or (r[10] or ""), uzmanlik=title_tr(r[9]),
                        hekim_tel=norm_phone(r[11]) or "", eposta=norm_email(r[12]) or "",
                        satinalma=title_tr(r[13]), satinalma_tel=norm_phone(r[14]) or "", satinalma_eposta=norm_email(r[15]) or ""))
    return out

def load_sevil(path, arastirma_csv=None):
    """Saç ekim kliniği listesi + araştırma sonuçları (data/sevil_arastirma.csv)."""
    base = []
    for r in _rows(path, skip=2):
        if r[0] and r[1]:
            base.append(dict(ham_ad=str(r[0]).strip(), ilce=title_tr(r[1]), _ilce_ham=str(r[1]).strip()))
    res = {}
    if arastirma_csv and os.path.exists(arastirma_csv):
        with open(arastirma_csv, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                res[(row["ham_ad"], row["ilce"])] = row
    for b in base:
        row = res.get((b["ham_ad"], b["_ilce_ham"])) or {}
        b.update({k: row.get(k, "") for k in ("klinik_adi", "telefon", "adres", "web_instagram", "guven", "not", "kaynak")})
        b["guven"] = b["guven"] or "Bulunamadı"
    return base
