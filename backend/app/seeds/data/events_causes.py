"""Seed data for 1200-1700 historical events, state involvements, and cause-effect chains."""

from typing import TypedDict


class EventStateLinkSeed(TypedDict):
    state_slug: str
    involvement_role: str  # belligerent | victor | signatory | affected


class EventSeed(TypedDict):
    title: str
    slug: str
    event_year: int
    event_date_label: str
    event_type: str  # battle | treaty | foundation | reform | discovery | crisis
    summary: str
    detail_md: str
    lon: float
    lat: float
    importance_level: int
    states: list[EventStateLinkSeed]


class CauseEffectSeed(TypedDict):
    cause_slug: str
    effect_slug: str
    relation_type: str  # direct | structural | trigger | consequence
    explanation: str
    strength: int


EVENTS_DATA: list[EventSeed] = [
    {
        "title": "Kösedağ Muharebesi",
        "slug": "kosedag-muharebesi-1243",
        "event_year": 1243,
        "event_date_label": "3 Temmuz 1243",
        "event_type": "battle",
        "summary": "Anadolu Selçuklu ordusunun İlhanlı/Moğol kuvvetlerine yenilmesiyle Anadolu'da Moğol nüfuzu başladı.",
        "detail_md": (
            "Sivas yakınlarındaki Kösedağ'da Baycu Noyan komutasındaki Moğol ordusu, "
            "II. Gıyâseddin Keyhüsrev'in ordusunu mağlup etti. Anadolu Selçuklu Devleti "
            "vergiye bağlandı ve uç beylikleri bağımsızlaşmaya başladı."
        ),
        "lon": 37.98,
        "lat": 40.08,
        "importance_level": 5,
        "states": [
            {"state_slug": "anadolu-selcuklu", "involvement_role": "belligerent"},
            {"state_slug": "ilhanlilar", "involvement_role": "victor"},
        ],
    },
    {
        "title": "Konstantinopolis'in Bizans Tarafından Geri Alınışı",
        "slug": "konstantinopolis-restorasyonu-1261",
        "event_year": 1261,
        "event_date_label": "25 Temmuz 1261",
        "event_type": "foundation",
        "summary": "İznik İmparatoru VIII. Mihail Palaiologos, Latin İmparatorluğu'na son vererek şehri geri aldı.",
        "detail_md": (
            "1204'te Latinlerce işgal edilen Konstantinopolis, 1261'de yeniden Bizans başkenti "
            "oldu; ancak imparatorluk Balkanlar ve Anadolu'daki eski gücüne tam olarak ulaşamadı."
        ),
        "lon": 28.97,
        "lat": 41.01,
        "importance_level": 4,
        "states": [
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "venedik-cumhuriyeti", "involvement_role": "affected"},
        ],
    },
    {
        "title": "Osmanlı Beyliği'nin Kuruluşu (Söğüt)",
        "slug": "osmanli-kurulus-sogut-1299",
        "event_year": 1299,
        "event_date_label": "1299",
        "event_type": "foundation",
        "summary": "Osman Gazi, Söğüt ve Domaniç çevresinde bağımsız Osmanlı Beyliği'nin temellerini attı.",
        "detail_md": (
            "Anadolu Selçuklu otoritesinin zayıfladığı uç bölgesinde kurulan Osmanlı Beyliği, "
            "Bithynia sınırında Bizans tekfurlarına karşı gaza ve iskan siyaseti izledi."
        ),
        "lon": 30.18,
        "lat": 40.02,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "anadolu-selcuklu", "involvement_role": "affected"},
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "affected"},
        ],
    },
    {
        "title": "Bursa'nın Fethi",
        "slug": "bursa-fethi-1326",
        "event_year": 1326,
        "event_date_label": "6 Nisan 1326",
        "event_type": "battle",
        "summary": "Orhan Gazi döneminde Bursa alınarak Osmanlı Beyliği'nin ilk büyük başkenti oldu.",
        "detail_md": (
            "Uzun süren kuşatmanın ardından fethedilen Bursa, ipek ticareti ve medrese "
            "yapılanmasıyla beylikten devletleşmeye geçişin merkezi haline geldi."
        ),
        "lon": 29.06,
        "lat": 40.18,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "Edirne'nin Fethi",
        "slug": "edirne-fethi-1361",
        "event_year": 1361,
        "event_date_label": "1361",
        "event_type": "battle",
        "summary": "I. Murad döneminde Edirne fethedilerek Balkan seferlerinin ana üssü ve başkenti yapıldı.",
        "detail_md": (
            "Trakya'nın kalbi Edirne'nin alınmasıyla Bizans'ın Balkanlar ile kara bağlantısı "
            "büyük ölçüde kesildi ve Rumeli beylerbeyliği kurumsallaştı."
        ),
        "lon": 26.55,
        "lat": 41.67,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "I. Kosova Muharebesi",
        "slug": "birinci-kosova-muharebesi-1389",
        "event_year": 1389,
        "event_date_label": "15 Haziran 1389",
        "event_type": "battle",
        "summary": "Osmanlı ordusu Balkan koalisyonunu yendi; I. Murad savaş alanında şehit oldu.",
        "detail_md": (
            "Kosova Ovası'ndaki zafer Osmanlı'nın Balkanlar'daki hakimiyetini kalıcılaştırdı "
            "ve Yıldırım Bayezid tahta çıktı."
        ),
        "lon": 21.16,
        "lat": 42.66,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
        ],
    },
    {
        "title": "Niğbolu Muharebesi",
        "slug": "nigbolu-muharebesi-1396",
        "event_year": 1396,
        "event_date_label": "25 Eylül 1396",
        "event_type": "battle",
        "summary": "Yıldırım Bayezid, Macaristan Kralı Sigismund önderliğindeki Haçlı ordusunu mağlup etti.",
        "detail_md": (
            "Tuna kıyısındaki Niğbolu zaferi, Bulgaristan üzerindeki Osmanlı denetimini "
            "pekiştirdi ve Avrupa'daki Haçlı girişimlerini uzun süre durdurdu."
        ),
        "lon": 24.89,
        "lat": 43.70,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "macaristan-kralligi", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "Ankara Savaşı",
        "slug": "ankara-savasi-1402",
        "event_year": 1402,
        "event_date_label": "28 Temmuz 1402",
        "event_type": "crisis",
        "summary": "Timur karşısında alınan yenilgi Osmanlı'da 11 yıllık Fetret Devri'ne yol açtı.",
        "detail_md": (
            "Çubuk Ovası'nda Yıldırım Bayezid'in esir düşmesiyle Anadolu beylikleri yeniden "
            "kuruldu; Bizans'ın ömrü yarım yüzyıl uzadı."
        ),
        "lon": 33.03,
        "lat": 40.23,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "belligerent"},
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "affected"},
        ],
    },
    {
        "title": "Varna Muharebesi",
        "slug": "varna-muharebesi-1444",
        "event_year": 1444,
        "event_date_label": "10 Kasım 1444",
        "event_type": "battle",
        "summary": "II. Murad komutasındaki Osmanlı ordusu Macar-Leh Haçlı ordusunu yendi.",
        "detail_md": (
            "Fetret sonrası toparlanan Osmanlı, Varna zaferiyle Balkanlar'daki üstünlüğünü "
            "kesinleştirerek İstanbul kuşatmasının önünü açtı."
        ),
        "lon": 27.91,
        "lat": 43.21,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "macaristan-kralligi", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "İstanbul'un Fethi",
        "slug": "istanbulun-fethi-1453",
        "event_year": 1453,
        "event_date_label": "29 Mayıs 1453",
        "event_type": "battle",
        "summary": "II. Mehmed (Fatih) Konstantinopolis'i fethederek Bizans'a son verdi ve imparatorluğu başkent yaptı.",
        "detail_md": (
            "53 günlük kuşatma, şahi topları ve gemilerin karadan Haliç'e indirilmesiyle "
            "sonuçlandı. Osmanlı Devleti cihan imparatorluğuna dönüştü."
        ),
        "lon": 28.97,
        "lat": 41.01,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "bizans-imparatorlugu", "involvement_role": "belligerent"},
            {"state_slug": "venedik-cumhuriyeti", "involvement_role": "affected"},
        ],
    },
    {
        "title": "Çaldıran Muharebesi",
        "slug": "caldiran-muharebesi-1514",
        "event_year": 1514,
        "event_date_label": "23 Ağustos 1514",
        "event_type": "battle",
        "summary": "Yavuz Sultan Selim, Şah İsmail'i yenerek Doğu Anadolu'da Osmanlı hakimiyetini sağladı.",
        "detail_md": (
            "Ateşli silahların belirleyici olduğu Çaldıran zaferi sonrası Tebriz geçici olarak "
            "alındı ve Doğu Anadolu güvenceye alındı."
        ),
        "lon": 43.91,
        "lat": 39.14,
        "importance_level": 4,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "safevi-devleti", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "Mercidabık Muharebesi",
        "slug": "mercidabik-muharebesi-1516",
        "event_year": 1516,
        "event_date_label": "24 Ağustos 1516",
        "event_type": "battle",
        "summary": "Osmanlı ordusu Halep kuzeyinde Memlük ordusunu yendi ve Suriye yolu açıldı.",
        "detail_md": (
            "Sultan Kansu Gavri'nin hayatını kaybettiği muharebe ile Suriye ve Filistin "
            "Osmanlı idaresine geçti."
        ),
        "lon": 37.24,
        "lat": 36.56,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "memluk-sultanligi", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "Ridaniye Muharebesi",
        "slug": "ridaniye-muharebesi-1517",
        "event_year": 1517,
        "event_date_label": "22 Ocak 1517",
        "event_type": "battle",
        "summary": "Kahire yakınlarındaki zaferle Memlük Sultanlığı sona erdi; Mısır ve Hicaz Osmanlı'ya katıldı.",
        "detail_md": (
            "Sina Çölü'nün aşılmasının ardından kazanılan Ridaniye zaferi, Baharat Yolu "
            "denetimini ve halifelik makamını Osmanlı'ya taşıdı."
        ),
        "lon": 31.29,
        "lat": 30.08,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "memluk-sultanligi", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "Mohaç Meydan Muharebesi",
        "slug": "mohac-muharebesi-1526",
        "event_year": 1526,
        "event_date_label": "29 Ağustos 1526",
        "event_type": "battle",
        "summary": "Kanuni Sultan Süleyman iki saatte Macar ordusunu yenerek Orta Avrupa dengesini değiştirdi.",
        "detail_md": (
            "Kral II. Lajos'un ölümüyle Macaristan Krallığı parçalandı ve Osmanlı ile "
            "Habsburglar arasında doğrudan sınır rekabeti başladı."
        ),
        "lon": 18.68,
        "lat": 45.99,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "macaristan-kralligi", "involvement_role": "belligerent"},
            {"state_slug": "habsburg-monarsisi", "involvement_role": "affected"},
        ],
    },
    {
        "title": "Preveze Deniz Muharebesi",
        "slug": "preveze-deniz-muharebesi-1538",
        "event_year": 1538,
        "event_date_label": "28 Eylül 1538",
        "event_type": "battle",
        "summary": "Barbaros Hayreddin Paşa, Andrea Doria komutasındaki Haçlı donanmasını yendi.",
        "detail_md": (
            "Preveze zaferiyle Akdeniz'de Osmanlı deniz üstünlüğü tesis edildi ve Venedik "
            "deniz ticareti savunmaya çekildi."
        ),
        "lon": 20.75,
        "lat": 38.95,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "victor"},
            {"state_slug": "venedik-cumhuriyeti", "involvement_role": "belligerent"},
            {"state_slug": "habsburg-monarsisi", "involvement_role": "belligerent"},
        ],
    },
    {
        "title": "İnebahtı Deniz Muharebesi",
        "slug": "inebahti-deniz-muharebesi-1571",
        "event_year": 1571,
        "event_date_label": "7 Ekim 1571",
        "event_type": "battle",
        "summary": "Kutsal İttifak donanması Osmanlı donanmasına ağır kayıp verdirdi; ancak Kıbrıs Osmanlı'da kaldı.",
        "detail_md": (
            "Kıbrıs'ın fethi sonrası kurulan Kutsal İttifak donanması İnebahtı'da galip gelse de "
            "Osmanlı kış boyunca donanmayı yeniden inşa etti."
        ),
        "lon": 21.43,
        "lat": 38.32,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "belligerent"},
            {"state_slug": "venedik-cumhuriyeti", "involvement_role": "victor"},
            {"state_slug": "habsburg-monarsisi", "involvement_role": "victor"},
        ],
    },
    {
        "title": "II. Viyana Kuşatması",
        "slug": "ikinci-viyana-kusatmasi-1683",
        "event_year": 1683,
        "event_date_label": "14 Temmuz - 12 Eylül 1683",
        "event_type": "battle",
        "summary": "Merzifonlu Kara Mustafa Paşa'nın Viyana kuşatması Kahlenberg bozgunuyla sona erdi.",
        "detail_md": (
            "Lehistan Kralı III. Jan Sobieski ve Habsburg kuvvetlerinin yardımıyla kuşatma "
            "kırıldı; 16 yıl sürecek Kutsal İttifak Savaşları başladı."
        ),
        "lon": 16.37,
        "lat": 48.20,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "belligerent"},
            {"state_slug": "habsburg-monarsisi", "involvement_role": "victor"},
        ],
    },
    {
        "title": "Karlofça Antlaşması",
        "slug": "karlofca-antlasmasi-1699",
        "event_year": 1699,
        "event_date_label": "26 Ocak 1699",
        "event_type": "treaty",
        "summary": "Osmanlı İmparatorluğu'nun Orta Avrupa'da ilk kez büyük çapta toprak kaybettiği antlaşma.",
        "detail_md": (
            "1683 sonrası Kutsal İttifak'a karşı süren savaşların ardından Macaristan ve Erdel "
            "Habsburglara, Mora ise Venedik'e bırakıldı."
        ),
        "lon": 19.93,
        "lat": 45.20,
        "importance_level": 5,
        "states": [
            {"state_slug": "osmanli-imparatorlugu", "involvement_role": "signatory"},
            {"state_slug": "habsburg-monarsisi", "involvement_role": "signatory"},
            {"state_slug": "venedik-cumhuriyeti", "involvement_role": "signatory"},
        ],
    },
]

