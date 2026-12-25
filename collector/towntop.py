"""Town Top public index. Only facts in the licensed sale record, never recommendations."""
import re
from datetime import datetime, timezone, timedelta
from places import find_city, km, CITIES

def parse(page, url):
    from extract import text_lines
    header, sep, body = " ".join(text_lines(page)).partition("نظرة عامة")
    if not sep or "تم البيع" in header or "تم التأجير" in header:
        return None
    record = body.split("مصدر الإعلان")[0][:2400]
    def field(pattern):
        m = re.search(pattern, record)
        return m[1] if m else None
    if "نوع الإعلان بيع" not in record:
        return None
    kind = {"ارض":"land", "أرض":"land", "فيلا":"villa", "مزرعة":"farm"}.get(field(r"نوع الملكية (\S+) "))
    city = find_city(field(r"مدينة (.*?) كود المدينة") or "")
    licence = field(r"رقم الترخيص (7\d{9}) ")
    area = field(r"المساحة (\d+(?:\.\d+)?) سعر العقار ")
    total = field(r"اجمالي سعر البيع (\d+) ")
    price = total or (kind != "land" and field(r"سعر العقار (\d+) اجمالي"))
    lat, lng = [field(k + r" (\d+\.\d+) ") for k in ("خط العرض","خط الطول")]
    expiry = field(r"تاريخ انتهاء ترخيص الاعلان (\d\d/\d\d/\d{4})")
    if not all((kind, city, licence, area, price, lat, lng, expiry)):
        return None
    shown = re.findall(r"(\d[\d,]+) ريال",header)
    if not shown or len(shown) > 1 or int(shown[0].replace(",", "")) != int(price):
        return None
    try:
        until = datetime.strptime(expiry, "%d/%m/%Y").date()
    except ValueError:
        return None
    if until < datetime.now(timezone(timedelta(hours=3))).date():
        return None
    lat, lng = float(lat), float(lng)
    if km(lat,lng,*CITIES[city][2:4]) > 70:
        return None
    district = field(r" الحي (.{2,45}?) كود الحي")
    if district in ("غير محدد", "لا يوجد"):
        district = None
    return dict(url=url,kind="unit",purpose="sale",type=kind,price=int(price),period=None,
                area=float(area),beds=None,baths=None,city=city,district=[district,"",None,None] if district else None,
                lat=round(lat,5),lng=round(lng,5),licence=licence,posted=None,expires=until.isoformat(),
                photos=[],has=[],name=None)
