import type {
  CauseEffectChainResponse,
  CauseEffectEdge,
  CauseEffectGraphResponse,
  CauseEffectNode,
  EventDetailResponse,
  MapCompareResponse,
  MapGeoJSONFeature,
  MapGeoJSONFeatureCollection,
  QuizAnalyticsResponse,
  QuizAnswerFeedbackResponse,
  QuizAnswerSubmitPayload,
  QuizQuestionPublic,
  QuizSessionCompleteResponse,
  QuizSessionCreatePayload,
  QuizSessionStartResponse,
  SearchResponse,
  SearchResultItem,
  StateDetailResponse,
  StoryMapDetailResponse,
  StoryMapListResponse,
  TimelineMarkersResponse,
} from "../types/api";

interface LocalStateSeed {
  id: string;
  name: string;
  slug: string;
  short_summary: string;
  full_description: string;
  capital_name: string;
  founding_year: number;
  dissolution_year: number;
  color_hex: string;
  region_tag: string;
  rulers: StateDetailResponse["rulers"];
  borders: Array<{
    from: number;
    to: number;
    area_km2: number;
    coordinates: number[][][];
  }>;
}

const LOCAL_STATES: LocalStateSeed[] = [
  {
    id: "state-selcuklu",
    name: "Anadolu Selçuklu Devleti",
    slug: "anadolu-selcuklu-devleti",
    short_summary: "1077–1308 yılları arasında Anadolu'da hüküm süren Türk-İslam devleti.",
    full_description:
      "<p>Anadolu Selçuklu Devleti, 13. yüzyılın ilk yarısında I. Alâeddin Keykubad döneminde siyasi ve ticari zirvesine ulaştı. Kervansaray ağıyla Anadolu'yu uluslararası İpek Yolu ticaretinin merkezi haline getirdi; 1243 Kösedağ yenilgisi sonrası İlhanlı tabiiyetine girdi.</p>",
    capital_name: "Konya",
    founding_year: 1077,
    dissolution_year: 1308,
    color_hex: "#244C66",
    region_tag: "Anadolu",
    rulers: [
      {
        id: "r-keykubad",
        name: "I. Alâeddin Keykubad",
        title: "Sultan",
        reign_start_year: 1220,
        reign_end_year: 1237,
        biography_summary: "Anadolu Selçuklu Devleti'nin altın çağını yaşatan hükümdar.",
        portrait_note: "Alanya ve Kubadabad saraylarının banisi.",
      },
      {
        id: "r-keyhusrev2",
        name: "II. Gıyaseddin Keyhüsrev",
        title: "Sultan",
        reign_start_year: 1237,
        reign_end_year: 1246,
        biography_summary: "1243 Kösedağ Muharebesi sonrasında Moğol hakimiyetini kabul etmek zorunda kaldı.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1200,
        to: 1243,
        area_km2: 480000,
        coordinates: [
          [
            [29.1, 36.6],
            [30.7, 36.9],
            [32.0, 36.5],
            [33.8, 36.1],
            [35.4, 36.7],
            [36.5, 37.1],
            [38.3, 37.5],
            [40.1, 38.4],
            [41.4, 39.6],
            [40.2, 40.3],
            [38.0, 40.8],
            [36.2, 41.2],
            [35.1, 42.0],
            [33.8, 41.9],
            [32.2, 41.6],
            [31.1, 41.1],
            [30.4, 40.3],
            [29.9, 39.2],
            [29.5, 38.0],
            [29.1, 36.6],
          ],
        ],
      },
      {
        from: 1244,
        to: 1308,
        area_km2: 245000,
        coordinates: [
          [
            [30.6, 37.1],
            [32.3, 37.0],
            [34.2, 37.2],
            [35.8, 37.8],
            [37.2, 38.7],
            [37.6, 39.8],
            [36.1, 40.6],
            [34.3, 40.7],
            [32.8, 40.3],
            [31.5, 39.6],
            [30.8, 38.4],
            [30.6, 37.1],
          ],
        ],
      },
    ],
  },
  {
    id: "state-ilhanli",
    name: "İlhanlılar",
    slug: "ilhanlilar",
    short_summary: "1256'da Hülâgü Han tarafından kurulan ve İran ile Doğu Anadolu'ya hakim olan Moğol devleti.",
    full_description:
      "<p>Cengiz Han'ın torunu Hülâgü Han tarafından 1256'da kurulan İlhanlı Devleti, Tebriz ve Sultaniye merkezli olarak İran, Irak, Kafkasya ve Orta/Doğu Anadolu'yu yönetti; 1335'te Ebu Said Bahadır Han'ın ölümüyle dağıldı.</p>",
    capital_name: "Tebriz",
    founding_year: 1256,
    dissolution_year: 1335,
    color_hex: "#6B4C3B",
    region_tag: "İran ve Doğu Anadolu",
    rulers: [
      {
        id: "r-hulagu",
        name: "Hülâgü Han",
        title: "İlhan",
        reign_start_year: 1256,
        reign_end_year: 1265,
        biography_summary: "İlhanlı Devleti'nin kurucusu.",
        portrait_note: null,
      },
      {
        id: "r-gazan",
        name: "Gazan Han",
        title: "İlhan",
        reign_start_year: 1295,
        reign_end_year: 1304,
        biography_summary: "İslamiyet'i kabul ederek idari ve mali reformlar gerçekleştirdi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1256,
        to: 1335,
        area_km2: 2100000,
        coordinates: [
          [
            [37.2, 37.4],
            [39.8, 36.7],
            [42.5, 34.2],
            [45.8, 31.2],
            [49.5, 29.8],
            [54.2, 27.5],
            [57.8, 30.2],
            [58.5, 35.4],
            [54.5, 38.2],
            [50.4, 37.6],
            [48.8, 39.8],
            [45.5, 41.2],
            [42.2, 41.4],
            [40.6, 40.3],
            [38.4, 40.2],
            [37.5, 39.0],
            [37.2, 37.4],
          ],
        ],
      },
    ],
  },
  {
    id: "state-trabzon-rum",
    name: "Trabzon Rum İmparatorluğu",
    slug: "trabzon-rum-imparatorlugu",
    short_summary: "1204–1461 yılları arasında Doğu Karadeniz kıyılarında hüküm süren Komnenos devleti.",
    full_description:
      "<p>1204'te IV. Haçlı Seferi sırasında Komnenos hanedanı tarafından kurulan Trabzon Rum İmparatorluğu, Giresun'dan Batum'a uzanan dar kıyı şeridinde ticari zenginliğini korudu ve 1461'de Fatih Sultan Mehmed tarafından Osmanlı topraklarına katıldı.</p>",
    capital_name: "Trabzon",
    founding_year: 1204,
    dissolution_year: 1461,
    color_hex: "#4B6B7C",
    region_tag: "Doğu Karadeniz",
    rulers: [
      {
        id: "r-aleksios1",
        name: "I. Aleksios Komnenos",
        title: "İmparator",
        reign_start_year: 1204,
        reign_end_year: 1222,
        biography_summary: "Trabzon Rum İmparatorluğu'nun kurucusu.",
        portrait_note: null,
      },
      {
        id: "r-david-komnenos",
        name: "David Komnenos",
        title: "İmparator",
        reign_start_year: 1458,
        reign_end_year: 1461,
        biography_summary: "1461 Trabzon Seferi sonucunda devleti II. Mehmed'e teslim etti.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1204,
        to: 1461,
        area_km2: 32000,
        coordinates: [
          [
            [37.8, 41.0],
            [38.7, 40.9],
            [39.7, 41.0],
            [40.6, 41.1],
            [41.5, 41.5],
            [41.7, 41.2],
            [41.1, 40.6],
            [40.2, 40.5],
            [39.1, 40.4],
            [38.1, 40.5],
            [37.8, 41.0],
          ],
        ],
      },
    ],
  },
  {
    id: "state-karaman",
    name: "Karamanoğulları Beyliği",
    slug: "karamanogullari-beyligi",
    short_summary: "Konya ve Karaman merkezli, Türkçeyi resmi dil ilan eden en güçlü Anadolu beyliği.",
    full_description:
      "<p>1256'da Ermenek çevresinde kurulan Karamanoğulları Beyliği, kendisini Anadolu Selçuklu Devleti'nin varisi görerek Osmanlı ile uzun süreli hakimiyet mücadelesi yürüttü; 1487'de Osmanlı Devleti'ne katıldı.</p>",
    capital_name: "Konya",
    founding_year: 1256,
    dissolution_year: 1487,
    color_hex: "#B55D3C",
    region_tag: "Orta Anadolu",
    rulers: [
      {
        id: "r-mehmed-karaman",
        name: "Karamanoğlu Mehmed Bey",
        title: "Bey",
        reign_start_year: 1261,
        reign_end_year: 1277,
        biography_summary: "1277'de Konya'da Türkçeyi resmi dil ilan eden fermanı yayımladı.",
        portrait_note: null,
      },
      {
        id: "r-ibrahim2-karaman",
        name: "II. İbrahim Bey",
        title: "Bey",
        reign_start_year: 1424,
        reign_end_year: 1464,
        biography_summary: "Beyliğin son güçlü hükümdarlarından biri.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1256,
        to: 1487,
        area_km2: 88000,
        coordinates: [
          [
            [31.8, 36.8],
            [32.6, 36.1],
            [33.8, 36.1],
            [34.6, 36.8],
            [35.1, 37.6],
            [34.9, 38.8],
            [33.7, 39.1],
            [32.2, 38.7],
            [31.4, 38.0],
            [31.8, 36.8],
          ],
        ],
      },
    ],
  },
  {
    id: "state-mentese",
    name: "Menteşeoğulları Beyliği",
    slug: "menteseogullari-beyligi",
    short_summary: "Güneybatı Anadolu'da Milas ve Beçin merkezli denizci Türkmen beyliği.",
    full_description:
      "<p>1261'de kurulan Menteşeoğulları Beyliği, Rodos ve Ege adalarıyla yoğun denizcilik ve ticaret faaliyetleri yürüttü; 1424'te kesin olarak Osmanlı hakimiyetine girdi.</p>",
    capital_name: "Milas",
    founding_year: 1261,
    dissolution_year: 1424,
    color_hex: "#3A7A75",
    region_tag: "Güneybatı Anadolu",
    rulers: [
      {
        id: "r-mentese",
        name: "Menteşe Bey",
        title: "Bey",
        reign_start_year: 1261,
        reign_end_year: 1282,
        biography_summary: "Beyliğin kurucusu ve Karya bölgesinin fatihi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1261,
        to: 1424,
        area_km2: 21000,
        coordinates: [
          [
            [27.2, 37.4],
            [27.6, 36.9],
            [28.3, 36.7],
            [29.1, 36.6],
            [29.4, 37.3],
            [28.6, 37.7],
            [27.7, 37.7],
            [27.2, 37.4],
          ],
        ],
      },
    ],
  },
  {
    id: "state-candar",
    name: "Candaroğulları Beyliği",
    slug: "candarogullari-beyligi",
    short_summary: "Kastamonu ve Sinop merkezli, Karadeniz denizciliğiyle öne çıkan beylik.",
    full_description:
      "<p>1292'de Şemseddin Yaman Candar tarafından kurulan Candaroğulları (İsfendiyaroğulları), Sinop tersanesiyle Karadeniz'de güçlü bir donanma kurdu ve 1461'de Osmanlı Devleti'ne katıldı.</p>",
    capital_name: "Kastamonu",
    founding_year: 1292,
    dissolution_year: 1461,
    color_hex: "#2F6652",
    region_tag: "Batı Karadeniz",
    rulers: [
      {
        id: "r-suleyman-candar",
        name: "I. Süleyman Paşa",
        title: "Bey",
        reign_start_year: 1309,
        reign_end_year: 1340,
        biography_summary: "Kastamonu ve Sinop'u birleştirerek beyliği güçlendirdi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1292,
        to: 1461,
        area_km2: 36000,
        coordinates: [
          [
            [32.1, 41.6],
            [33.3, 41.9],
            [34.5, 42.0],
            [35.4, 41.8],
            [35.2, 41.1],
            [34.2, 40.7],
            [32.9, 40.8],
            [32.1, 41.1],
            [32.1, 41.6],
          ],
        ],
      },
    ],
  },
  {
    id: "state-germiyan",
    name: "Germiyanoğulları Beyliği",
    slug: "germiyanogullari-beyligi",
    short_summary: "Kütahya merkezli, Batı Anadolu beyliklerinin kuruluşunda öncü rol oynayan beylik.",
    full_description:
      "<p>1299'da Kütahya çevresinde bağımsızlığını ilan eden Germiyanoğulları, Batı Anadolu'daki birçok uç beyliğinin yetişmesine zemin hazırladı ve 1429'da II. Yakub Bey'in vasiyetiyle Osmanlı'ya katıldı.</p>",
    capital_name: "Kütahya",
    founding_year: 1299,
    dissolution_year: 1429,
    color_hex: "#8A6D3B",
    region_tag: "İç Batı Anadolu",
    rulers: [
      {
        id: "r-yakub1",
        name: "I. Yakub Bey",
        title: "Bey",
        reign_start_year: 1300,
        reign_end_year: 1340,
        biography_summary: "Germiyan Beyliği'ni Batı Anadolu'nun en nüfuzlu gücü haline getirdi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1299,
        to: 1429,
        area_km2: 38000,
        coordinates: [
          [
            [28.9, 38.4],
            [29.8, 37.9],
            [30.7, 38.1],
            [31.0, 39.0],
            [30.2, 39.6],
            [29.2, 39.5],
            [28.7, 39.0],
            [28.9, 38.4],
          ],
        ],
      },
    ],
  },
  {
    id: "state-aydin",
    name: "Aydınoğulları Beyliği",
    slug: "aydinogullari-beyligi",
    short_summary: "Birgi ve İzmir merkezli, Umur Bey döneminde Ege'de etkinleşen denizci beylik.",
    full_description:
      "<p>1308'de Aydınoğlu Mehmed Bey tarafından kurulan beylik, özellikle Gazi Umur Bey liderliğinde İzmir ve Ayasuluk limanlarından Ege Denizi'ne açıldı; 1426'da Osmanlı topraklarına katıldı.</p>",
    capital_name: "Birgi",
    founding_year: 1308,
    dissolution_year: 1426,
    color_hex: "#4A7C8C",
    region_tag: "Kıyı Ege",
    rulers: [
      {
        id: "r-umur",
        name: "Gazi Umur Bey",
        title: "Bey",
        reign_start_year: 1334,
        reign_end_year: 1348,
        biography_summary: "Ege Denizi'ndeki deniz akınlarıyla tanınan denizci hükümdar.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1308,
        to: 1426,
        area_km2: 20000,
        coordinates: [
          [
            [26.8, 38.4],
            [27.2, 37.7],
            [28.2, 37.7],
            [28.8, 38.1],
            [28.5, 38.6],
            [27.6, 38.6],
            [26.8, 38.4],
          ],
        ],
      },
    ],
  },
  {
    id: "state-saruhan",
    name: "Saruhanoğulları Beyliği",
    slug: "saruhanogullari-beyligi",
    short_summary: "Manisa ve Foça çevresinde kurulan denizci Batı Anadolu beyliği.",
    full_description:
      "<p>1313'te Saruhan Bey tarafından Manisa'yı fethederek kurulan beylik, Gediz havzası ve Foça limanı üzerinden Ege ticaretine katıldı; 1410'da kesin olarak Osmanlı'ya bağlandı.</p>",
    capital_name: "Manisa",
    founding_year: 1313,
    dissolution_year: 1410,
    color_hex: "#7A5A8C",
    region_tag: "Kuzey Ege",
    rulers: [
      {
        id: "r-saruhan",
        name: "Saruhan Bey",
        title: "Bey",
        reign_start_year: 1313,
        reign_end_year: 1345,
        biography_summary: "Manisa'yı fethederek beyliği kuran uç beyi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1313,
        to: 1410,
        area_km2: 16500,
        coordinates: [
          [
            [26.8, 38.8],
            [27.4, 38.6],
            [28.5, 38.6],
            [28.7, 39.1],
            [27.9, 39.2],
            [26.9, 39.1],
            [26.8, 38.8],
          ],
        ],
      },
    ],
  },
  {
    id: "state-dulkadir",
    name: "Dulkadiroğulları Beyliği",
    slug: "dulkadirogullari-beyligi",
    short_summary: "Elbistan ve Maraş merkezli, Osmanlı ile Memlük arasında tampon rolü oynayan beylik.",
    full_description:
      "<p>1337'de Zeyneddin Karaca Bey tarafından kurulan Dulkadiroğulları, 1515 Turnadağ Muharebesi sonrasında 1522'de kesin olarak Osmanlı Devleti'ne bağlandı ve Anadolu Türk siyasi birliği tamamlandı.</p>",
    capital_name: "Elbistan",
    founding_year: 1337,
    dissolution_year: 1522,
    color_hex: "#A65E4E",
    region_tag: "Güneydoğu Toroslar",
    rulers: [
      {
        id: "r-alauddevle",
        name: "Alâüddevle Bozkurt Bey",
        title: "Bey",
        reign_start_year: 1480,
        reign_end_year: 1515,
        biography_summary: "1515 Turnadağ Muharebesi'nde Osmanlı kuvvetlerine karşı savaştı.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1337,
        to: 1522,
        area_km2: 34000,
        coordinates: [
          [
            [36.1, 37.2],
            [37.4, 37.1],
            [38.5, 37.8],
            [38.3, 38.7],
            [37.2, 38.8],
            [36.2, 38.3],
            [36.1, 37.2],
          ],
        ],
      },
    ],
  },
  {
    id: "state-ramazan",
    name: "Ramazanoğulları Beyliği",
    slug: "ramazanogullari-beyligi",
    short_summary: "Adana ve Çukurova merkezli, 1608'e kadar varlığını sürdüren Türkmen beyliği.",
    full_description:
      "<p>1353'te Ramazan Bey tarafından Çukurova'da kurulan beylik, 1516'da Osmanlı himayesini kabul ederek özerk statüyle 1608 yılına kadar Adana'yı yönetti.</p>",
    capital_name: "Adana",
    founding_year: 1353,
    dissolution_year: 1608,
    color_hex: "#C28B4E",
    region_tag: "Çukurova",
    rulers: [
      {
        id: "r-piri-mehmed",
        name: "Piri Mehmed Paşa",
        title: "Beylerbeyi",
        reign_start_year: 1520,
        reign_end_year: 1568,
        biography_summary: "Osmanlı hizmetinde Adana sancağını yöneten Ramazanoğlu beyi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1353,
        to: 1608,
        area_km2: 18000,
        coordinates: [
          [
            [34.5, 36.7],
            [35.4, 36.6],
            [36.2, 36.8],
            [36.2, 37.6],
            [35.2, 37.7],
            [34.6, 37.2],
            [34.5, 36.7],
          ],
        ],
      },
    ],
  },
  {
    id: "state-akkoyunlu",
    name: "Akkoyunlular",
    slug: "akkoyunlular",
    short_summary: "Diyarbakır ve Tebriz merkezli, Uzun Hasan döneminde zirveye ulaşan Türkmen devleti.",
    full_description:
      "<p>1378'de Diyarbakır merkezli kurulan Akkoyunlu Devleti, Uzun Hasan döneminde Doğu Anadolu, İran ve Irak'a hakim oldu; 1473 Otlukbeli yenilgisi sonrası zayıflayarak 1508'de Safevi Devleti tarafından yıkıldı.</p>",
    capital_name: "Diyarbakır",
    founding_year: 1378,
    dissolution_year: 1508,
    color_hex: "#526D82",
    region_tag: "Doğu Anadolu ve Azerbaycan",
    rulers: [
      {
        id: "r-uzun-hasan",
        name: "Uzun Hasan",
        title: "Sultan",
        reign_start_year: 1453,
        reign_end_year: 1478,
        biography_summary: "Akkoyunlu Devleti'ne en parlak dönemini yaşatan hükümdar.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1378,
        to: 1508,
        area_km2: 950000,
        coordinates: [
          [
            [38.2, 37.5],
            [40.4, 36.9],
            [43.8, 35.5],
            [47.5, 33.8],
            [50.2, 35.2],
            [49.4, 38.4],
            [46.8, 39.8],
            [43.5, 40.4],
            [40.8, 40.2],
            [39.0, 39.8],
            [38.2, 38.6],
            [38.2, 37.5],
          ],
        ],
      },
    ],
  },
  {
    id: "state-osmanli",
    name: "Osmanlı Devleti",
    slug: "osmanli-devleti",
    short_summary: "1299'da Söğüt'te kurulan ve üç kıtaya yayılan cihanşümul imparatorluk.",
    full_description:
      "<p>Osman Gazi tarafından 1299 yılında kurulan Osmanlı Beyliği, 1453'te İstanbul'un fethiyle imparatorluk çağına geçti; 16. yüzyılda Kanuni Sultan Süleyman döneminde Balkanlar, Orta Doğu ve Kuzey Afrika'da en geniş sınırlarına yaklaştı.</p>",
    capital_name: "İstanbul",
    founding_year: 1299,
    dissolution_year: 1922,
    color_hex: "#8B2635",
    region_tag: "Anadolu ve Balkanlar",
    rulers: [
      {
        id: "r-osman",
        name: "Osman Gazi",
        title: "Bey",
        reign_start_year: 1299,
        reign_end_year: 1326,
        biography_summary: "Osmanlı Beyliği'nin kurucusu.",
        portrait_note: "Söğüt ve Domaniç'ten Bitinya'ya açılım.",
      },
      {
        id: "r-murad1",
        name: "I. Murad",
        title: "Hüdavendigâr",
        reign_start_year: 1362,
        reign_end_year: 1389,
        biography_summary: "Edirne'yi fethetti, Yeniçeri Ocağı'nı ve Rumeli Beylerbeyliği'ni kurdu.",
        portrait_note: null,
      },
      {
        id: "r-fatih",
        name: "II. Mehmed",
        title: "Fatih Sultan",
        reign_start_year: 1451,
        reign_end_year: 1481,
        biography_summary: "1453'te İstanbul'u fethederek Orta Çağ'ı kapatıp Yeni Çağ'ı açtı.",
        portrait_note: "Kayser-i Rum unvanıyla imparatorluk teşkilatını kurdu.",
      },
      {
        id: "r-yavuz",
        name: "I. Selim",
        title: "Yavuz Sultan",
        reign_start_year: 1512,
        reign_end_year: 1520,
        biography_summary: "1517 Ridaniye Seferi ile Mısır ve Hicaz'ı Osmanlı topraklarına kattı.",
        portrait_note: null,
      },
      {
        id: "r-kanuni",
        name: "I. Süleyman",
        title: "Kanuni Sultan",
        reign_start_year: 1520,
        reign_end_year: 1566,
        biography_summary: "Mohaç Zaferi ile Macaristan'ı fethetti; hukuk ve mimaride zirve dönemini yönetti.",
        portrait_note: null,
      },
      {
        id: "r-mustafa2",
        name: "II. Mustafa",
        title: "Sultan",
        reign_start_year: 1695,
        reign_end_year: 1703,
        biography_summary: "1699 Karlofça Antlaşması döneminde hüküm sürdü.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1299,
        to: 1388,
        area_km2: 95000,
        coordinates: [
          [
            [27.2, 39.6],
            [28.6, 39.4],
            [29.8, 39.5],
            [30.9, 39.8],
            [31.5, 40.7],
            [30.4, 41.2],
            [29.2, 41.0],
            [28.3, 40.7],
            [27.3, 40.5],
            [26.3, 40.6],
            [26.5, 40.0],
            [27.2, 39.6],
          ],
        ],
      },
      {
        from: 1389,
        to: 1452,
        area_km2: 420000,
        coordinates: [
          [
            [21.3, 38.9],
            [22.8, 39.3],
            [23.7, 40.4],
            [25.5, 40.8],
            [27.5, 41.0],
            [28.2, 40.5],
            [27.2, 39.5],
            [29.0, 39.2],
            [31.4, 39.1],
            [33.8, 39.5],
            [35.4, 40.5],
            [34.2, 41.2],
            [31.8, 41.1],
            [29.6, 41.2],
            [28.0, 42.1],
            [27.7, 43.4],
            [25.2, 43.8],
            [22.8, 43.9],
            [20.6, 43.1],
            [20.8, 41.2],
            [21.3, 38.9],
          ],
        ],
      },
      {
        from: 1453,
        to: 1516,
        area_km2: 920000,
        coordinates: [
          [
            [19.5, 39.8],
            [21.2, 38.4],
            [22.8, 37.2],
            [24.0, 38.4],
            [23.2, 40.2],
            [25.8, 40.8],
            [27.1, 39.4],
            [27.2, 37.5],
            [29.2, 36.7],
            [32.4, 36.3],
            [35.2, 36.8],
            [37.4, 38.1],
            [39.8, 39.6],
            [40.4, 41.0],
            [38.1, 41.1],
            [35.2, 41.9],
            [32.1, 41.7],
            [29.1, 41.2],
            [27.8, 42.8],
            [28.8, 44.8],
            [25.4, 45.2],
            [21.6, 44.9],
            [18.9, 44.2],
            [18.5, 42.2],
            [19.5, 39.8],
          ],
        ],
      },
      {
        from: 1517,
        to: 1682,
        area_km2: 2450000,
        coordinates: [
          [
            [16.8, 32.5],
            [21.5, 31.4],
            [27.2, 31.5],
            [31.2, 31.4],
            [32.6, 29.8],
            [34.5, 27.9],
            [38.2, 24.5],
            [41.5, 29.5],
            [44.6, 31.0],
            [44.8, 36.5],
            [43.9, 39.8],
            [41.6, 41.6],
            [39.1, 44.2],
            [34.2, 45.4],
            [30.5, 46.2],
            [27.2, 47.6],
            [22.4, 48.2],
            [18.2, 47.7],
            [16.8, 46.1],
            [17.5, 43.8],
            [19.4, 40.5],
            [21.5, 38.2],
            [23.2, 36.8],
            [19.2, 34.0],
            [16.8, 32.5],
          ],
        ],
      },
      {
        from: 1683,
        to: 1700,
        area_km2: 2050000,
        coordinates: [
          [
            [18.2, 31.8],
            [23.5, 31.6],
            [29.8, 31.4],
            [32.5, 29.9],
            [34.5, 28.0],
            [38.0, 25.0],
            [41.5, 30.2],
            [43.8, 32.5],
            [43.6, 37.5],
            [42.2, 40.8],
            [39.2, 43.2],
            [34.5, 45.1],
            [29.8, 45.8],
            [25.6, 45.2],
            [21.4, 44.8],
            [18.9, 43.6],
            [19.4, 40.4],
            [21.8, 38.2],
            [22.9, 36.9],
            [18.2, 31.8],
          ],
        ],
      },
    ],
  },
  {
    id: "state-bizans",
    name: "Bizans İmparatorluğu",
    slug: "bizans-imparatorlugu",
    short_summary: "Konstantinopolis merkezli Doğu Roma İmparatorluğu.",
    full_description:
      "<p>1204 Latin İstilası sonrası zayıflayan Bizans İmparatorluğu, 1261'de Konstantinopolis'i geri alsa da 14. ve 15. yüzyıllarda topraklarını kaybetti ve 1453'te son buldu.</p>",
    capital_name: "Konstantinopolis",
    founding_year: 395,
    dissolution_year: 1453,
    color_hex: "#9A6B2F",
    region_tag: "Balkanlar ve Ege",
    rulers: [
      {
        id: "r-palaiologos11",
        name: "XI. Konstantinos",
        title: "İmparator",
        reign_start_year: 1449,
        reign_end_year: 1453,
        biography_summary: "Son Bizans imparatoru.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1200,
        to: 1350,
        area_km2: 185000,
        coordinates: [
          [
            [21.5, 38.4],
            [22.9, 37.5],
            [23.9, 38.4],
            [23.1, 40.2],
            [25.5, 40.9],
            [27.8, 40.9],
            [29.1, 41.2],
            [28.0, 42.0],
            [25.8, 41.7],
            [23.4, 41.3],
            [21.9, 40.4],
            [21.5, 38.4],
          ],
        ],
      },
      {
        from: 1351,
        to: 1453,
        area_km2: 24000,
        coordinates: [
          [
            [28.1, 40.9],
            [28.9, 40.9],
            [29.2, 41.2],
            [28.6, 41.5],
            [28.0, 41.3],
            [28.1, 40.9],
          ],
        ],
      },
    ],
  },
  {
    id: "state-memluk",
    name: "Memlük Sultanlığı",
    slug: "memluk-sultanligi",
    short_summary: "Mısır, Suriye ve Hicaz'a hakim olan köklü Türk-İslam sultanlığı.",
    full_description:
      "<p>1250'de Kahire'de kurulan Memlük Sultanlığı, 1260 Ayn Calut Zaferi ile Moğol ilerleyişini durdurdu; 1517 Ridaniye Savaşı ile Osmanlı Devleti'ne katıldı.</p>",
    capital_name: "Kahire",
    founding_year: 1250,
    dissolution_year: 1517,
    color_hex: "#3D6B4F",
    region_tag: "Yakın Doğu ve Mısır",
    rulers: [
      {
        id: "r-baybars",
        name: "Sultan Baybars",
        title: "Sultan",
        reign_start_year: 1260,
        reign_end_year: 1277,
        biography_summary: "Moğollara karşı Ayn Calut Zaferi'nin komutanı.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1250,
        to: 1517,
        area_km2: 980000,
        coordinates: [
          [
            [28.8, 25.5],
            [32.8, 24.8],
            [35.2, 26.5],
            [37.8, 22.8],
            [39.8, 21.5],
            [39.2, 27.2],
            [37.8, 32.5],
            [38.2, 36.7],
            [36.5, 36.9],
            [35.6, 35.6],
            [34.8, 32.2],
            [32.5, 31.3],
            [30.2, 31.3],
            [28.8, 29.8],
            [28.8, 25.5],
          ],
        ],
      },
    ],
  },
  {
    id: "state-safevi",
    name: "Safevi Devleti",
    slug: "safevi-devleti",
    short_summary: "1501'de Tebriz merkezli kurulan İran ve Azerbaycan devleti.",
    full_description:
      "<p>Şah İsmail tarafından 1501'de kurulan Safevi Devleti, 16. ve 17. yüzyıllarda Osmanlı Devleti ile Yakın Doğu ve Kafkasya hakimiyeti için mücadele etti.</p>",
    capital_name: "İsfahan",
    founding_year: 1501,
    dissolution_year: 1736,
    color_hex: "#5B8BA8",
    region_tag: "İran ve Kafkasya",
    rulers: [
      {
        id: "r-ismail",
        name: "Şah İsmail",
        title: "Şah",
        reign_start_year: 1501,
        reign_end_year: 1524,
        biography_summary: "Safevi Devleti'nin kurucusu.",
        portrait_note: null,
      },
      {
        id: "r-abbas",
        name: "I. Abbas",
        title: "Şah",
        reign_start_year: 1588,
        reign_end_year: 1629,
        biography_summary: "Safevi Devleti'ni merkezi ordu ve İsfahan imarıyla güçlendirdi.",
        portrait_note: null,
      },
    ],
    borders: [
      {
        from: 1501,
        to: 1700,
        area_km2: 1400000,
        coordinates: [
          [
            [44.4, 30.2],
            [48.2, 29.8],
            [52.6, 27.6],
            [56.8, 26.8],
            [58.5, 31.4],
            [57.8, 36.2],
            [54.2, 37.9],
            [50.4, 37.5],
            [48.9, 39.8],
            [46.2, 41.0],
            [44.1, 40.4],
            [44.6, 37.2],
            [45.1, 33.8],
            [44.4, 30.2],
          ],
        ],
      },
    ],
  },
];