CAUSE_EFFECTS_DATA: list[CauseEffectSeed] = [
    {
        "cause_slug": "kosedag-muharebesi-1243",
        "effect_slug": "osmanli-kurulus-sogut-1299",
        "relation_type": "structural",
        "explanation": "Kösedağ yenilgisi Selçuklu merkezi otoritesini kırarak uç beyliklerinin bağımsızlaşmasını tetikledi.",
        "strength": 5,
    },
    {
        "cause_slug": "osmanli-kurulus-sogut-1299",
        "effect_slug": "bursa-fethi-1326",
        "relation_type": "direct",
        "explanation": "Söğüt merkezli Bithynia genişlemesi stratejik Bursa'nın kuşatılıp alınmasını sağladı.",
        "strength": 4,
    },
    {
        "cause_slug": "bursa-fethi-1326",
        "effect_slug": "edirne-fethi-1361",
        "relation_type": "structural",
        "explanation": "Bursa'da kurumsallaşan beylik, Çimpe ve Gelibolu üzerinden Trakya ve Edirne'ye uzandı.",
        "strength": 4,
    },
    {
        "cause_slug": "edirne-fethi-1361",
        "effect_slug": "birinci-kosova-muharebesi-1389",
        "relation_type": "direct",
        "explanation": "Edirne'nin başkent yapılması Balkan içlerine yönelik seferleri hızlandırdı.",
        "strength": 4,
    },
    {
        "cause_slug": "birinci-kosova-muharebesi-1389",
        "effect_slug": "nigbolu-muharebesi-1396",
        "relation_type": "trigger",
        "explanation": "Osmanlı'nın Balkanlar'daki ilerleyişi Avrupa'da Niğbolu Haçlı seferini tetikledi.",
        "strength": 4,
    },
    {
        "cause_slug": "ankara-savasi-1402",
        "effect_slug": "varna-muharebesi-1444",
        "relation_type": "structural",
        "explanation": "Fetret sonrası yeniden birleşen Osmanlı, Balkan sınırını Varna'da savunmak zorunda kaldı.",
        "strength": 3,
    },
    {
        "cause_slug": "varna-muharebesi-1444",
        "effect_slug": "istanbulun-fethi-1453",
        "relation_type": "direct",
        "explanation": "Varna zaferi Balkan cephesini güvenceye alarak Fatih'in İstanbul kuşatmasına odaklanmasını sağladı.",
        "strength": 5,
    },
    {
        "cause_slug": "caldiran-muharebesi-1514",
        "effect_slug": "mercidabik-muharebesi-1516",
        "relation_type": "structural",
        "explanation": "Doğu Anadolu'nun güvenliği sağlanınca Memlük-Safevi ittifak ihtimaline karşı güney seferi başlatıldı.",
        "strength": 4,
    },
    {
        "cause_slug": "mercidabik-muharebesi-1516",
        "effect_slug": "ridaniye-muharebesi-1517",
        "relation_type": "direct",
        "explanation": "Suriye'nin düşmesi Osmanlı ordusunun Sina Çölü'nü geçip Kahire kapılarına dayanmasını sağladı.",
        "strength": 5,
    },
    {
        "cause_slug": "istanbulun-fethi-1453",
        "effect_slug": "mohac-muharebesi-1526",
        "relation_type": "structural",
        "explanation": "İmparatorluk merkezi İstanbul'un alınması Tuna havzası ve Orta Avrupa hedeflerinin temelini oluşturdu.",
        "strength": 4,
    },
    {
        "cause_slug": "preveze-deniz-muharebesi-1538",
        "effect_slug": "inebahti-deniz-muharebesi-1571",
        "relation_type": "consequence",
        "explanation": "Preveze sonrası artan Osmanlı Akdeniz hakimiyeti ve Kıbrıs seferi yeni bir Kutsal İttifak'a yol açtı.",
        "strength": 4,
    },
    {
        "cause_slug": "mohac-muharebesi-1526",
        "effect_slug": "ikinci-viyana-kusatmasi-1683",
        "relation_type": "structural",
        "explanation": "Mohaç ile başlayan Osmanlı-Habsburg Orta Avrupa rekabeti 1683 Viyana kuşatmasına kadar sürdü.",
        "strength": 4,
    },
    {
        "cause_slug": "ikinci-viyana-kusatmasi-1683",
        "effect_slug": "karlofca-antlasmasi-1699",
        "relation_type": "direct",
        "explanation": "Viyana önlerindeki bozgun ve 16 yıllık Kutsal İttifak savaşı Karlofça Antlaşması ile sonuçlandı.",
        "strength": 5,
    },
]
