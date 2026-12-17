# 🗺️ KronoHarita

**İnteraktif Zaman Çizelgeli Tarih Atlası ve Dinamik Değerlendirme Sistemi**

**Proje Takımı:** Kızıl Elma  
**Ders Sorumlusu:** Esin Oruç  

---

## 🎯 Projenin Amacı

Tarih öğreniminde olayların zaman ve mekân bağlantısının kurulamaması, basılı atlasların statik kalması ve neden-sonuç ilişkilerinin uzun metinler içinde dağılması sık karşılaşılan sorunlardır.

**KronoHarita**, bu sorunlara çözüm olarak; kullanıcının bir yıl seçerek o döneme ait tarihsel devlet sınırlarını harita üzerinde görebildiği, bir devlete tıklayarak savaş, antlaşma ve neden-sonuç bilgilerine ulaşabildiği ve incelediği tarih aralığına özel sınav çözebildiği web tabanlı bir eğitim platformudur.

İlk sürüm kapsamı **1200–1700 yılları arasında Anadolu, Balkanlar ve yakın çevresi** ile sınırlandırılmış olup sistem mimarisi tüm dünya ve dönemler için genişletilebilir şekilde tasarlanmıştır.

---

## ✨ Temel Özellikler

* **İnteraktif Zaman Çizelgesi:** 1200–1700 yılları arasında yıl seçimi ve dönemler arası sınır değişimini oynatma özelliği.
* **Devlet Bilgi Paneli:** Haritada bir devlete tıklandığında başkent, yönetim biçimi, dönemin hükümdarı ile savaş ve antlaşma listelerinin görüntülenmesi.
* **Neden-Sonuç Matrisi:** Tarihsel olayların *Nedenler*, *Siyasi/Ekonomik Arka Plan* ve *Sonuçlar* şeklinde üç sütunda yapılandırılmış analizi.
* **Dinamik Değerlendirme (Sınav) Modülü:** Seçilen tarih aralığına ve konulara göre metin ve harita tabanlı görsel sorularla sınav oluşturma, anında geri bildirim ve yanlış sorudan haritaya/olaya geri dönme kısayolu.
* **Rol Tabanlı Yönetim Paneli:** Ziyaretçi, Kayıtlı Kullanıcı, Öğretmen (soru önerme) ve Yönetici (içerik ve soru onaylama) rolleri.

---

## 🛠️ Kullanılan Teknolojiler

| Katman | Teknoloji |
| :--- | :--- |
| **Ön Uç (Frontend)** | React.js, HTML, CSS |
| **Harita Motoru** | Leaflet.js (GeoJSON) |
| **Arka Uç (Backend)** | FastAPI (Python) |
| **Veritabanı** | PostgreSQL + PostGIS |
| **Araçlar & Yayın** | Git/GitHub, Docker, Pytest, Figma |

---

## 👥 Ekip Üyeleri ve Görev Dağılımı

| Ad Soyad | Rol | Sorumluluklar |
| :--- | :--- | :--- |
| **Hüseyin Ahmet Altun** | Arka Uç ve Veritabanı Sorumlusu | PostgreSQL/PostGIS tasarımı, FastAPI servisleri, kimlik doğrulama, sınav mantığı, yayına alma |
| **Yasin Efe Demir** | Ön Uç ve Harita Sorumlusu | React arayüzü, Leaflet haritası, zaman çizelgesi, bilgi panelleri, sınav ekranları |
| **Kemal Yılmaz** | İçerik, Tasarım ve Test Sorumlusu | Kaynak araştırması, olay ve soru verisi, mockup düzenleme, basit yönetim formları, testler |
```[cite: 1, 2]