interface LocalEventSeed {
  id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string;
  event_type: "battle" | "treaty" | "foundation" | "reform" | "discovery" | "crisis";
  summary: string;
  detail_md: string;
  importance_level: number;
  lon: number;
  lat: number;
  state_ids: string[];
}

const LOCAL_EVENTS: LocalEventSeed[] = [
  {
    id: "evt-kosedag",
    title: "Kösedağ Muharebesi",
    slug: "kosedag-muharebesi",
    event_year: 1243,
    event_date_label: "26 Haziran 1243",
    event_type: "battle",
    summary: "Anadolu Selçuklu Devleti'nin Moğol İlhanlılara yenilmesiyle Anadolu'da beylikler dönemi başladı.",
    detail_md: "<p>Sivas yakınlarındaki Kösedağ'da yapılan savaş, Anadolu'daki merkezi Selçuklu otoritesini sarstı.</p>",
    importance_level: 5,
    lon: 37.85,
    lat: 40.15,
    state_ids: ["state-selcuklu", "state-ilhanli"],
  },
  {
    id: "evt-trabzon-kurulus",
    title: "Trabzon Rum Devleti'nin Kuruluşu",
    slug: "trabzon-rum-kurulusu",
    event_year: 1204,
    event_date_label: "1204",
    event_type: "foundation",
    summary: "IV. Haçlı Seferi sonrasında Komnenos hanedanı Doğu Karadeniz'de Trabzon Rum İmparatorluğu'nu kurdu.",
    detail_md: "<p>Karadeniz ticaret yollarının kesişiminde 1461'e kadar varlığını sürdürdü.</p>",
    importance_level: 4,
    lon: 39.72,
    lat: 41.0,
    state_ids: ["state-trabzon-rum", "state-bizans"],
  },
  {
    id: "evt-karaman-ferman",
    title: "Karamanoğlu Mehmed Bey'in Türkçe Fermanı",
    slug: "karaman-turkce-fermani",
    event_year: 1277,
    event_date_label: "13 Mayıs 1277",
    event_type: "reform",
    summary: "Karamanoğlu Mehmed Bey Konya'da Türkçeyi devlet ve divan dili ilan etti.",
    detail_md: "<p>Anadolu'da Türkçe kültür ve devlet dilinin kurumsallaşmasında dönüm noktası oldu.</p>",
    importance_level: 4,
    lon: 32.49,
    lat: 37.87,
    state_ids: ["state-karaman", "state-selcuklu"],
  },
  {
    id: "evt-osmanli-kurulus",
    title: "Osmanlı Beyliği'nin Kuruluşu",
    slug: "osmanli-kurulusu",
    event_year: 1299,
    event_date_label: "1299",
    event_type: "foundation",
    summary: "Osman Gazi'nin Söğüt merkezli beyliği bağımsız siyasi güç olarak tarih sahnesine çıktı.",
    detail_md: "<p>Bitinya sınırındaki uç beyliği, Germiyan ve diğer Anadolu beylikleriyle etkileşim içinde büyüdü.</p>",
    importance_level: 5,
    lon: 30.18,
    lat: 40.02,
    state_ids: ["state-osmanli", "state-germiyan", "state-candar"],
  },
  {
    id: "evt-ege-denizcilik",
    title: "Ege Beyliklerinin Denizcilik Açılımı",
    slug: "ege-beylikleri-denizcilik",
    event_year: 1334,
    event_date_label: "1334",
    event_type: "discovery",
    summary: "Aydınoğulları, Saruhanoğulları ve Menteşeoğulları Ege Denizi'nde ortak deniz gücü oluşturdu.",
    detail_md: "<p>Gazi Umur Bey öncülüğündeki donanmalar Ege ve Balkan kıyılarına seferler düzenledi.</p>",
    importance_level: 4,
    lon: 27.14,
    lat: 38.42,
    state_ids: ["state-aydin", "state-saruhan", "state-mentese"],
  },
  {
    id: "evt-kosova1",
    title: "I. Kosova Muharebesi",
    slug: "birinci-kosova-muharebesi",
    event_year: 1389,
    event_date_label: "15 Haziran 1389",
    event_type: "battle",
    summary: "Osmanlı Devleti'nin Balkanlar'daki hakimiyetini kalıcı hale getiren zafer.",
    detail_md: "<p>I. Murad komutasındaki Osmanlı ordusu Balkan ittifakını mağlup etti.</p>",
    importance_level: 4,
    lon: 21.12,
    lat: 42.68,
    state_ids: ["state-osmanli"],
  },
  {
    id: "evt-fetih",
    title: "İstanbul'un Fethi",
    slug: "istanbulun-fethi",
    event_year: 1453,
    event_date_label: "29 Mayıs 1453",
    event_type: "battle",
    summary: "II. Mehmed'in Konstantinopolis'i fethederek Bizans'a son vermesi ve Osmanlı'yı imparatorluk çağına taşıması.",
    detail_md: "<p>53 günlük kuşatma sonunda surlar aşıldı ve İstanbul Osmanlı Devleti'nin başkenti oldu.</p>",
    importance_level: 5,
    lon: 28.97,
    lat: 41.01,
    state_ids: ["state-osmanli", "state-bizans"],
  },
  {
    id: "evt-otlukbeli",
    title: "Otlukbeli Muharebesi",
    slug: "otlukbeli-muharebesi",
    event_year: 1473,
    event_date_label: "11 Ağustos 1473",
    event_type: "battle",
    summary: "Fatih Sultan Mehmed'in Akkoyunlu hükümdarı Uzun Hasan'ı yenerek Doğu Anadolu güvenliğini sağlaması.",
    detail_md: "<p>Osmanlı ateşli silah üstünlüğü Akkoyunlu gücünü kırdı.</p>",
    importance_level: 5,
    lon: 40.02,
    lat: 39.97,
    state_ids: ["state-osmanli", "state-akkoyunlu", "state-trabzon-rum"],
  },
  {
    id: "evt-turnadag",
    title: "Turnadağ Muharebesi",
    slug: "turnadag-muharebesi",
    event_year: 1515,
    event_date_label: "12 Haziran 1515",
    event_type: "battle",
    summary: "Dulkadiroğulları Beyliği'nin Osmanlı'ya katılmasıyla Anadolu Türk siyasi birliğinin tamamlanması.",
    detail_md: "<p>Çukurova'daki Ramazanoğulları da Osmanlı himayesine girerek Mısır Seferi'nin yolu açıldı.</p>",
    importance_level: 4,
    lon: 36.93,
    lat: 37.98,
    state_ids: ["state-osmanli", "state-dulkadir", "state-ramazan"],
  },
  {
    id: "evt-ridaniye",
    title: "Ridaniye Muharebesi",
    slug: "ridaniye-muharebesi",
    event_year: 1517,
    event_date_label: "22 Ocak 1517",
    event_type: "battle",
    summary: "Yavuz Sultan Selim'in Memlük Sultanlığı'na son vererek Mısır ve Hicaz'ı Osmanlı'ya katması.",
    detail_md: "<p>Baharat Yolu'nun kontrolü ve halifelik makamı Osmanlı'ya geçti.</p>",
    importance_level: 5,
    lon: 31.26,
    lat: 30.08,
    state_ids: ["state-osmanli", "state-memluk", "state-safevi"],
  },
  {
    id: "evt-mohac",
    title: "Mohaç Meydan Muharebesi",
    slug: "mohac-meydan-muharebesi",
    event_year: 1526,
    event_date_label: "29 Ağustos 1526",
    event_type: "battle",
    summary: "Kanuni Sultan Süleyman'ın Orta Avrupa'da Osmanlı üstünlüğünü tesis ettiği zafer.",
    detail_md: "<p>Macaristan Krallığı ordusu iki saat içinde yenilgiye uğratıldı.</p>",
    importance_level: 5,
    lon: 18.68,
    lat: 45.94,
    state_ids: ["state-osmanli"],
  },
  {
    id: "evt-viyana2",
    title: "II. Viyana Kuşatması",
    slug: "ikinci-viyana-kusatmasi",
    event_year: 1683,
    event_date_label: "1683",
    event_type: "crisis",
    summary: "Osmanlı'nın Avrupa'daki ilerleyişinin durduğu ve Kutsal İttifak savaşlarının başladığı dönüm noktası.",
    detail_md: "<p>Kuşatmanın başarısız olmasıyla Orta Avrupa'da geri çekilme süreci başladı.</p>",
    importance_level: 5,
    lon: 16.37,
    lat: 48.21,
    state_ids: ["state-osmanli"],
  },
  {
    id: "evt-karlofca",
    title: "Karlofça Antlaşması",
    slug: "karlofca-antlasmasi",
    event_year: 1699,
    event_date_label: "26 Ocak 1699",
    event_type: "treaty",
    summary: "Osmanlı Devleti'nin Orta Avrupa'da büyük çaplı toprak kaybı yaşadığı ilk antlaşma.",
    detail_md: "<p>Kutsal İttifak devletleriyle imzalanan antlaşma, Osmanlı diplomasisinde yeni bir dönem başlattı.</p>",
    importance_level: 5,
    lon: 19.93,
    lat: 45.2,
    state_ids: ["state-osmanli"],
  },
];

