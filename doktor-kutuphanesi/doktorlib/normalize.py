"""Metin, telefon, e-posta, şehir ve branş normalizasyonu (Türkçe karakter duyarlı)."""
import re

_UP = str.maketrans({"i": "İ", "ı": "I"})
_LOW = str.maketrans({"İ": "i", "I": "ı"})
_SMALL = {"ve", "de", "da"}
_TITLES = {"dr": "Dr.", "dr.": "Dr.", "uzm": "Uzm.", "uzm.": "Uzm.", "op": "Op.", "op.": "Op.",
           "prof": "Prof.", "prof.": "Prof.", "doç": "Doç.", "doç.": "Doç.", "yrd": "Yrd.", "yrd.": "Yrd.",
           "dt": "Dt.", "dt.": "Dt."}

def upper_tr(s):
    return (s or "").translate(_UP).upper()

def title_tr(s):
    """'AHMET ÖZKAN' -> 'Ahmet Özkan'; 'DR.ÜNAL KLİNİĞİ' -> 'Dr. Ünal Kliniği'."""
    if not s:
        return ""
    s = re.sub(r"\s+", " ", str(s)).strip()
    s = re.sub(r"\b(Dr|Uzm|Op|Prof|Doç|Yrd|Dt)\.(?=\S)", r"\1. ", s, flags=re.I)
    out = []
    for w in s.split(" "):
        key = w.translate(_LOW).lower()
        if key in _TITLES:
            out.append(_TITLES[key])
        elif key in _SMALL:
            out.append(key)
        else:
            out.append(w[:1].translate(_UP).upper() + w[1:].translate(_LOW).lower())
    return " ".join(out)

def norm_phone(v):
    """Her biçimi '+90 5XX XXX XX XX' yapar. Çözülemezse (None, ham metin) döner."""
    if v is None:
        return None
    raw = str(v).strip()
    if not raw or raw in ("0", "nan"):
        return None
    if re.fullmatch(r"\d+\.0", raw):
        raw = raw[:-2]
    d = re.sub(r"\D", "", raw)
    if d.startswith("90") and len(d) == 12:
        d = d[2:]
    elif d.startswith("0") and len(d) == 11:
        d = d[1:]
    if len(d) == 10 and d[0] in "2345":
        if d[0] == "5":
            return f"+90 {d[:3]} {d[3:6]} {d[6:8]} {d[8:]}"
        return f"+90 {d[:3]} {d[3:6]} {d[6:8]} {d[8:]}"
    return None

def norm_email(v):
    if not v:
        return None
    e = str(v).strip().lower()
    return e if re.fullmatch(r"[^@\s]+@[^@\s]+\.[a-z]{2,}", e) else None

_CITY_FIX = {"ISTANBUL": "İstanbul", "İSTANBUL": "İstanbul", "TEKİRDAĞ": "Tekirdağ", "KOCAELİ": "Kocaeli",
             "ZONGULDAK": "Zonguldak"}
def norm_city(v):
    if not v:
        return ""
    s = str(v).strip()
    s = re.sub(r"^\d+\s+", "", s)  # '34 İstanbul' -> 'İstanbul'
    return _CITY_FIX.get(upper_tr(s), title_tr(s))

_SPEC = {"DERMATOLOG": "Dermatoloji", "DERMATOLOJİ": "Dermatoloji", "MEDİKAL ESTETİK": "Medikal Estetik",
         "PLASTİK CERRAH": "Plastik Cerrahi", "KBB": "KBB", "DOKTOR": "Pratisyen Hekim",
         "AİLE HEKİMİ": "Aile Hekimi", "GENEL CERRAH": "Genel Cerrahi", "KADIN DOĞUM": "Kadın Doğum",
         "ACİL": "Acil Tıp"}
def norm_specialty(v):
    if not v:
        return ""
    s = upper_tr(str(v).strip())
    return _SPEC.get(s, title_tr(s))

def clean_dr_name(v):
    """'Opr. Dr. Ahmet İzzet BALTA' -> ('Op. Dr.', 'Ahmet İzzet Balta')."""
    s = title_tr(v)
    m = re.match(r"^((?:(?:Op|Uzm|Prof|Doç|Yrd|Dt|Dr|Opr)\.\s*)+)(.*)$", s)
    if m:
        return m.group(1).replace("Opr.", "Op.").strip(), m.group(2).strip()
    return "", s
