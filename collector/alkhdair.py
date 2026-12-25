"""Read the broker's direct offers only. The JSON-LD address is its office."""
import re

from extract import LICENCE, extract, first_type, num, text_lines
from places import CITIES, find_city, find_district, km


def parse(page, url, src):
    lines = text_lines(page)
    if any(re.search(r"تم (?:البيع|التأجير)|محجوز|مباع|مؤجر", line) for line in lines[:16]):
        return None

    def field(label):
        return next((line[len(label):].strip() for line in lines if line.startswith(label + " ")), "")

    town = field("المدينة")
    if "منطقة" in town or "رياض الخبراء" in town:
        return None  # the region alone doesn't locate a property
    city = find_city(town)
    kind = field("نوع العقار")
    typ = ("floor" if kind.startswith(("وحدة علوية", "وحدة أرضية")) else
           "duplex" if "دبلوكس" in kind else "office" if "مكتبية" in kind else first_type(kind))
    rent = "إيجار" in field("نوع العرض")
    if not city or not typ or not (rent or "للبيع" in field("نوع العرض")):
        return None
    body = page[page.find("<h1"):]
    if not body.startswith("<h1"):
        return None
    # Restrict address, gallery and classification to the current offer.
    record = extract(body, url, {**src, "id": "direct", "type": typ, "types": [typ],
                                 "city": city, "purpose": "rent" if rent else "sale", "noog": True})
    if not record:
        return None
    if record["lat"] and km(record["lat"], record["lng"], *CITIES[city][2:4]) > 70:
        return None
    record["district"] = find_district(city, text_lines(body)[0])
    record["area"] = num(field("المساحة"))
    price = num(field("السعر"))
    rate = num(field("سعر المتر"))
    if not price and rate and record["area"]:
        price = round(rate * record["area"])
    if rent and not any("سنوي" in line for line in lines[:25]):
        price = None  # no published rental period
    record["price"] = int(price) if price else None
    licence = LICENCE.search(field("رخصة الإعلان"))
    record["licence"] = licence.group() if licence else None
    seen = set()
    gallery = []
    for photo in record["photos"]:
        key = re.sub(r"\.w\d+\.webp$", "", photo)
        if key not in seen and ("/media/listings/" in photo or "/files/uploads/" in photo):
            gallery.append(photo)
            seen.add(key)
    record["photos"] = gallery
    return record if record["price"] or (record["area"] and gallery) else None