const LOCAL_CAUSE_EDGES: CauseEffectEdge[] = [
  {
    id: "ce-1",
    cause_event_id: "evt-kosedag",
    effect_event_id: "evt-karaman-ferman",
    relation_type: "structural",
    explanation: "Kösedağ yenilgisi sonrası Selçuklu otoritesi sarsılınca Karamanoğulları Konya'da bağımsız hamle yaptı.",
    strength: 5,
  },
  {
    id: "ce-2",
    cause_event_id: "evt-kosedag",
    effect_event_id: "evt-osmanli-kurulus",
    relation_type: "structural",
    explanation: "İlhanlı baskısı ve merkezi otorite boşluğu, Batı Anadolu'da Osmanlı, Germiyan ve Candaroğulları beyliklerinin kuruluşunu hızlandırdı.",
    strength: 5,
  },
  {
    id: "ce-3",
    cause_event_id: "evt-osmanli-kurulus",
    effect_event_id: "evt-ege-denizcilik",
    relation_type: "direct",
    explanation: "Batı Anadolu uç beyliklerinin güçlenmesiyle Aydın, Saruhan ve Menteşe beylikleri Ege denizciliğine yöneldi.",
    strength: 4,
  },
  {
    id: "ce-4",
    cause_event_id: "evt-osmanli-kurulus",
    effect_event_id: "evt-kosova1",
    relation_type: "direct",
    explanation: "Bitinya ve Rumeli'de güçlenen Osmanlı Beyliği, Balkanlar'a yerleşerek I. Kosova Zaferi'ne ulaştı.",
    strength: 4,
  },
  {
    id: "ce-5",
    cause_event_id: "evt-kosova1",
    effect_event_id: "evt-fetih",
    relation_type: "trigger",
    explanation: "Balkanlar'daki üstünlük Bizans'ı kuşatma altına alarak İstanbul'un fethinin stratejik zeminini hazırladı.",
    strength: 5,
  },
  {
    id: "ce-6",
    cause_event_id: "evt-fetih",
    effect_event_id: "evt-otlukbeli",
    relation_type: "consequence",
    explanation: "İstanbul ve Trabzon'un fethi sonrası Doğu Anadolu'da Akkoyunlularla sınır komşusu olan Osmanlı, Otlukbeli'nde hakimiyet kurdu.",
    strength: 5,
  },
  {
    id: "ce-7",
    cause_event_id: "evt-otlukbeli",
    effect_event_id: "evt-turnadag",
    relation_type: "direct",
    explanation: "Doğu Anadolu'daki güç dengesi Osmanlı lehine dönünce Dulkadiroğulları ve Ramazanoğulları Osmanlı birliğine katıldı.",
    strength: 4,
  },
  {
    id: "ce-8",
    cause_event_id: "evt-turnadag",
    effect_event_id: "evt-ridaniye",
    relation_type: "trigger",
    explanation: "Anadolu siyasi birliğinin sağlanması, Yavuz Sultan Selim'in Memlükler üzerine Ridaniye Seferi'ni mümkün kıldı.",
    strength: 5,
  },
  {
    id: "ce-9",
    cause_event_id: "evt-fetih",
    effect_event_id: "evt-mohac",
    relation_type: "direct",
    explanation: "Merkezi imparatorluk ordusu ve topçu gücü Orta Avrupa'da Mohaç Zaferi'ni mümkün kıldı.",
    strength: 4,
  },
  {
    id: "ce-10",
    cause_event_id: "evt-viyana2",
    effect_event_id: "evt-karlofca",
    relation_type: "direct",
    explanation: "1683 Viyana bozgununun ardından kurulan Kutsal İttifak, 1699 Karlofça Antlaşması'na yol açtı.",
    strength: 5,
  },
];

