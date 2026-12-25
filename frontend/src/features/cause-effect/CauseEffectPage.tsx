import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Compass,
  Filter,
  GitBranch,
  History,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Skeleton } from "../../components/ui";
import { causeEffectsApi, mapApi } from "../../lib/api";
import { cn } from "../../lib/cn";
import type {
  CauseEffectChainNode,
  CauseEffectEdge,
  CauseEffectNode,
} from "../../types/api";

const EVENT_TYPE_LABELS: Record<string, string> = {
  battle: "Muharebe",
  treaty: "Antlaşma",
  foundation: "Kuruluş",
  reform: "Islahat / Reform",
  discovery: "Keşif",
  crisis: "Kriz / Dönüm Noktası",
};

const RELATION_TYPE_LABELS: Record<string, string> = {
  direct: "Doğrudan Neden",
  structural: "Yapısal Etken",
  trigger: "Tetikleyici",
  consequence: "Doğal Sonuç",
};

const ERA_PRESETS = [
  { id: "all", label: "Tüm Dönemler (1200–1700)", yearFrom: undefined, yearTo: undefined },
  { id: "1200-1350", label: "1200–1350 (Beylikler & Kuruluş)", yearFrom: 1200, yearTo: 1350 },
  { id: "1351-1500", label: "1351–1500 (Yükseliş & Fetih)", yearFrom: 1351, yearTo: 1500 },
  { id: "1501-1600", label: "1501–1600 (Cihan Hakimiyeti)", yearFrom: 1501, yearTo: 1600 },
  { id: "1601-1700", label: "1601–1700 (Dönüşüm & Diplomasi)", yearFrom: 1601, yearTo: 1700 },
] as const;

interface SvgNodePos {
  node: CauseEffectChainNode;
  x: number;
  y: number;
}

function relationStrokeColor(relationType: string): string {
  switch (relationType) {
    case "direct":
      return "var(--accent-crimson)";
    case "trigger":
      return "var(--accent-brass)";
    case "structural":
      return "var(--accent-navy)";
    case "consequence":
      return "var(--accent-olive)";
    default:
      return "var(--text-secondary)";
  }
}

function truncateLabel(text: string, maxLen = 28): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

interface InteractiveChainSvgProps {
  rootNode: CauseEffectChainNode;
  causes: CauseEffectChainNode[];
  effects: CauseEffectChainNode[];
  edges: CauseEffectEdge[];
  onSelectNode: (nodeId: string) => void;
}

