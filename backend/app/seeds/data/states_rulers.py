"""Seed data for 1200-1700 states and rulers."""

from typing import TypedDict


class StateSeed(TypedDict):
    name: str
    slug: str
    short_summary: str
    full_description: str
    capital_name: str
    founding_year: int
    dissolution_year: int | None
    color_hex: str
    region_tag: str


class RulerSeed(TypedDict):
    state_slug: str
    name: str
    title: str
    reign_start_year: int
    reign_end_year: int
    biography_summary: str
    portrait_note: str


STATES_DATA: list[StateSeed] = [
    {
        "name": "Anadolu Selçuklu Devleti",
        "slug": "anadolu-selcuklu",
        "short_summary": "1077-1308 yılları arasında Anadolu'yu merkez alan Türk-İslam devleti.",
        "full_description": (
            "Konya merkezli Anadolu Selçuklu Devleti, 13. yüzyıl başında I. Alâeddin Keykubad "
            "döneminde en parlak çağını yaşamış; 1243 Kösedağ Muharebesi sonrası İlhanlı "
            "nüfuzuna girerek Anadolu Beylikleri döneminin önünü açmıştır."
        ),
        "capital_name": "Konya",
        "founding_year": 1077,
        "dissolution_year": 1308,
        "color_hex": "#244C66",
        "region_tag": "anatolia",
    },
    {
        "name": "Bizans İmparatorluğu",
        "slug": "bizans-imparatorlugu",
        "short_summary": "Doğu Roma geleneğini 1453'e kadar sürdüren Akdeniz ve Balkan imparatorluğu.",
        "full_description": (
            "1204 IV. Haçlı Seferi sonrası İznik ve Trabzon'da tutunan Bizans, 1261'de "
            "Konstantinopolis'i geri almış ancak Balkanlar ve Anadolu'daki topraklarını "
            "zamanla Osmanlı İmparatorluğu'na bırakarak 1453'te sona ermiştir."
        ),
        "capital_name": "Konstantinopolis",
        "founding_year": 395,
        "dissolution_year": 1453,
        "color_hex": "#6B3FA0",
        "region_tag": "balkans_anatolia",
    },
    {
        "name": "Osmanlı İmparatorluğu",
        "slug": "osmanli-imparatorlugu",
        "short_summary": "1299'da Söğüt'te kurulup üç kıtaya yayılan cihan devleti.",
        "full_description": (
            "Osman Gazi tarafından kurulan beylik, 1453'te İstanbul'un fethiyle imparatorluğa "
            "dönüşmüş; 1517'de Memlük topraklarını, 1526'da Macaristan'ı bünyesine katarak "
            "Akdeniz ve Orta Avrupa'da belirleyici güç haline gelmiştir."
        ),
        "capital_name": "Kostantiniyye (İstanbul)",
        "founding_year": 1299,
        "dissolution_year": 1922,
        "color_hex": "#8B2635",
        "region_tag": "anatolia_balkans_mena",
    },
    {
        "name": "Memlük Sultanlığı",
        "slug": "memluk-sultanligi",
        "short_summary": "1250-1517 yılları arasında Mısır, Suriye ve Hicaz'ı yöneten sultanlık.",
        "full_description": (
            "1260 Ayn Calut zaferiyle Moğol ilerleyişini durduran Kahire merkezli Memlük "
            "Sultanlığı, Baharat Yolu ticaretini kontrol etmiş; 1516 Mercidabık ve 1517 "
            "Ridaniye muharebeleriyle Osmanlı topraklarına katılmıştır."
        ),
        "capital_name": "Kahire",
        "founding_year": 1250,
        "dissolution_year": 1517,
        "color_hex": "#9A6B2F",
        "region_tag": "levant_egypt",
    },
    {
        "name": "İlhanlı Devleti",
        "slug": "ilhanlilar",
        "short_summary": "Hülagü Han tarafından kurulan İran ve Anadolu merkezli Moğol hanlığı.",
        "full_description": (
            "1256'da kurulan İlhanlılar, 1243 Kösedağ sonrası Anadolu üzerinde kurulan Moğol "
            "hakimiyetini kurumsallaştırmış; Tebriz ve Sultaniye merkezli olarak 1335'e kadar "
            "bölge siyasetini belirlemiştir."
        ),
        "capital_name": "Tebriz",
        "founding_year": 1256,
        "dissolution_year": 1335,
        "color_hex": "#5C6B73",
        "region_tag": "iran_anatolia",
    },
    {
        "name": "Safevi Devleti",
        "slug": "safevi-devleti",
        "short_summary": "1501'de Şah İsmail tarafından kurulan İran merkezli hanedanlık.",
        "full_description": (
            "Tebriz ve sonrasında Kazvin ile İsfahan'ı başkent yapan Safevi Devleti, 16. ve "
            "17. yüzyıllarda Osmanlı İmparatorluğu ile Doğu Anadolu ve Mezopotamya "
            "hakimiyeti için yoğun siyasi ve askeri rekabete girmiştir."
        ),
        "capital_name": "İsfahan",
        "founding_year": 1501,
        "dissolution_year": 1736,
        "color_hex": "#2E6F6D",
        "region_tag": "iran_caucasus",
    },
    {
        "name": "Venedik Cumhuriyeti",
        "slug": "venedik-cumhuriyeti",
        "short_summary": "Doğu Akdeniz ve Adriyatik ticaretinde söz sahibi deniz cumhuriyeti.",
        "full_description": (
            "Girit, Kıbrıs ve Dalmaçya kıyılarındaki üsleriyle Levant ticaretini yönlendiren "
            "Venedik, 15-17. yüzyıllar boyunca Osmanlı donanmasıyla hem ticari anlaşmalar "
            "hem de deniz savaşları yürütmüştür."
        ),
        "capital_name": "Venedik",
        "founding_year": 697,
        "dissolution_year": 1797,
        "color_hex": "#B85D3B",
        "region_tag": "mediterranean",
    },
    {
        "name": "Macaristan Krallığı",
        "slug": "macaristan-kralligi",
        "short_summary": "Orta Avrupa ve Tuna havzasının kilit krallığı (1000-1526 arası bağımsız).",
        "full_description": (
            "Balkanlar'daki Osmanlı ilerleyişine karşı uzun süre tampon güç oluşturan "
            "Macaristan Krallığı, 1526 Mohaç Meydan Muharebesi'ndeki yenilginin ardından "
            "Osmanlı ve Habsburg nüfuz alanları arasında bölünmüştür."
        ),
        "capital_name": "Budin",
        "founding_year": 1000,
        "dissolution_year": 1541,
        "color_hex": "#3D6B4F",
        "region_tag": "central_europe",
    },
    {
        "name": "Habsburg Monarşisi (Kutsal Roma)",
        "slug": "habsburg-monarsisi",
        "short_summary": "Viyana merkezli Orta Avrupa ve Kutsal Roma-Germen imparatorluk gücü.",
        "full_description": (
            "1526 sonrası Macar tahtında hak iddia eden Habsburglar, 1529 ve 1683 Viyana "
            "kuşatmalarında Osmanlı ile doğrudan karşılaşmış; 1699 Karlofça Antlaşması ile "
            "Orta Avrupa'daki sınırlarını güneye doğru genişletmiştir."
        ),
        "capital_name": "Viyana",
        "founding_year": 1273,
        "dissolution_year": 1806,
        "color_hex": "#7A6A47",
        "region_tag": "central_europe",
    },
]