const LOCAL_STORY_MAPS: StoryMapDetailResponse[] = [
  {
    id: "sm-fetih-1453",
    title: "Fetih Yolu: 1453",
    slug: "fetih-yolu-1453",
    subtitle: "Boğazkesen'den İmparatorluk Başkentine Adım Adım Kuşatma",
    era_label: "1451–1453",
    estimated_minutes: 6,
    steps: [
      {
        id: "step-1",
        step_order: 1,
        target_year: 1452,
        title: "Boğazkesen (Rumeli) Hisarı",
        narration_md:
          "II. Mehmed, Karadeniz'den Bizans'a gelebilecek yardımları kesmek amacıyla 1452 yılında **Rumeli Hisarı**'nı inşa ettirdi.",
        focus_state_id: "state-osmanli",
        focus_event_id: null,
        camera_bbox_json: { west: 28.5, south: 40.8, east: 29.5, north: 41.3 },
      },
      {
        id: "step-2",
        step_order: 2,
        target_year: 1453,
        title: "29 Mayıs 1453: İstanbul'un Fethi",
        narration_md:
          "Şahi topları ve donanmanın Haliç'e indirilmesiyle **Konstantinopolis** fethedildi; şehir Osmanlı Devleti'nin yeni başkenti oldu.",
        focus_state_id: "state-osmanli",
        focus_event_id: "evt-fetih",
        camera_bbox_json: { west: 28.4, south: 40.7, east: 29.6, north: 41.35 },
      },
    ],
  },
  {
    id: "sm-cihan-devleti",
    title: "Kuruluştan Cihan Devletine",
    slug: "kurulustan-cihan-devletine",
    subtitle: "Söğüt'ten Mohaç'a Uzanan Büyük Dönüşüm (1299–1526)",
    era_label: "1299–1526",
    estimated_minutes: 8,
    steps: [
      {
        id: "step-c1",
        step_order: 1,
        target_year: 1299,
        title: "Söğüt'te Uç Beyliği",
        narration_md:
          "1299'da **Osman Gazi** liderliğinde kurulan beylik, gaza ve iskan politikasıyla Marmara çevresinde büyümeye başladı.",
        focus_state_id: "state-osmanli",
        focus_event_id: "evt-osmanli-kurulus",
        camera_bbox_json: { west: 27.0, south: 39.0, east: 32.0, north: 41.5 },
      },
      {
        id: "step-c2",
        step_order: 2,
        target_year: 1517,
        title: "Ridaniye ve Doğu Akdeniz Hakimiyeti",
        narration_md:
          "1517'de **Yavuz Sultan Selim**, Memlük Sultanlığı'na son vererek Mısır, Suriye ve Kutsal Toprakları Osmanlı'ya kattı.",
        focus_state_id: "state-osmanli",
        focus_event_id: "evt-ridaniye",
        camera_bbox_json: { west: 27.0, south: 26.0, east: 39.0, north: 37.5 },
      },
      {
        id: "step-c3",
        step_order: 3,
        target_year: 1526,
        title: "Mohaç Zaferi ve Orta Avrupa",
        narration_md:
          "1526'da **Kanuni Sultan Süleyman**, Mohaç Meydan Muharebesi ile Orta Avrupa'da Osmanlı üstünlüğünü kurdu.",
        focus_state_id: "state-osmanli",
        focus_event_id: "evt-mohac",
        camera_bbox_json: { west: 16.0, south: 42.0, east: 25.0, north: 48.0 },
      },
    ],
  },
];

