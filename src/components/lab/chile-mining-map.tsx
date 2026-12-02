"use client";

import { geoGraticule10, geoMercator, geoPath } from "d3-geo";
import { useEffect, useMemo, useState } from "react";
import {
  CHILE_FEATURE,
  filterYacimientos,
  formatCoordinates,
  OPERATOR_FILTERS,
  type OperatorFilter,
  operatorCounts,
  resolveSelectedId,
  scaleBarFor,
  YACIMIENTOS,
  type Yacimiento,
} from "@/lib/cartografia-minera";

const VIEW_WIDTH = 340;
const VIEW_HEIGHT = 720;

type MapGeometry = ReturnType<typeof useMapGeometry>;

function MapControls({
  filter,
  onFilter,
  codelcoCount,
  privateCount,
}: {
  filter: OperatorFilter;
  onFilter: (value: OperatorFilter) => void;
  codelcoCount: number;
  privateCount: number;
}) {
  return (
    <fieldset className="mining-map-controls">
      <legend className="sr-only">Filtrar por operador</legend>
      <p className="mining-map-legend" aria-hidden="true">
        <span className="mining-dot mining-dot-codelco" /> Codelco · {codelcoCount}
        <span className="mining-dot mining-dot-privada" /> Privadas · {privateCount}
      </p>
      {OPERATOR_FILTERS.map((option) => (
        <button
          key={option.value}
          type="button"
          className="mining-filter"
          aria-pressed={filter === option.value}
          onClick={() => onFilter(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

function NorthArrow() {
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: norte decorativo; nada enfocable dentro
    <g className="north-arrow" transform={`translate(${VIEW_WIDTH - 26}, 46)`} aria-hidden="true">
      <polygon points="0,-14 5,6 0,2.6 -5,6" />
      <text y="20" textAnchor="middle">
        N
      </text>
    </g>
  );
}

type MapCanvasProps = {
  geometry: MapGeometry;
  visible: Yacimiento[];
  selected: Yacimiento | null;
  selectedId: string;
  onSelect: (id: string) => void;
};

function MapCanvas({ geometry, visible, selected, selectedId, onSelect }: MapCanvasProps) {
  const { projection, land, graticule, scaleBar } = geometry;
  return (
    <div>
      {/* biome-ignore lint/a11y/useSemanticElements: SVG interactivo; <fieldset> no es válido dentro de <svg> y role="group" agrupa los puntos con nombre accesible */}
      <svg
        className="mining-map-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="group"
        aria-label="Mapa esquemático de Chile continental con 14 faenas de cobre"
      >
        <title>Chile continental y faenas de cobre destacadas</title>
        <path className="chile-graticule" d={graticule} />
        <path className="chile-land" d={land} />
        {visible.map((item) => (
          <MineMarker
            key={item.id}
            item={item}
            point={projection([item.lon, item.lat])}
            selected={item.id === selectedId}
            onSelect={onSelect}
          />
        ))}
        <SelectedMarker item={selected} projection={projection} />
        <NorthArrow />
        <ScaleBar bar={scaleBar} />
      </svg>
      <p className="mining-map-caption">
        Proyección Mercator · EPSG:4326 · Natural Earth 50m · faenas aproximadas (±10 km)
      </p>
    </div>
  );
}

type MapSideProps = {
  visible: Yacimiento[];
  selected: Yacimiento | null;
  selectedId: string;
  onSelect: (id: string) => void;
  codelcoCount: number;
  privateCount: number;
};

function MapSide({
  visible,
  selected,
  selectedId,
  onSelect,
  codelcoCount,
  privateCount,
}: MapSideProps) {
  return (
    <div className="mining-map-side">
      <div className="mining-map-details" aria-live="polite">
        <MineDetails item={selected} />
      </div>

      <ul className="mining-map-list" aria-label="Faenas destacadas">
        {visible.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={item.id === selectedId}
              onClick={() => onSelect(item.id)}
            >
              <span>{item.name}</span>
              <small>{item.region}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="mining-map-count">
        {visible.length} de {YACIMIENTOS.length} faenas · {codelcoCount} Codelco / {privateCount}{" "}
        privadas
      </p>
    </div>
  );
}

export function ChileMiningMap() {
  const [filter, setFilter] = useState<OperatorFilter>("all");
  const [selectedId, setSelectedId] = useState<string>("escondida");

  const visible = useMemo(() => filterYacimientos(YACIMIENTOS, filter), [filter]);

  useEffect(() => {
    setSelectedId((current) => resolveSelectedId(visible, current));
  }, [visible]);

  const selected = YACIMIENTOS.find((item) => item.id === selectedId) ?? null;
  const { codelco: codelcoCount, privadas: privateCount } = operatorCounts(YACIMIENTOS);
  const geometry = useMapGeometry();

  return (
    <div className="mining-map">
      <MapControls
        filter={filter}
        onFilter={setFilter}
        codelcoCount={codelcoCount}
        privateCount={privateCount}
      />
      <div className="mining-map-grid">
        <MapCanvas
          geometry={geometry}
          visible={visible}
          selected={selected}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        <MapSide
          visible={visible}
          selected={selected}
          selectedId={selectedId}
          onSelect={setSelectedId}
          codelcoCount={codelcoCount}
          privateCount={privateCount}
        />
      </div>
    </div>
  );
}

type Point = [number, number] | null;

function MineMarker({
  item,
  point,
  selected,
  onSelect,
}: {
  item: Yacimiento;
  point: Point;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  if (!point) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: dentro de <svg> no existe <button>; círculo con role="button" y manejo de Enter/Espacio
    <circle
      className="mine-dot"
      data-operator={item.operator === "Codelco" ? "codelco" : "privada"}
      cx={point[0]}
      cy={point[1]}
      r={selected ? 7 : 5.2}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`${item.name}, región ${item.region}`}
      onClick={() => onSelect(item.id)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onSelect(item.id);
      }}
    >
      <title>{item.name}</title>
    </circle>
  );
}

type Projection = (point: [number, number]) => Point;

/** Proyección ajustada al lienzo y trazados derivados; se calcula una vez. */
function useMapGeometry() {
  return useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [10, 10],
        [VIEW_WIDTH - 10, VIEW_HEIGHT - 10],
      ],
      CHILE_FEATURE,
    );
    const path = geoPath(projection);
    return {
      projection,
      land: path(CHILE_FEATURE) ?? "",
      graticule: path(geoGraticule10()) ?? "",
      scaleBar: scaleBarFor(projection),
    };
  }, []);
}

function SelectedMarker({ item, projection }: { item: Yacimiento | null; projection: Projection }) {
  const point = item ? projection([item.lon, item.lat]) : null;
  if (!item || !point) return null;
  const [x, y] = point;
  const name = item.name;
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: anillo y etiqueta decorativos; no contienen nada enfocable
    <g aria-hidden="true">
      <circle className="mine-selected-ring" cx={x} cy={y} r={11} />
      <text className="mine-label" x={x} y={y - 16} textAnchor="middle">
        {name}
      </text>
    </g>
  );
}

