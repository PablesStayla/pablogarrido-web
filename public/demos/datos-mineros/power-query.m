// Power Query (M) — World Bank WDI: menas y metales como % de exportaciones, Chile.
// Fuente https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN?locations=CL
// Indicador TX.VAL.MMTL.ZS.UN. Licencia CC BY 4.0.
// Importación demostrativa no validada en Power BI Desktop en este repositorio.
let
    Respuesta = Json.Document(
        Web.Contents(
            "https://api.worldbank.org",
            [
                RelativePath = "v2/country/CHL/indicator/TX.VAL.MMTL.ZS.UN",
                Query = [format = "json", date = "2000:2025", per_page = "100"]
            ]
        )
    ),
    Datos = Respuesta{1},
    Tabla = Table.FromList(Datos, Splitter.SplitByNothing(), {"Registro"}),
    Columnas = Table.ExpandRecordColumn(
        Tabla, "Registro", {"date", "value"}, {"Anio", "ParticipacionPct"}
    ),
    Tipos = Table.TransformColumnTypes(
        Columnas, {{"Anio", Int64.Type}, {"ParticipacionPct", type number}}
    ),
    Validado = Table.SelectRows(
        Tipos,
        each [ParticipacionPct] <> null and
            [ParticipacionPct] >= 0 and [ParticipacionPct] <= 100
    ),
    Ordenado = Table.Sort(Validado, {{"Anio", Order.Ascending}})
in
    Ordenado