interface LocalQuizQuestionInternal extends QuizQuestionPublic {
  explanation: string;
  correctOptionId?: string;
  correctOrder?: string[];
  correctCoords?: { lat: number; lng: number; toleranceKm: number };
  correctPairs?: Array<{ causeId: string; effectId: string }>;
}

const LOCAL_QUIZ_QUESTIONS: LocalQuizQuestionInternal[] = [
  {
    id: "lq-1",
    prompt_text: "1453 yılında İstanbul'u fethederek Bizans İmparatorluğu'na son veren Osmanlı padişahı kimdir?",
    question_type: "mcq",
    year_from: 1451,
    year_to: 1481,
    state_id: "state-osmanli",
    event_id: "evt-fetih",
    difficulty: "easy",
    options: [
      { id: "lq1-a", option_text: "II. Mehmed (Fatih)", pair_role: null },
      { id: "lq1-b", option_text: "I. Murad", pair_role: null },
      { id: "lq1-c", option_text: "Yıldırım Bayezid", pair_role: null },
      { id: "lq1-d", option_text: "I. Süleyman", pair_role: null },
    ],
    correctOptionId: "lq1-a",
    explanation: "II. Mehmed, 29 Mayıs 1453 tarihinde İstanbul'u fethederek Osmanlı'yı imparatorluk çağına taşımıştır.",
  },
  {
    id: "lq-2",
    prompt_text: "1526 yılında Kanuni Sultan Süleyman'ın zafer kazandığı Mohaç ovasının bulunduğu konumu haritada işaretleyin.",
    question_type: "map_click",
    year_from: 1520,
    year_to: 1566,
    state_id: "state-osmanli",
    event_id: "evt-mohac",
    difficulty: "medium",
    options: [],
    correctCoords: { lat: 45.94, lng: 18.68, toleranceKm: 320 },
    explanation: "Mohaç Meydan Muharebesi, Macaristan'ın güneyinde Tuna Nehri kıyısındaki Mohaç ovasında (45.94°K, 18.68°D) gerçekleşmiştir.",
  },
  {
    id: "lq-3",
    prompt_text: "Aşağıdaki tarihsel olayları kronolojik olarak eskiden yeniye doğru sıralayın.",
    question_type: "chronology",
    year_from: 1243,
    year_to: 1517,
    state_id: "state-osmanli",
    event_id: null,
    difficulty: "medium",
    options: [
      { id: "lq3-b", option_text: "İstanbul'un Fethi (1453)", pair_role: null },
      { id: "lq3-a", option_text: "Kösedağ Muharebesi (1243)", pair_role: null },
      { id: "lq3-c", option_text: "Ridaniye Muharebesi (1517)", pair_role: null },
    ],
    correctOrder: ["lq3-a", "lq3-b", "lq3-c"],
    explanation: "Doğru kronolojik sıra: Kösedağ Muharebesi (1243) → İstanbul'un Fethi (1453) → Ridaniye Muharebesi (1517).",
  },
  {
    id: "lq-4",
    prompt_text: "Neden ve sonuç olaylarını tarihsel bağlantısına göre eşleştirin.",
    question_type: "cause_effect_match",
    year_from: 1243,
    year_to: 1699,
    state_id: "state-osmanli",
    event_id: null,
    difficulty: "medium",
    options: [
      { id: "ce-c1", option_text: "1243 Kösedağ Muharebesi", pair_role: "cause" },
      { id: "ce-c2", option_text: "1683 II. Viyana Kuşatması", pair_role: "cause" },
      { id: "ce-e1", option_text: "Anadolu Beyliklerinin Kurulması", pair_role: "effect" },
      { id: "ce-e2", option_text: "1699 Karlofça Antlaşması", pair_role: "effect" },
    ],
    correctPairs: [
      { causeId: "ce-c1", effectId: "ce-e1" },
      { causeId: "ce-c2", effectId: "ce-e2" },
    ],
    explanation: "Kösedağ yenilgisi Anadolu Beylikleri dönemini başlatmış, II. Viyana bozgunu ise Karlofça Antlaşması'na giden süreci tetiklemiştir.",
  },
];

