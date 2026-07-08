const mapaBurbujas = (() => {
  const margen = { arriba: 60, derecha: 20, abajo: 20, izquierda: 20 };
  const ancho = 800 - margen.izquierda - margen.derecha;
  const alto = 600 - margen.arriba - margen.abajo;

  let svg = null;
  let gMunicipios = null;
  let gCentroides = null;

  const proyeccion = d3.geoMercator();
  const path = d3.geoPath();


  const colorBurbuja = d3.scaleSequential(d3.interpolateReds);
  const radio = d3.scaleSqrt().range([4, 35]);

  const setup = function (id) {
    const wrapper = d3.select(id);
    if (wrapper.node()) {
      crearSVG(wrapper);
      fetchDatos();
    }
  };

  const crearSVG = function (wrapper) {
    svg = wrapper
      .append("svg")
      .attr("preserveAspectRatio", "xMidYMid meet")
      .attr("viewBox", `0 0 ${ancho + margen.izquierda + margen.derecha} ${alto + margen.arriba + margen.abajo}`)
      .append("g")
      .attr("transform", `translate(${margen.izquierda},${margen.arriba})`);

    gMunicipios = svg.append("g");
    gCentroides = svg.append("g");
  };

  const fetchDatos = function () {
    Promise.all([
      d3.json("mapa.json"),
      d3.csv("2025_Incendios_forestales.csv")
    ]).then(crearMapa);
  };

  const crearMapa = function ([objeto, datosCSV]) {
    const incendiosSeveros = datosCSV.filter(d => d.clasf_primer_orden === "Impacto Severo");

    const conteo = d3.rollup(incendiosSeveros, v => v.length, d => d.municipio.toUpperCase());

    const llave = objeto.objects.municipios ? "municipios" : Object.keys(objeto.objects)[0];
    let geoMun = topojson.feature(objeto, objeto.objects[llave]).features;

    geoMun.forEach(m => {
      const nombre = m.properties.nom_mun ? m.properties.nom_mun.toUpperCase() : "";
      m.properties.cantidad = conteo.get(nombre) || 0;
    });

    const maxVal = d3.max(geoMun, d => d.properties.cantidad) || 1;

    colorBurbuja.domain([0, maxVal]);
    radio.domain([0, maxVal]);

    setProyeccion(geoMun);
    creaMunicipios(geoMun);
  };

  const setProyeccion = function (region) {
    proyeccion.fitSize([ancho, alto], { type: "FeatureCollection", features: region });
    path.projection(proyeccion);
  };

  const creaMunicipios = function (municipios) {
    // mapa base color tierra/verde muy claro
    gMunicipios.selectAll("path")
      .data(municipios)
      .enter()
      .append("path")
      .attr("d", path)
      .attr("fill", "#d9e8d4")
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 1);

    const conDatos = municipios.filter(d => d.properties.cantidad > 0);

    gCentroides.selectAll("circle")
      .data(conDatos)
      .enter()
      .append("circle")
      .attr("cx", d => path.centroid(d)[0])
      .attr("cy", d => path.centroid(d)[1])
      .attr("r", d => radio(d.properties.cantidad))
      .attr("fill", d => colorBurbuja(d.properties.cantidad))
      .attr("stroke", "#5e1919")
      .attr("stroke-width", 0.5)
      .attr("fill-opacity", 0.85)
      .on("mouseover", function(event, d) {
          d3.select(this).transition().duration(200).attr("r", d => radio(d.properties.cantidad) * 1.2);
      })
      .on("mouseout", function(event, d) {
          d3.select(this).transition().duration(200).attr("r", d => radio(d.properties.cantidad));
      });
  };

  return { setup: setup };
})();

(() => {
  mapaBurbujas.setup("#mapa_burbujas");
})();