"""Seed data for historical routes (LineString) and multi-step StoryMaps."""

from typing import Any, TypedDict


class RouteSeed(TypedDict):
    name: str
    route_type: str  # trade | campaign | migration | maritime
    valid_from_year: int
    valid_to_year: int
    state_slug: str | None
    summary: str
    color_hex: str
    coordinates: list[list[float]]  # [[lon, lat], ...]


class StoryStepSeed(TypedDict):
    step_order: int
    target_year: int
    title: str
    narration_md: str
    focus_state_slug: str | None
    focus_event_slug: str | None
    camera_bbox_json: dict[str, Any]


class StoryMapSeed(TypedDict):
    title: str
    slug: str
    subtitle: str
    era_label: str
    estimated_minutes: int
    is_published: bool
    steps: list[StoryStepSeed]


ROUTES_DATA: list[RouteSeed] = [
    {
        "name": "İpek Yolu Anadolu Kolu (Tebriz - Sivas - Konya - Bursa)",
        "route_type": "trade",
        "valid_from_year": 1200,
        "valid_to_year": 1600,
        "state_slug": "anadolu-selcuklu",
        "summary": "Selçuklu kervansarayları üzerinden Tebriz'den Konya ve Bursa'ya uzanan ana kara ticaret hattı.",
        "color_hex": "#9A6B2F",
        "coordinates": [
            [46.29, 38.08],  # Tebriz
            [41.27, 39.90],  # Erzurum
            [37.01, 39.75],  # Sivas
            [35.48, 38.73],  # Kayseri
            [32.48, 37.87],  # Konya
            [29.06, 40.18],  # Bursa
            [28.97, 41.01],  # İstanbul
        ],
    },
    {
        "name": "Baharat ve Doğu Akdeniz Deniz Ticaret Yolu",
        "route_type": "maritime",
        "valid_from_year": 1250,
        "valid_to_year": 1700,
        "state_slug": "memluk-sultanligi",
        "summary": "İskenderiye ve Halep limanlarından Kıbrıs ve Girit üzerinden Venedik'e uzanan deniz ticaret ağı.",
        "color_hex": "#244C66",
        "coordinates": [
            [29.91, 31.20],  # İskenderiye
            [35.50, 33.89],  # Beyrut
            [33.62, 34.91],  # Larnaka
            [25.14, 35.33],  # Kandiye (Girit)
            [20.75, 38.95],  # İyon Denizi
            [12.31, 45.44],  # Venedik
        ],
    },
    {
        "name": "1453 İstanbul Sefer Rotası (Edirne - Kostantiniyye)",
        "route_type": "campaign",
        "valid_from_year": 1453,
        "valid_to_year": 1453,
        "state_slug": "osmanli-imparatorlugu",
        "summary": "II. Mehmed'in şahi topları ve merkez ordusuyla Edirne'den İstanbul surlarına yürüyüş hattı.",
        "color_hex": "#8B2635",
        "coordinates": [
            [26.55, 41.67],  # Edirne
            [27.35, 41.40],  # Lüleburgaz
            [27.81, 41.16],  # Çorlu
            [28.24, 41.07],  # Silivri
            [28.92, 41.01],  # Topkapı Surları
        ],
    },
    {
        "name": "1526 Mohaç Sefer Rotası (İstanbul - Belgrad - Mohaç)",
        "route_type": "campaign",
        "valid_from_year": 1526,
        "valid_to_year": 1526,
        "state_slug": "osmanli-imparatorlugu",
        "summary": "Kanuni Sultan Süleyman'ın Rumeli üzerinden Tuna boyunca Mohaç Ovası'na ilerleyiş rotası.",
        "color_hex": "#B84A58",
        "coordinates": [
            [28.97, 41.01],  # İstanbul
            [26.55, 41.67],  # Edirne
            [24.75, 42.14],  # Filibe
            [23.32, 42.69],  # Sofya
            [21.89, 43.32],  # Niş
            [20.46, 44.81],  # Belgrad
            [18.68, 45.99],  # Mohaç
        ],
    },
]