RULERS_DATA: list[RulerSeed] = [
    {
        "state_slug": "anadolu-selcuklu",
        "name": "I. Alâeddin Keykubad",
        "title": "Anadolu Selçuklu Sultanı",
        "reign_start_year": 1220,
        "reign_end_year": 1237,
        "biography_summary": "Alanya ve Suğdak'ı fethetti; ticaret yolları ve kervansaray ağını zirveye taşıdı.",
        "portrait_note": "Selçuklu taş kabartma ve sikke tasvirleri",
    },
    {
        "state_slug": "anadolu-selcuklu",
        "name": "II. Gıyâseddin Keyhüsrev",
        "title": "Anadolu Selçuklu Sultanı",
        "reign_start_year": 1237,
        "reign_end_year": 1246,
        "biography_summary": "Döneminde Babaîler İsyanı çıktı ve 1243 Kösedağ Muharebesi kaybedildi.",
        "portrait_note": "Konya sikkeleri",
    },
    {
        "state_slug": "bizans-imparatorlugu",
        "name": "VIII. Mihail Palaiologos",
        "title": "Bizans İmparatoru",
        "reign_start_year": 1259,
        "reign_end_year": 1282,
        "biography_summary": "1261'de Konstantinopolis'i Latinlerden geri alarak Palaiologos hanedanını kurdu.",
        "portrait_note": "Altın hyperpyron sikke portresi",
    },
    {
        "state_slug": "bizans-imparatorlugu",
        "name": "XI. Konstantinos Palaiologos",
        "title": "Son Bizans İmparatoru",
        "reign_start_year": 1449,
        "reign_end_year": 1453,
        "biography_summary": "1453 İstanbul kuşatmasında şehri savunurken hayatını kaybetti.",
        "portrait_note": "Geç Bizans minyatür geleneği",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "Osman Gazi",
        "title": "Osmanlı Beyliği Kurucusu",
        "reign_start_year": 1299,
        "reign_end_year": 1326,
        "biography_summary": "Söğüt ve Domaniç çevresinde beyliği kurarak Bithynia bölgesinde genişledi.",
        "portrait_note": "Erken Osmanlı vakayinameleri",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "Yıldırım Bayezid",
        "title": "Osmanlı Sultanı",
        "reign_start_year": 1389,
        "reign_end_year": 1402,
        "biography_summary": "Niğbolu zaferini kazandı; 1402 Ankara Savaşı'nda Timur'a yenildi.",
        "portrait_note": "Topkapı Sarayı Padişah Portreleri",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "II. Mehmed (Fatih)",
        "title": "Osmanlı Padişahı",
        "reign_start_year": 1451,
        "reign_end_year": 1481,
        "biography_summary": "1453'te İstanbul'u fethederek imparatorluğu kurumsallaştırdı.",
        "portrait_note": "Gentile Bellini (1480) tablosu",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "I. Selim (Yavuz)",
        "title": "Osmanlı Padişahı",
        "reign_start_year": 1512,
        "reign_end_year": 1520,
        "biography_summary": "Çaldıran, Mercidabık ve Ridaniye zaferleriyle Doğu Akdeniz ve Hicaz'ı kattı.",
        "portrait_note": "Nakkaş Osman minyatürü",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "I. Süleyman (Kanuni)",
        "title": "Osmanlı Padişahı",
        "reign_start_year": 1520,
        "reign_end_year": 1566,
        "biography_summary": "Mohaç, Belgrad ve Bağdat seferleriyle sınırları ve kanunnameleri zirveye taşıdı.",
        "portrait_note": "Titian atölyesi portresi",
    },
    {
        "state_slug": "osmanli-imparatorlugu",
        "name": "IV. Mehmed",
        "title": "Osmanlı Padişahı",
        "reign_start_year": 1648,
        "reign_end_year": 1687,
        "biography_summary": "Köprülüler dönemi ve 1683 II. Viyana Kuşatması saltanatı sırasında gerçekleşti.",
        "portrait_note": "17. yüzyıl saray albümü",
    },
    {
        "state_slug": "memluk-sultanligi",
        "name": "Baybars",
        "title": "Memlük Sultanı",
        "reign_start_year": 1260,
        "reign_end_year": 1277,
        "biography_summary": "Ayn Calut zaferi sonrası sultan oldu ve Haçlı kalelerine karşı seferler düzenledi.",
        "portrait_note": "Kahire taş kitabeleri",
    },
    {
        "state_slug": "memluk-sultanligi",
        "name": "Kansu Gavri",
        "title": "Memlük Sultanı",
        "reign_start_year": 1501,
        "reign_end_year": 1516,
        "biography_summary": "1516 Mercidabık Muharebesi'nde Osmanlı ordusuna karşı savaşırken hayatını kaybetti.",
        "portrait_note": "Kahire Gavri Külliyesi kayıtları",
    },
    {
        "state_slug": "ilhanlilar",
        "name": "Gazan Han",
        "title": "İlhanlı Hükümdarı",
        "reign_start_year": 1295,
        "reign_end_year": 1304,
        "biography_summary": "İslamiyet'i resmi din olarak benimsedi ve mali-idari reformlar yaptı.",
        "portrait_note": "Câmiü't-Tevârîh minyatürleri",
    },
    {
        "state_slug": "safevi-devleti",
        "name": "Şah I. İsmail",
        "title": "Safevi Şahı",
        "reign_start_year": 1501,
        "reign_end_year": 1524,
        "biography_summary": "Safevi Devleti'ni kurdu; 1514 Çaldıran Muharebesi'nde Osmanlı ile karşılaştı.",
        "portrait_note": "Tebriz saray albümü",
    },
    {
        "state_slug": "safevi-devleti",
        "name": "Şah I. Abbas",
        "title": "Safevi Şahı",
        "reign_start_year": 1588,
        "reign_end_year": 1629,
        "biography_summary": "İsfahan'ı başkent yaptı, orduyu modernize etti ve Safevi gücünü yeniden tesis etti.",
        "portrait_note": "İsfahan Çihil Sütun freskleri",
    },
    {
        "state_slug": "venedik-cumhuriyeti",
        "name": "Francesco Morosini",
        "title": "Venedik Doçesi ve Amiral",
        "reign_start_year": 1688,
        "reign_end_year": 1694,
        "biography_summary": "Kutsal İttifak döneminde Mora seferlerini yönetti.",
        "portrait_note": "Venedik Dükalık Sarayı portresi",
    },
    {
        "state_slug": "macaristan-kralligi",
        "name": "II. Lajos",
        "title": "Macaristan ve Bohemya Kralı",
        "reign_start_year": 1516,
        "reign_end_year": 1526,
        "biography_summary": "1526 Mohaç Meydan Muharebesi'nde yenilgi sonrası geri çekilirken hayatını kaybetti.",
        "portrait_note": "Budin kraliyet envanteri",
    },
    {
        "state_slug": "habsburg-monarsisi",
        "name": "I. Leopold",
        "title": "Kutsal Roma İmparatoru",
        "reign_start_year": 1658,
        "reign_end_year": 1705,
        "biography_summary": "1683 Viyana savunması ve 1699 Karlofça Antlaşması döneminin imparatorudur.",
        "portrait_note": "Viyana Kunsthistorisches portresi",
    },
]
