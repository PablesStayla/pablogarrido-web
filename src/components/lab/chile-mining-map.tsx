"use client";

import { geoGraticule10, geoMercator, geoPath } from "d3-geo";
import { useEffect, useMemo, useState } from "react";
import {
  CHILE_FEATURE,
  filterYacimientos,
  formatCoordinates,
  OPERATOR_FILTERS,
  type OperatorFilter,
  roundSvgCoord,
  YACIMIENTOS,
} from "@/lib/cartografia-minera";

const VIEW_WIDTH = 340;
const VIEW_HEIGHT = 720;

export function ChileMiningMap() {
  const [filter, setFilter] = useState<OperatorFilter>("all");
  const [selectedId, setSelectedId] = useState<string>("escondida");

  const visible = useMemo(() => filterYacimientos(YACIMIENTOS, filter), [filter]);

  useEffect(() => {
    if (!visible.some((item) => item.id === selectedId)) {
      setSelectedId(visible[0]?.id ?? "");
    }
  }, [visible, selectedId]);

  const selected = YACIMIENTOS.find((item) => item.id === selectedId) ?? null;
  const codelcoCount = YACIMIENTOS.filter((item) => item.operator === "Codelco").length;

  const projection = useMemo(
    () =>
      geoMercator().fitExtent(
        [
          [10, 10],
          [VIEW_WIDTH - 10, VIEW_HEIGHT - 10],
        ],
        CHILE_FEATURE,
      ),
    [],
  );
  const path = useMemo(() => geoPath(projection).digits(2), [projection]);
  const land = path(CHILE_FEATURE) ?? "";
  const graticule = path(geoGraticule10()) ?? "";

  const privateCount = YACIMIENTOS.length - codelcoCount;
  const rawSelectedPoint = selected ? projection([selected.lon, selected.lat]) : null;
  const selectedPoint = rawSelectedPoint
    ? ([roundSvgCoord(rawSelectedPoint[0]), roundSvgCoord(rawSelectedPoint[1])] as const)
    : null;

  // Escala gráfica honesta: válida cerca de los 34° S.
  const scaleBar = useMemo(() => {
    const a = projection([-70, -34]);
    const b = projection([-69, -34]);
    if (!a || !b) return null;
    const pxPerDegree = Math.abs(b[0] - a[0]);
    const kmPerDegree = 111.32 * Math.cos((34 * Math.PI) / 180);
    const targetKm = 200;
    return { px: roundSvgCoord((targetKm / kmPerDegree) * pxPerDegree), targetKm };
  }, [projection]);

  return (
    <div className="mining-map">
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
            onClick={() => setFilter(option.value)}
          >
            {option.label}
          </button>
        ))}
      </fieldset>

      <div className="mining-map-grid">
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
            {visible.map((item) => {
              const point = projection([item.lon, item.lat]);
              if (!point) return null;
              const cx = roundSvgCoord(point[0]);
              const cy = roundSvgCoord(point[1]);
              const isSelected = item.id === selectedId;
              return (
                // biome-ignore lint/a11y/useSemanticElements: dentro de <svg> no existe <button>; círculo con role="button" y manejo de Enter/Espacio
                <circle
                  key={item.id}
                  className="mine-dot"
                  data-operator={item.operator === "Codelco" ? "codelco" : "privada"}
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 7 : 5.2}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  aria-label={`${item.name}, región ${item.region}`}
                  onClick={() => setSelectedId(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedId(item.id);
                    }
                  }}
                >
                  <title>{item.name}</title>
                </circle>
              );
            })}
            {selectedPoint ? (
              // biome-ignore lint/a11y/noAriaHiddenOnFocusable: anillo y etiqueta decorativos; no contienen nada enfocable
              <g aria-hidden="true">
                <circle
                  className="mine-selected-ring"
                  cx={selectedPoint[0]}
                  cy={selectedPoint[1]}
                  r={11}
                />
                <text
                  className="mine-label"
                  x={selectedPoint[0]}
                  y={roundSvgCoord(selectedPoint[1] - 16)}
                  textAnchor="middle"
                >
                  {selected?.name}
                </text>
              </g>
            ) : null}
            {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: norte decorativo; nada enfocable dentro */}
            <g
              className="north-arrow"
              transform={`translate(${VIEW_WIDTH - 26}, 46)`}
              aria-hidden="true"
            >
              <polygon points="0,-14 5,6 0,2.6 -5,6" />
              <text y="20" textAnchor="middle">
                N
              </text>
            </g>
            {scaleBar ? (
              // biome-ignore lint/a11y/noAriaHiddenOnFocusable: escala gráfica decorativa; nada enfocable dentro
              <g
                className="scale-bar"
                transform={`translate(14, ${VIEW_HEIGHT - 16})`}
                aria-hidden="true"
              >
                <line x1="0" y1="0" x2={scaleBar.px} y2="0" />
                <line x1="0" y1="0" x2="0" y2="-5" />
                <line x1={scaleBar.px} y1="0" x2={scaleBar.px} y2="-5" />
                <text x="0" y="-9" textAnchor="start">
                  ≈{scaleBar.targetKm} km (34° S)
                </text>
              </g>
            ) : null}
          </svg>
          <p className="mining-map-caption">
            Proyección Mercator · EPSG:4326 · Natural Earth 50m · faenas aproximadas (±10 km)
          </p>
        </div>

        <div className="mining-map-side">
          <div className="mining-map-details" aria-live="polite">
            {selected ? (
              <>
                <p className="mining-map-eyebrow">
                  {selected.operator === "Codelco" ? "Codelco" : "Operador privado"} ·{" "}
                  {selected.region}
                </p>
                <h3>{selected.name}</h3>
                <div className="mining-chip-row">
                  <span className="mining-chip">{selected.commodity}</span>
                  <span className="mining-chip">{selected.method}</span>
                </div>
                <dl>
                  <div>
                    <dt>Coordenadas</dt>
                    <dd>
                      <span className="mining-mono">
                        {formatCoordinates(selected.lat, selected.lon)}
                      </span>
                    </dd>
                  </div>
                </dl>
                <p className="mining-map-note">
                  Coordenadas aproximadas del distrito (±10 km). Con fines ilustrativos; no usar
                  como cartografía oficial.
                </p>
              </>
            ) : null}
          </div>

          <ul className="mining-map-list" aria-label="Faenas destacadas">
            {visible.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === selectedId}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span>{item.name}</span>
                  <small>{item.region}</small>
                </button>
              </li>
            ))}
          </ul>
          <p className="mining-map-count">
            {visible.length} de {YACIMIENTOS.length} faenas · {codelcoCount} Codelco /{" "}
            {YACIMIENTOS.length - codelcoCount} privadas
          </p>
        </div>
      </div>
    </div>
  );
}