STORY_MAPS_DATA: list[StoryMapSeed] = [
    {
        "title": "Beylikten Cihan Devletine: 1299-1453",
        "slug": "beylikten-cihan-devletine-1299-1453",
        "subtitle": "Söğüt'teki uç beyliğinden İstanbul'un fethine uzanan stratejik dönüşüm.",
        "era_label": "1299-1453",
        "estimated_minutes": 6,
        "is_published": True,
        "steps": [
            {
                "step_order": 1,
                "target_year": 1299,
                "title": "Söğüt'te Bir Uç Beyliği",
                "narration_md": (
                    "1243 Kösedağ bozgunu sonrası zayıflayan Selçuklu düzeni içinde Osman Gazi, "
                    "Bithynia sınırında yeni bir siyasi çekim merkezi kurdu."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "osmanli-kurulus-sogut-1299",
                "camera_bbox_json": {"west": 27.5, "south": 38.8, "east": 32.0, "north": 41.2},
            },
            {
                "step_order": 2,
                "target_year": 1326,
                "title": "İlk Büyük Başkent: Bursa",
                "narration_md": (
                    "1326'da Bursa'nın fethi beyliğe düzenli maliye, vakıf sistemi ve İpek Yolu "
                    "ticaretinden doğrudan pay kazandırdı."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "bursa-fethi-1326",
                "camera_bbox_json": {"west": 27.0, "south": 39.2, "east": 31.0, "north": 41.2},
            },
            {
                "step_order": 3,
                "target_year": 1361,
                "title": "Rumeli'ye Geçiş ve Edirne",
                "narration_md": (
                    "Edirne'nin alınmasıyla Osmanlı Devleti Balkanlar'da kalıcı bir Avrupa gücüne "
                    "dönüştü ve Bizans'ı kuşattı."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "edirne-fethi-1361",
                "camera_bbox_json": {"west": 22.0, "south": 40.0, "east": 30.0, "north": 43.0},
            },
            {
                "step_order": 4,
                "target_year": 1402,
                "title": "Ankara Krizi ve Toparlanma",
                "narration_md": (
                    "1402 Ankara Savaşı sonrası yaşanan Fetret Devri, Rumeli'deki sağlam tımar "
                    "düzeni sayesinde aşıldı ve 1444 Varna zaferiyle denge yeniden kuruldu."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "ankara-savasi-1402",
                "camera_bbox_json": {"west": 24.0, "south": 38.0, "east": 36.0, "north": 43.0},
            },
            {
                "step_order": 5,
                "target_year": 1453,
                "title": "Kostantiniyye'nin Fethi",
                "narration_md": (
                    "29 Mayıs 1453'te II. Mehmed'in şehri almasıyla iki kıtayı birleştiren "
                    "imparatorluk merkezi kuruldu."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "istanbulun-fethi-1453",
                "camera_bbox_json": {"west": 26.0, "south": 39.5, "east": 31.5, "north": 42.5},
            },
        ],
    },
    {
        "title": "Doğu Akdeniz ve İki Kıta Hakimiyeti: 1453-1571",
        "slug": "dogu-akdeniz-hakimiyeti-1453-1571",
        "subtitle": "Çaldıran, Mercidabık, Ridaniye ve Preveze ile şekillenen Akdeniz düzeni.",
        "era_label": "1453-1571",
        "estimated_minutes": 5,
        "is_published": True,
        "steps": [
            {
                "step_order": 1,
                "target_year": 1514,
                "title": "Doğu Sınırında Çaldıran",
                "narration_md": (
                    "Yavuz Sultan Selim'in Çaldıran zaferi Doğu Anadolu'yu güvenceye alarak "
                    "güney seferlerinin önünü açtı."
                ),
                "focus_state_slug": "safevi-devleti",
                "focus_event_slug": "caldiran-muharebesi-1514",
                "camera_bbox_json": {"west": 38.0, "south": 36.5, "east": 48.0, "north": 41.5},
            },
            {
                "step_order": 2,
                "target_year": 1517,
                "title": "Mercidabık ve Ridaniye",
                "narration_md": (
                    "1516-1517 seferleriyle Memlük Sultanlığı sona erdi; Mısır, Suriye ve Baharat "
                    "Yolu Osmanlı denetimine geçti."
                ),
                "focus_state_slug": "memluk-sultanligi",
                "focus_event_slug": "ridaniye-muharebesi-1517",
                "camera_bbox_json": {"west": 28.0, "south": 27.0, "east": 40.0, "north": 38.0},
            },
            {
                "step_order": 3,
                "target_year": 1538,
                "title": "Preveze'de Deniz Hakimiyeti",
                "narration_md": (
                    "Barbaros Hayreddin Paşa'nın Preveze zaferi Doğu Akdeniz'de Osmanlı donanma "
                    "üstünlüğünü pekiştirdi."
                ),
                "focus_state_slug": "venedik-cumhuriyeti",
                "focus_event_slug": "preveze-deniz-muharebesi-1538",
                "camera_bbox_json": {"west": 16.0, "south": 35.0, "east": 27.0, "north": 42.0},
            },
            {
                "step_order": 4,
                "target_year": 1571,
                "title": "İnebahtı ve Donanma Rekabeti",
                "narration_md": (
                    "İnebahtı yenilgisine rağmen Osmanlı donanması bir kış içinde yeniden inşa "
                    "edilerek Kıbrıs'taki hakimiyet korundu."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "inebahti-deniz-muharebesi-1571",
                "camera_bbox_json": {"west": 18.0, "south": 34.5, "east": 35.0, "north": 41.5},
            },
        ],
    },
    {
        "title": "Orta Avrupa Sınırlarında Denge ve Dönüşüm: 1526-1699",
        "slug": "orta-avrupa-denge-ve-donusum-1526-1699",
        "subtitle": "Mohaç'tan II. Viyana Kuşatması'na ve Karlofça Antlaşması'na uzanan süreç.",
        "era_label": "1526-1699",
        "estimated_minutes": 5,
        "is_published": True,
        "steps": [
            {
                "step_order": 1,
                "target_year": 1526,
                "title": "Mohaç ve Macaristan'ın Çözülüşü",
                "narration_md": (
                    "1526 Mohaç zaferi Macaristan Krallığı'nı dağıttı ve Osmanlı ile Habsburg "
                    "Monarşisi'ni doğrudan komşu haline getirdi."
                ),
                "focus_state_slug": "macaristan-kralligi",
                "focus_event_slug": "mohac-muharebesi-1526",
                "camera_bbox_json": {"west": 15.0, "south": 44.0, "east": 24.0, "north": 49.0},
            },
            {
                "step_order": 2,
                "target_year": 1683,
                "title": "Viyana Önlerinde Kırılma",
                "narration_md": (
                    "1683 II. Viyana Kuşatması'nın başarısızlığı, Avrupa'da Kutsal İttifak'ın "
                    "kurulmasına ve uzun geri çekilme savaşına yol açtı."
                ),
                "focus_state_slug": "habsburg-monarsisi",
                "focus_event_slug": "ikinci-viyana-kusatmasi-1683",
                "camera_bbox_json": {"west": 13.0, "south": 45.5, "east": 22.0, "north": 50.0},
            },
            {
                "step_order": 3,
                "target_year": 1699,
                "title": "Karlofça Antlaşması ve Yeni Sınırlar",
                "narration_md": (
                    "1699 Karlofça Antlaşması ile Orta Avrupa'da yeni diplomatik denge kuruldu "
                    "ve Osmanlı'nın savunma dönemi başladı."
                ),
                "focus_state_slug": "osmanli-imparatorlugu",
                "focus_event_slug": "karlofca-antlasmasi-1699",
                "camera_bbox_json": {"west": 15.0, "south": 42.0, "east": 26.0, "north": 49.0},
            },
        ],
    },
]