function InteractiveChainSvg({
  rootNode,
  causes,
  effects,
  edges,
  onSelectNode,
}: InteractiveChainSvgProps) {
  const layout = useMemo(() => {
    const height = Math.max(280, Math.max(causes.length, effects.length, 1) * 76 + 48);
    const centerY = height / 2;
    const positions = new Map<string, SvgNodePos>();

    const placeColumn = (items: CauseEffectChainNode[], x: number) => {
      const total = items.length;
      if (total === 0) return;
      const step = height / (total + 1);
      items.forEach((node, idx) => {
        positions.set(node.id, { node, x, y: step * (idx + 1) });
      });
    };

    placeColumn(causes, 130);
    positions.set(rootNode.id, { node: rootNode, x: 460, y: centerY });
    placeColumn(effects, 790);

    return { height, positions };
  }, [causes, effects, rootNode]);

  const nodeW = 210;
  const nodeH = 54;

  return (
    <div className="overflow-x-auto rounded-lg border border-hairline bg-canvas/70 p-3">
      <svg
        viewBox={`0 0 920 ${layout.height}`}
        className="min-w-[680px] w-full select-none"
        role="img"
        aria-label={`${rootNode.title} için etkileşimli neden-sonuç zinciri`}
      >
        <defs>
          <marker
            id="ce-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
          </marker>
        </defs>

        {edges.map((edge) => {
          const from = layout.positions.get(edge.cause_event_id);
          const to = layout.positions.get(edge.effect_event_id);
          if (!from || !to) return null;

          const startX = from.x + nodeW / 2;
          const startY = from.y;
          const endX = to.x - nodeW / 2;
          const endY = to.y;
          const midX = (startX + endX) / 2;

          return (
            <g key={edge.id} style={{ color: relationStrokeColor(edge.relation_type) }}>
              <path
                d={`M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={Math.max(1.5, Math.min(3.5, edge.strength * 0.7))}
                strokeOpacity={0.78}
                markerEnd="url(#ce-arrow)"
              />
            </g>
          );
        })}

        {Array.from(layout.positions.values()).map(({ node, x, y }) => {
          const isRoot = node.id === rootNode.id;
          const boxX = x - nodeW / 2;
          const boxY = y - nodeH / 2;

          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNode(node.id);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${node.title} (${node.event_year}) olayını seç`}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x={boxX}
                y={boxY}
                width={nodeW}
                height={nodeH}
                rx={8}
                fill={isRoot ? "var(--accent-crimson)" : "var(--bg-elevated)"}
                stroke={isRoot ? "var(--accent-crimson)" : "var(--border-hairline)"}
                strokeWidth={isRoot ? 2 : 1.25}
              />
              <text
                x={boxX + 12}
                y={boxY + 21}
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fill={isRoot ? "#FBF9F4" : "var(--accent-brass)"}
              >
                {node.event_year} · {EVENT_TYPE_LABELS[node.event_type] ?? node.event_type}
              </text>
              <text
                x={boxX + 12}
                y={boxY + 39}
                fontSize="13"
                fontWeight="600"
                fontFamily="Cormorant Garamond, Georgia, serif"
                fill={isRoot ? "#FBF9F4" : "var(--text-primary)"}
              >
                {truncateLabel(node.title, 26)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CauseEffectPage() {
  const navigate = useNavigate();

  const [eraId, setEraId] = useState<string>("all");
  const [stateId, setStateId] = useState<string>("");
  const [eventType, setEventType] = useState<string>("");
  const [relationType, setRelationType] = useState<string>("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const selectedEra = ERA_PRESETS.find((e) => e.id === eraId) ?? ERA_PRESETS[0];

  // Unfiltered graph once to discover available state IDs for the state filter dropdown
  const baseGraphQuery = useQuery({
    queryKey: ["cause-effects", "base"],
    queryFn: ({ signal }) => causeEffectsApi.getGraph({}, signal),
    staleTime: 10 * 60 * 1000,
  });

  const uniqueStateIds = useMemo(() => {
    const ids = new Set<string>();
    for (const node of baseGraphQuery.data?.nodes ?? []) {
      for (const sid of node.state_ids) {
        ids.add(sid);
      }
    }
    return Array.from(ids);
  }, [baseGraphQuery.data]);

  const stateDetailQueries = useQueries({
    queries: uniqueStateIds.map((id) => ({
      queryKey: ["state-brief", id],
      queryFn: ({ signal }: { signal: AbortSignal }) => mapApi.getStateDetail(id, undefined, signal),
      staleTime: 30 * 60 * 1000,
      retry: false,
    })),
  });

  const stateOptions = useMemo(() => {
    return uniqueStateIds
      .map((id, idx) => ({
        id,
        name: stateDetailQueries[idx]?.data?.name ?? `Devlet (${id.slice(0, 6)})`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [stateDetailQueries, uniqueStateIds]);

  const graphQuery = useQuery({
    queryKey: [
      "cause-effects",
      "graph",
      selectedEra.yearFrom ?? null,
      selectedEra.yearTo ?? null,
      stateId || null,
      eventType || null,
      relationType || null,
    ],
    queryFn: ({ signal }) =>
      causeEffectsApi.getGraph(
        {
          yearFrom: selectedEra.yearFrom,
          yearTo: selectedEra.yearTo,
          stateId: stateId || undefined,
          eventType: eventType || undefined,
          relationType: relationType || undefined,
        },
        signal,
      ),
    staleTime: 2 * 60 * 1000,
  });

  const nodes = useMemo(() => graphQuery.data?.nodes ?? [], [graphQuery.data]);
  const edges = useMemo(() => graphQuery.data?.edges ?? [], [graphQuery.data]);

  const activeEventId = useMemo(() => {
    if (selectedEventId && nodes.some((n) => n.id === selectedEventId)) {
      return selectedEventId;
    }
    return nodes[0]?.id ?? null;
  }, [nodes, selectedEventId]);

  const chainQuery = useQuery({
    queryKey: ["cause-effects", "chain", activeEventId],
    queryFn: ({ signal }) => causeEffectsApi.getChain(activeEventId as string, 2, signal),
    enabled: activeEventId !== null,
    staleTime: 2 * 60 * 1000,
  });

  const { rootNode, causeNodes, effectNodes, chainEdges } = useMemo(() => {
    const chainNodes = chainQuery.data?.nodes ?? [];
    const root = chainNodes.find((n) => n.direction === "root") ?? null;
    const causes = chainNodes
      .filter((n) => n.direction === "cause")
      .sort((a, b) => a.event_year - b.event_year);
    const effects = chainNodes
      .filter((n) => n.direction === "effect")
      .sort((a, b) => a.event_year - b.event_year);
    return {
      rootNode: root,
      causeNodes: causes,
      effectNodes: effects,
      chainEdges: chainQuery.data?.edges ?? [],
    };
  }, [chainQuery.data]);

  const hasActiveFilters = Boolean(eraId !== "all" || stateId || eventType || relationType);

  const resetFilters = () => {
    setEraId("all");
    setStateId("");
    setEventType("");
    setRelationType("");
  };

  const openOnAtlas = (node: Pick<CauseEffectNode, "event_year" | "slug">) => {
    navigate(`/?yil=${node.event_year}&olay=${encodeURIComponent(node.slug)}`);
  };

  const findEdgeExplanation = (nodeId: string, direction: "cause" | "effect"): CauseEffectEdge | undefined => {
    if (!rootNode) return undefined;
    if (direction === "cause") {
      return chainEdges.find((e) => e.cause_event_id === nodeId && e.effect_event_id === rootNode.id)
        ?? chainEdges.find((e) => e.cause_event_id === nodeId);
    }
    return chainEdges.find((e) => e.cause_event_id === rootNode.id && e.effect_event_id === nodeId)
      ?? chainEdges.find((e) => e.effect_event_id === nodeId);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-accent-brass">
            Tarihsel Bağlam &amp; İlişki Analizi
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-primary">
            Neden–Sonuç Matrisi ve İlişki Zinciri
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Tarihsel olaylar arasındaki doğrudan, yapısal ve tetikleyici bağlantıları inceleyin; tek
            tıkla ilgili yılın haritasına atlayın.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-secondary">
          <Badge variant="brass">{nodes.length} Olay</Badge>
          <Badge variant="navy">{edges.length} Bağlantı</Badge>
        </div>
      </div>

      {/* Filtre Çubuğu */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1 text-xs font-medium text-secondary">
            <span className="flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" strokeWidth={1.5} />
              Dönem
            </span>
            <select
              aria-label="Dönem filtresi"
              value={eraId}
              onChange={(e) => setEraId(e.target.value)}
              className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
            >
              {ERA_PRESETS.map((era) => (
                <option key={era.id} value={era.id}>
                  {era.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-secondary">
            <span className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" strokeWidth={1.5} />
              Devlet
            </span>
            <select
              aria-label="Devlet filtresi"
              value={stateId}
              onChange={(e) => setStateId(e.target.value)}
              className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
            >
              <option value="">Tüm Devletler</option>
              {stateOptions.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-secondary">
            <span>Olay Türü</span>
            <select
              aria-label="Olay türü filtresi"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
            >
              <option value="">Tüm Olay Türleri</option>
              {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-secondary">
            <span>İlişki Türü</span>
            <select
              aria-label="İlişki türü filtresi"
              value={relationType}
              onChange={(e) => setRelationType(e.target.value)}
              className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent-brass"
            >
              <option value="">Tüm İlişki Türleri</option>
              {Object.entries(RELATION_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Filtreleri Sıfırla
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* İçerik */}
      {graphQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton variant="block" className="h-64" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Skeleton variant="block" className="h-56" />
            <Skeleton variant="block" className="h-56" />
            <Skeleton variant="block" className="h-56" />
          </div>
        </div>
      ) : graphQuery.isError ? (
        <EmptyState
          icon={<GitBranch className="h-6 w-6" strokeWidth={1.5} />}
          title="Neden–sonuç verisi yüklenemedi"
          description="Sunucu bağlantısı kurulurken bir sorun oluştu. Lütfen tekrar deneyin."
          action={
            <Button variant="primary" size="sm" onClick={() => void graphQuery.refetch()}>
              Yeniden Dene
            </Button>
          }
        />
      ) : nodes.length === 0 ? (
        <EmptyState
          icon={<GitBranch className="h-6 w-6" strokeWidth={1.5} />}
          title="Filtrelere uygun olay bulunamadı"
          description="Seçtiğiniz dönem, devlet veya olay türü ölçütlerini genişleterek yeniden deneyin."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Filtreleri Temizle
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Etkileşimli SVG İlişki Zinciri */}
          {rootNode && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <GitBranch className="h-4 w-4 text-accent-crimson" strokeWidth={1.5} />
                    Etkileşimli İlişki Zinciri: {rootNode.title}
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-secondary">
                    Zincirdeki herhangi bir düğüme tıklayarak odağı o olaya taşıyabilirsiniz.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={() => openOnAtlas(rootNode)}>
                  <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Haritada Gör ({rootNode.event_year})
                </Button>
              </CardHeader>
              <CardContent>
                <InteractiveChainSvg
                  rootNode={rootNode}
                  causes={causeNodes}
                  effects={effectNodes}
                  edges={chainEdges}
                  onSelectNode={setSelectedEventId}
                />
              </CardContent>
            </Card>
          )}

          {/* 3 Sütunlu Yapılandırılmış Matris Görünümü */}
          {chainQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Skeleton variant="block" className="h-64" />
              <Skeleton variant="block" className="h-64" />
              <Skeleton variant="block" className="h-64" />
            </div>
          ) : rootNode ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Sütun 1: Nedenler */}
              <Card className="flex flex-col">
                <CardHeader className="border-b border-hairline pb-3">
                  <CardTitle className="flex items-center justify-between text-lg">
                    <span>Nedenler</span>
                    <Badge variant="brass">{causeNodes.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 space-y-3 pt-4">
                  {causeNodes.length === 0 ? (
                    <p className="text-sm text-muted">
                      Bu olay için kayıtlı öncül neden bulunmuyor.
                    </p>
                  ) : (
                    causeNodes.map((node) => {
                      const edge = findEdgeExplanation(node.id, "cause");
                      return (
                        <div
                          key={node.id}
                          className="rounded-lg border border-hairline bg-canvas p-3 transition-colors hover:border-accent-brass/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium tabular-nums text-accent-brass">
                              {node.event_year}
                            </span>
                            <Badge variant="neutral">
                              {node.depth === 1 ? "Doğrudan" : "2. Derece"}
                            </Badge>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedEventId(node.id)}
                            className="mt-1 text-left font-serif text-base font-semibold text-primary hover:text-accent-crimson"
                          >
                            {node.title}
                          </button>
                          {edge && (
                            <p className="mt-1 text-xs text-secondary">{edge.explanation}</p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-muted">
                              {edge
                                ? (RELATION_TYPE_LABELS[edge.relation_type] ?? edge.relation_type)
                                : (EVENT_TYPE_LABELS[node.event_type] ?? node.event_type)}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openOnAtlas(node)}
                            >
                              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Haritada Gör ({node.event_year})
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              {/* Sütun 2: Siyasi-Tarihsel Bağlam (Seçili Olay) */}
              <Card className="border-accent-crimson/40 bg-elevated">
                <CardHeader className="border-b border-hairline pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="crimson">Siyasi-Tarihsel Bağlam</Badge>
                    <span className="font-mono text-xs font-semibold tabular-nums text-accent-brass">
                      {rootNode.event_date_label ?? rootNode.event_year}
                    </span>
                  </div>
                  <CardTitle className="mt-2 text-2xl">{rootNode.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="navy">
                      {EVENT_TYPE_LABELS[rootNode.event_type] ?? rootNode.event_type}
                    </Badge>
                    <Badge variant="neutral">Önem: {rootNode.importance_level}/5</Badge>
                  </div>

                  <p className="text-sm leading-relaxed text-secondary">{rootNode.summary}</p>

                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => openOnAtlas(rootNode)}
                  >
                    <Compass className="h-4 w-4" strokeWidth={1.5} />
                    Haritada Gör ({rootNode.event_year})
                  </Button>
                </CardContent>
              </Card>

              {/* Sütun 3: Sonuçlar */}
              <Card className="flex flex-col">
                <CardHeader className="border-b border-hairline pb-3">
                  <CardTitle className="flex items-center justify-between text-lg">
                    <span>Sonuçlar</span>
                    <Badge variant="olive">{effectNodes.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 space-y-3 pt-4">
                  {effectNodes.length === 0 ? (
                    <p className="text-sm text-muted">
                      Bu olay için kayıtlı ardıl sonuç bulunmuyor.
                    </p>
                  ) : (
                    effectNodes.map((node) => {
                      const edge = findEdgeExplanation(node.id, "effect");
                      return (
                        <div
                          key={node.id}
                          className="rounded-lg border border-hairline bg-canvas p-3 transition-colors hover:border-accent-olive/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium tabular-nums text-accent-brass">
                              {node.event_year}
                            </span>
                            <Badge variant="neutral">
                              {node.depth === 1 ? "Doğrudan" : "2. Derece"}
                            </Badge>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedEventId(node.id)}
                            className="mt-1 text-left font-serif text-base font-semibold text-primary hover:text-accent-crimson"
                          >
                            {node.title}
                          </button>
                          {edge && (
                            <p className="mt-1 text-xs text-secondary">{edge.explanation}</p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-muted">
                              {edge
                                ? (RELATION_TYPE_LABELS[edge.relation_type] ?? edge.relation_type)
                                : (EVENT_TYPE_LABELS[node.event_type] ?? node.event_type)}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openOnAtlas(node)}
                            >
                              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Haritada Gör ({node.event_year})
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* Filtrelenmiş Tüm Olay Düğümleri */}
          <Card>
            <CardHeader className="border-b border-hairline pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-4 w-4 text-accent-brass" strokeWidth={1.5} />
                Matristeki Tüm Olaylar
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 pt-4 md:grid-cols-2 lg:grid-cols-3">
              {nodes.map((node) => {
                const isSelected = node.id === activeEventId;
                return (
                  <div
                    key={node.id}
                    className={cn(
                      "flex flex-col justify-between rounded-lg border p-3 transition-colors",
                      isSelected
                        ? "border-accent-crimson bg-accent-crimson/5"
                        : "border-hairline bg-canvas hover:border-accent-brass/50",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold tabular-nums text-accent-brass">
                          {node.event_year}
                        </span>
                        <Badge variant="neutral">
                          {EVENT_TYPE_LABELS[node.event_type] ?? node.event_type}
                        </Badge>
                      </div>
                      <h3 className="mt-1.5 font-serif text-base font-semibold text-primary">
                        {node.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-secondary">{node.summary}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline pt-2.5">
                      <Button
                        variant={isSelected ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => setSelectedEventId(node.id)}
                      >
                        Zinciri İncele
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openOnAtlas(node)}>
                        <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Haritada Gör ({node.event_year})
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default CauseEffectPage;