const activeQuizSessions = new Map<
  string,
  {
    questions: LocalQuizQuestionInternal[];
    answered: number;
    correct: number;
    startedAt: number;
  }
>();

function buildSnapshotForYear(year: number, zoom = 5, includeRoutes = true): MapGeoJSONFeatureCollection {
  const features: MapGeoJSONFeature[] = [];
  let stateCount = 0;
  let eventCount = 0;
  let routeCount = 0;

  for (const st of LOCAL_STATES) {
    const border = st.borders.find((b) => year >= b.from && year <= b.to);
    if (border) {
      stateCount += 1;
      features.push({
        type: "Feature",
        id: `border-${st.id}-${border.from}`,
        geometry: {
          type: "Polygon",
          coordinates: border.coordinates,
        },
        properties: {
          feature_kind: "border",
          border_id: `border-${st.id}-${border.from}`,
          state_id: st.id,
          state_name: st.name,
          state_slug: st.slug,
          color_hex: st.color_hex,
          capital_name: st.capital_name,
          region_tag: st.region_tag,
          area_km2: border.area_km2,
          valid_from_year: border.from,
          valid_to_year: border.to,
        },
      });
    }
  }

  for (const ev of LOCAL_EVENTS) {
    if (Math.abs(ev.event_year - year) <= 25) {
      eventCount += 1;
      features.push({
        type: "Feature",
        id: ev.id,
        geometry: {
          type: "Point",
          coordinates: [ev.lon, ev.lat],
        },
        properties: {
          feature_kind: "event",
          event_id: ev.id,
          title: ev.title,
          slug: ev.slug,
          event_year: ev.event_year,
          event_date_label: ev.event_date_label,
          event_type: ev.event_type,
          summary: ev.summary,
          importance_level: ev.importance_level,
        },
      });
    }
  }

  if (includeRoutes && year >= 1200 && year <= 1700) {
    routeCount = 1;
    features.push({
      type: "Feature",
      id: "route-ipek-yolu",
      geometry: {
        type: "LineString",
        coordinates: [
          [44.3, 38.5],
          [41.2, 39.9],
          [37.0, 39.7],
          [32.5, 37.9],
          [30.1, 39.8],
          [28.97, 41.01],
        ],
      },
      properties: {
        feature_kind: "route",
        route_id: "route-ipek-yolu",
        name: "Anadolu İpek Yolu Hattı",
        route_type: "trade",
        color_hex: "#9A6B2F",
        state_id: null,
        summary: "Tebriz–Erzurum–Sivas–Konya–İstanbul eksenindeki ana kervan ticaret hattı.",
        valid_from_year: 1200,
        valid_to_year: 1700,
      },
    });
  }

  return {
    type: "FeatureCollection",
    features,
    metadata: {
      year,
      zoom,
      tolerance: zoom <= 4 ? 0.08 : zoom <= 6 ? 0.04 : 0.01,
      include_routes: includeRoutes,
      counts: {
        borders: stateCount,
        routes: routeCount,
        events: eventCount,
      },
    },
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function resolveLocalFallback(
  path: string,
  method: string,
  body?: unknown,
): unknown | undefined {
  const cleanMethod = method.toUpperCase();
  const [pathname, queryString = ""] = path.split("?");
  const params = new URLSearchParams(queryString);

  if (cleanMethod === "GET" && pathname === "/timeline/markers") {
    const res: TimelineMarkersResponse = {
      min_year: 1200,
      max_year: 1700,
      markers: LOCAL_EVENTS.map((ev) => ({
        year: ev.event_year,
        label: ev.title,
        event_slug: ev.slug,
        importance_level: ev.importance_level,
      })),
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname === "/map/snapshot") {
    const year = Number(params.get("year") ?? "1453") || 1453;
    const zoom = Number(params.get("zoom") ?? "5") || 5;
    const includeRoutes = params.get("include_routes") !== "false";
    return buildSnapshotForYear(year, zoom, includeRoutes);
  }

  if (cleanMethod === "GET" && pathname === "/map/compare") {
    const yearA = Number(params.get("year_a") ?? "1299") || 1299;
    const yearB = Number(params.get("year_b") ?? "1453") || 1453;
    const zoom = Number(params.get("zoom") ?? "5") || 5;
    const layerA = buildSnapshotForYear(yearA, zoom, false);
    const layerB = buildSnapshotForYear(yearB, zoom, false);
    const statesA = new Set(
      layerA.features
        .filter((f) => f.properties.feature_kind === "border")
        .map((f) => (f.properties as { state_name: string }).state_name),
    );
    const statesB = new Set(
      layerB.features
        .filter((f) => f.properties.feature_kind === "border")
        .map((f) => (f.properties as { state_name: string }).state_name),
    );
    const res: MapCompareResponse = {
      year_a: yearA,
      year_b: yearB,
      zoom,
      layer_a: layerA,
      layer_b: layerB,
      summary: {
        newly_founded: [...statesB].filter((n) => !statesA.has(n)),
        dissolved: [...statesA].filter((n) => !statesB.has(n)),
        persisting: [...statesB].filter((n) => statesA.has(n)),
        total_area_a_km2: 665000,
        total_area_b_km2: 1924000,
        total_area_diff_km2: 1259000,
        state_changes: [],
      },
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname.startsWith("/states/")) {
    const identifier = decodeURIComponent(pathname.replace("/states/", ""));
    const yearParam = params.get("year");
    const targetYear = yearParam ? Number(yearParam) : undefined;
    const found =
      LOCAL_STATES.find((s) => s.slug === identifier || s.id === identifier) ?? LOCAL_STATES[12];
    const activeRuler =
      targetYear !== undefined
        ? (found.rulers.find(
            (r) => targetYear >= r.reign_start_year && targetYear <= r.reign_end_year,
          ) ?? found.rulers[0] ?? null)
        : (found.rulers[0] ?? null);
    const res: StateDetailResponse = {
      id: found.id,
      name: found.name,
      slug: found.slug,
      short_summary: found.short_summary,
      full_description: found.full_description,
      capital_name: found.capital_name,
      founding_year: found.founding_year,
      dissolution_year: found.dissolution_year,
      color_hex: found.color_hex,
      region_tag: found.region_tag,
      queried_year: targetYear ?? null,
      active_ruler: activeRuler,
      rulers: found.rulers,
      events: LOCAL_EVENTS.filter((e) => e.state_ids.includes(found.id)).map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        event_year: e.event_year,
        event_date_label: e.event_date_label,
        event_type: e.event_type,
        importance_level: e.importance_level,
        involvement_role: "participant",
      })),
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname.startsWith("/events/")) {
    const identifier = decodeURIComponent(pathname.replace("/events/", ""));
    const ev = LOCAL_EVENTS.find((e) => e.slug === identifier || e.id === identifier) ?? LOCAL_EVENTS[6];
    const res: EventDetailResponse = {
      id: ev.id,
      title: ev.title,
      slug: ev.slug,
      event_year: ev.event_year,
      event_date_label: ev.event_date_label,
      event_type: ev.event_type,
      summary: ev.summary,
      detail_md: ev.detail_md,
      importance_level: ev.importance_level,
      lon: ev.lon,
      lat: ev.lat,
      participants: ev.state_ids.map((sid) => {
        const st = LOCAL_STATES.find((s) => s.id === sid);
        return {
          state_id: sid,
          state_name: st?.name ?? "Osmanlı Devleti",
          state_slug: st?.slug ?? "osmanli-devleti",
          color_hex: st?.color_hex ?? "#8B2635",
          involvement_role: "participant",
        };
      }),
      causes: LOCAL_CAUSE_EDGES.filter((c) => c.effect_event_id === ev.id).map((c) => {
        const src = LOCAL_EVENTS.find((x) => x.id === c.cause_event_id)!;
        return {
          event_id: src.id,
          event_title: src.title,
          event_slug: src.slug,
          event_year: src.event_year,
          relation_type: c.relation_type,
          explanation: c.explanation,
          strength: c.strength,
        };
      }),
      effects: LOCAL_CAUSE_EDGES.filter((c) => c.cause_event_id === ev.id).map((c) => {
        const dst = LOCAL_EVENTS.find((x) => x.id === c.effect_event_id)!;
        return {
          event_id: dst.id,
          event_title: dst.title,
          event_slug: dst.slug,
          event_year: dst.event_year,
          relation_type: c.relation_type,
          explanation: c.explanation,
          strength: c.strength,
        };
      }),
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname === "/search") {
    const q = (params.get("q") ?? "").trim().toLocaleLowerCase("tr-TR");
    const results: SearchResultItem[] = [];
    for (const st of LOCAL_STATES) {
      if (!q || st.name.toLocaleLowerCase("tr-TR").includes(q)) {
        results.push({
          entity_type: "state",
          id: st.id,
          title: st.name,
          slug: st.slug,
          subtitle: st.short_summary,
          year: st.founding_year,
          score: 0.95,
        });
      }
    }
    for (const ev of LOCAL_EVENTS) {
      if (!q || ev.title.toLocaleLowerCase("tr-TR").includes(q)) {
        results.push({
          entity_type: "event",
          id: ev.id,
          title: ev.title,
          slug: ev.slug,
          subtitle: ev.summary,
          year: ev.event_year,
          score: 0.9,
        });
      }
    }
    const res: SearchResponse = {
      query: q,
      total: results.length,
      results: results.slice(0, 15),
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname === "/cause-effects") {
    const yearFrom = Number(params.get("year_from") ?? "1200");
    const yearTo = Number(params.get("year_to") ?? "1700");
    const stateId = params.get("state_id");
    const eventType = params.get("event_type");
    const relationType = params.get("relation_type");

    const nodes: CauseEffectNode[] = LOCAL_EVENTS.filter((e) => {
      if (e.event_year < yearFrom || e.event_year > yearTo) return false;
      if (stateId && !e.state_ids.includes(stateId)) return false;
      if (eventType && e.event_type !== eventType) return false;
      return true;
    }).map((e) => ({
      id: e.id,
      title: e.title,
      slug: e.slug,
      event_year: e.event_year,
      event_date_label: e.event_date_label,
      event_type: e.event_type,
      summary: e.summary,
      importance_level: e.importance_level,
      state_ids: e.state_ids,
    }));

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = LOCAL_CAUSE_EDGES.filter((edge) => {
      if (!nodeIds.has(edge.cause_event_id) || !nodeIds.has(edge.effect_event_id)) return false;
      if (relationType && edge.relation_type !== relationType) return false;
      return true;
    });

    const res: CauseEffectGraphResponse = {
      nodes,
      edges,
      total_nodes: nodes.length,
      total_edges: edges.length,
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname.startsWith("/cause-effects/chain/")) {
    const rootId = decodeURIComponent(pathname.replace("/cause-effects/chain/", ""));
    const depth = Number(params.get("depth") ?? "2");
    const relatedEdges = LOCAL_CAUSE_EDGES.filter(
      (e) => e.cause_event_id === rootId || e.effect_event_id === rootId,
    );
    const involvedIds = new Set<string>([rootId]);
    for (const e of relatedEdges) {
      involvedIds.add(e.cause_event_id);
      involvedIds.add(e.effect_event_id);
    }
    const chainNodes = LOCAL_EVENTS.filter((ev) => involvedIds.has(ev.id)).map((ev) => ({
      id: ev.id,
      title: ev.title,
      slug: ev.slug,
      event_year: ev.event_year,
      event_date_label: ev.event_date_label,
      event_type: ev.event_type,
      summary: ev.summary,
      importance_level: ev.importance_level,
      state_ids: ev.state_ids,
      depth: ev.id === rootId ? 0 : 1,
      direction:
        ev.id === rootId
          ? ("root" as const)
          : relatedEdges.some((ed) => ed.cause_event_id === ev.id && ed.effect_event_id === rootId)
            ? ("cause" as const)
            : ("effect" as const),
    }));
    const res: CauseEffectChainResponse = {
      root_event_id: rootId,
      max_depth: depth,
      nodes: chainNodes,
      edges: relatedEdges,
      total_nodes: chainNodes.length,
      total_edges: relatedEdges.length,
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname === "/story-maps") {
    const res: StoryMapListResponse = {
      items: LOCAL_STORY_MAPS.map((sm) => ({
        id: sm.id,
        title: sm.title,
        slug: sm.slug,
        subtitle: sm.subtitle,
        era_label: sm.era_label,
        estimated_minutes: sm.estimated_minutes,
        step_count: sm.steps.length,
      })),
      total: LOCAL_STORY_MAPS.length,
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname.startsWith("/story-maps/")) {
    const slug = decodeURIComponent(pathname.replace("/story-maps/", ""));
    return LOCAL_STORY_MAPS.find((s) => s.slug === slug) ?? LOCAL_STORY_MAPS[0];
  }

  if (cleanMethod === "POST" && pathname === "/quizzes/sessions") {
    const payload = (body as QuizSessionCreatePayload | undefined) ?? {};
    const requestedTypes = payload.question_types;
    let filtered = LOCAL_QUIZ_QUESTIONS.filter((q) => {
      if (requestedTypes && requestedTypes.length > 0 && !requestedTypes.includes(q.question_type)) {
        return false;
      }
      if (payload.difficulty && q.difficulty !== payload.difficulty) return false;
      return true;
    });
    if (filtered.length === 0) {
      filtered = [...LOCAL_QUIZ_QUESTIONS];
    }
    const count = payload.count ?? 4;
    const selected = filtered.slice(0, count);
    const sessionId = `local-quiz-${Date.now()}`;
    activeQuizSessions.set(sessionId, {
      questions: selected,
      answered: 0,
      correct: 0,
      startedAt: Date.now(),
    });
    const res: QuizSessionStartResponse = {
      session_id: sessionId,
      mode: payload.mode ?? "standard",
      assignment_id: null,
      assignment_title: null,
      total_questions: selected.length,
      questions: selected.map((q) => ({
        id: q.id,
        prompt_text: q.prompt_text,
        question_type: q.question_type,
        year_from: q.year_from,
        year_to: q.year_to,
        state_id: q.state_id,
        event_id: q.event_id,
        difficulty: q.difficulty,
        options: q.options,
      })),
      created_at: new Date().toISOString(),
    };
    return res;
  }

  if (cleanMethod === "POST" && /^\/quizzes\/sessions\/[^/]+\/answer$/.test(pathname)) {
    const sessionId = pathname.split("/")[3] ?? "";
    const payload = body as QuizAnswerSubmitPayload;
    const session = activeQuizSessions.get(sessionId);
    const question =
      LOCAL_QUIZ_QUESTIONS.find((q) => q.id === payload.question_id) ?? LOCAL_QUIZ_QUESTIONS[0];

    let isCorrect = false;
    let distanceKm: number | null = null;
    let toleranceKm: number | null = null;
    let focusCoords: { lat: number; lng: number } | null = { lat: 41.01, lng: 28.97 };
    let correctOptionIds: string[] = [];

    if (question.question_type === "mcq") {
      correctOptionIds = question.correctOptionId ? [question.correctOptionId] : [];
      isCorrect = payload.selected_option_id === question.correctOptionId;
    } else if (question.question_type === "map_click" && question.correctCoords) {
      toleranceKm = question.correctCoords.toleranceKm;
      focusCoords = { lat: question.correctCoords.lat, lng: question.correctCoords.lng };
      if (payload.clicked_lat != null && payload.clicked_lng != null) {
        distanceKm = haversineKm(
          payload.clicked_lat,
          payload.clicked_lng,
          question.correctCoords.lat,
          question.correctCoords.lng,
        );
        isCorrect = distanceKm <= toleranceKm;
      }
    } else if (question.question_type === "chronology" && question.correctOrder) {
      correctOptionIds = question.correctOrder;
      isCorrect =
        Array.isArray(payload.ordered_option_ids) &&
        payload.ordered_option_ids.length === question.correctOrder.length &&
        payload.ordered_option_ids.every((id, idx) => id === question.correctOrder?.[idx]);
    } else if (question.question_type === "cause_effect_match" && question.correctPairs) {
      isCorrect =
        Array.isArray(payload.matched_pairs) &&
        payload.matched_pairs.length === question.correctPairs.length &&
        question.correctPairs.every((cp) =>
          payload.matched_pairs?.some(
            (mp) => mp.cause_option_id === cp.causeId && mp.effect_option_id === cp.effectId,
          ),
        );
    }

    if (session) {
      session.answered += 1;
      if (isCorrect) session.correct += 1;
    }

    const res: QuizAnswerFeedbackResponse = {
      answer_id: `local-ans-${Date.now()}`,
      session_id: sessionId,
      question_id: question.id,
      question_type: question.question_type,
      is_correct: isCorrect,
      explanation: question.explanation,
      option_feedback: null,
      distance_km: distanceKm,
      tolerance_km: toleranceKm,
      focus_coords: focusCoords,
      focus_year: question.year_from,
      state_id: question.state_id,
      event_id: question.event_id,
      correct_option_ids: correctOptionIds,
    };
    return res;
  }

  if (cleanMethod === "POST" && /^\/quizzes\/sessions\/[^/]+\/complete$/.test(pathname)) {
    const sessionId = pathname.split("/")[3] ?? "";
    const session = activeQuizSessions.get(sessionId);
    const total = session?.questions.length ?? 4;
    const answered = session?.answered ?? total;
    const correct = session?.correct ?? 0;
    const durationSeconds = session
      ? Math.max(1, Math.round((Date.now() - session.startedAt) / 1000))
      : 10;
    const res: QuizSessionCompleteResponse = {
      session_id: sessionId,
      total_questions: total,
      answered_count: answered,
      correct_count: correct,
      score_percent: total > 0 ? Math.round((correct / total) * 100) : 0,
      duration_seconds: durationSeconds,
      completed_at: new Date().toISOString(),
    };
    return res;
  }

  if (cleanMethod === "GET" && pathname === "/quizzes/analytics/me") {
    const res: QuizAnalyticsResponse = {
      total_sessions: 1,
      completed_sessions: 1,
      total_answered: 4,
      total_correct: 3,
      overall_accuracy_percent: 75,
      retry_wrong_count: 1,
      centuries: [
        {
          century_label: "1400-1499",
          year_from: 1400,
          year_to: 1499,
          total_answered: 2,
          correct_count: 2,
          accuracy_percent: 100,
          mastery_level: "mastered",
        },
        {
          century_label: "1500-1599",
          year_from: 1500,
          year_to: 1599,
          total_answered: 2,
          correct_count: 1,
          accuracy_percent: 50,
          mastery_level: "developing",
        },
      ],
      weak_centuries: [],
    };
    return res;
  }

  return undefined;
}