function ScaleBar({ bar }: { bar: ReturnType<typeof scaleBarFor> }) {
  if (!bar) return null;
  const { px, targetKm } = bar;
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: escala gráfica decorativa; nada enfocable dentro
    <g className="scale-bar" transform={`translate(14, ${VIEW_HEIGHT - 16})`} aria-hidden="true">
      <line x1="0" y1="0" x2={px} y2="0" />
      <line x1="0" y1="0" x2="0" y2="-5" />
      <line x1={px} y1="0" x2={px} y2="-5" />
      <text x={px / 2} y="-9" textAnchor="middle">
        ≈{targetKm} km (34° S)
      </text>
    </g>
  );
}

function MineDetails({ item }: { item: Yacimiento | null }) {
  if (!item) return null;
  return (
    <>
      <p className="mining-map-eyebrow">
        {item.operator === "Codelco" ? "Codelco" : "Operador privado"} · {item.region}
      </p>
      <h3>{item.name}</h3>
      <div className="mining-chip-row">
        <span className="mining-chip">{item.commodity}</span>
        <span className="mining-chip">{item.method}</span>
      </div>
      <dl>
        <div>
          <dt>Coordenadas</dt>
          <dd>
            <span className="mining-mono">{formatCoordinates(item.lat, item.lon)}</span>
          </dd>
        </div>
      </dl>
      <p className="mining-map-note">
        Coordenadas aproximadas del distrito (±10 km). Con fines ilustrativos; no usar como
        cartografía oficial.
      </p>
    </>
  );
}
