import { Link } from "react-router-dom";
import { BookOpen, Compass, GitBranch, GraduationCap, Map as MapIcon } from "lucide-react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui";

export function AtlasPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-folio border border-hairline bg-elevated p-6 shadow-plate md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="crimson">Arşiv Kartografyası</Badge>
          <Badge variant="brass" className="font-mono tabular-nums">
            1200 – 1700
          </Badge>
        </div>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-ink-primary md:text-4xl">
          KronoHarita — Zaman Çizelgeli Tarih Atlası
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-secondary leading-relaxed">
          Anadolu, Balkanlar, Yakın Doğu ve Avrupa çevresindeki siyasi sınır değişimlerini,
          hükümdar kronolojilerini, ticaret ve sefer rotalarını tek bir editoryal atlas üzerinde
          inceleyin.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="mb-1 flex items-center gap-2 text-accent-crimson">
              <MapIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider">Mekânsal Atlas</span>
            </div>
            <CardTitle className="text-xl">Zaman Çizelgesi & Kıyaslama</CardTitle>
            <CardDescription>
              İki farklı yılı yan yana kıyaslayın, sınır genişlemelerini ve devlet detaylarını
              harita üzerinde görün.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted tabular-nums">
              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              SRID 4326 · PostGIS
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex items-center gap-2 text-accent-navy">
              <GitBranch className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider">Bağlam & Anlatı</span>
            </div>
            <CardTitle className="text-xl">Neden–Sonuç & StoryMaps</CardTitle>
            <CardDescription>
              Tarihsel olaylar arasındaki yapısal bağları ve adım adım harita anlatılarını takip
              edin.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3 text-xs font-medium">
            <Link to="/neden-sonuc" className="text-accent-navy hover:underline">
              Neden–Sonuç Matrisi
            </Link>
            <Link to="/storymaps" className="inline-flex items-center gap-1 text-accent-navy hover:underline">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              StoryMaps
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex items-center gap-2 text-accent-olive">
              <GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider">Değerlendirme</span>
            </div>
            <CardTitle className="text-xl">Dinamik Quiz Stüdyosu</CardTitle>
            <CardDescription>
              Çoktan seçmeli, harita tıklamalı, kronoloji sıralama ve neden–sonuç eşleştirme
              sorularıyla bilginizi sınayın.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/quiz" className="text-xs font-medium text-accent-crimson hover:underline">
              Quiz Modülüne Geç
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AtlasPage;
