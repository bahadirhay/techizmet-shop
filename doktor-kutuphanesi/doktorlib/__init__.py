"""doktorlib: doktor/klinik listelerini temizleme ve birleştirme kütüphanesi."""
from .normalize import title_tr, upper_tr, norm_phone, norm_email, norm_city, norm_specialty
from .loaders import load_istanbul, load_antalya, load_turkiye, load_sevil
__all__ = ["title_tr", "upper_tr", "norm_phone", "norm_email", "norm_city", "norm_specialty",
           "load_istanbul", "load_antalya", "load_turkiye", "load_sevil"]
