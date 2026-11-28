// Radar de Ayudas · actualizador de datos
// Descarga de la Base de Datos Nacional de Subvenciones (BDNS, datos abiertos del Gobierno)
// las convocatorias dirigidas a empresas y autónomos y guarda las que siguen abiertas.
// Es incremental: conserva las abiertas del día anterior y solo pide el detalle de las nuevas.
// Uso: node scripts/actualizar.mjs [salida.json] [max_resumenes]
// Respeta el API: peticiones de una en una con pausa (la BDNS puede limitar a quien abuse).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";

const OUT = process.argv[2] || "datos/convocatorias.json";
const MAX_RESUMENES = Number(process.argv[3] || 12000);
const BASE = "https://www.infosubvenciones.es/bdnstrans/api";
const PAUSA_MS = 250;
const hoy = new Date().toISOString().slice(0, 10);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, intentos = 3) {
  for (let i = 1; i <= intentos; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "radar-ayudas/0.2" } });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch {}
    await dormir(1500 * i);
  }
  return null;
}

// Sectores agrupados en 13 grupos comprensibles (por descripción o por división CNAE)
const GRUPOS = [
  ["agro", /AGRICULT|GANADER|PESCA|SILVICULT|ACUICULT/i, [1, 3]],
  ["industria", /MANUFACTUR|EXTRACTIV|ENERG|AGUA|RESIDUO|SANEAMIENTO|INDUSTRI/i, [5, 39]],
  ["construccion", /CONSTRUC/i, [41, 43]],
  ["comercio", /COMERCIO|VEH[ÍI]CULOS/i, [45, 47]],
  ["transporte", /TRANSPORTE|ALMACENAMIENTO|POSTAL/i, [49, 53]],
  ["hosteleria", /HOSTELER|ALOJAMIENTO|COMIDAS|BEBIDAS/i, [55, 56]],
  ["tic", /INFORMACI|COMUNICACI|TELECOMUNIC|EDICI[ÓO]N|PROGRAMACI|RADIODIFUSI|INFORM[ÁA]TIC/i, [58, 63]],
  ["profesional", /PROFESIONAL|CIENT[ÍI]FIC|T[ÉE]CNIC|FINANCIER|SEGURO|INMOBILIAR|JUR[ÍI]DIC|CONTABIL|INVESTIGACI/i, [64, 75]],
  ["administrativo", /ADMINISTRATIV|AUXILIAR|ALQUILER|EMPLEO|AGENCIAS DE VIAJE|LIMPIEZA/i, [77, 82]],
  ["educacion", /EDUCACI/i, [85, 85]],
  ["sanidad", /SANITARI|SALUD|SERVICIOS SOCIALES|ASISTENCIA/i, [86, 88]],
  ["cultura", /ART[ÍI]STIC|DEPORTIV|ENTRETENIM|RECREATIV|CULTUR|ESPECT[ÁA]CUL/i, [90, 93]],
  ["otros", /OTROS SERVICIOS|REPARACI|PERSONALES/i, [94, 99]],
];
function grupoDe(s) {
  for (const [k, re] of GRUPOS) if (re.test(s.descripcion || "")) return k;
  const n = parseInt(String(s.codigo || "").replace(/^[A-Z]/, ""), 10);
  if (!isNaN(n)) for (const [k, , [a, b]] of GRUPOS) if (n >= a && n <= b) return k;
  return null;
}

// 0) Lo que ya teníamos y sigue abierto
const previo = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).convocatorias || [] : [];
const sigueAbierta = (c) => !c.fin || c.fin >= hoy;
const conservadas = previo.filter(sigueAbierta);
const vistas = new Set(previo.map((c) => c.id));
const ultimaVista = previo.reduce((m, c) => (c.recibida > m ? c.recibida : m), "");

// 1) Resúmenes recientes (hasta llegar a lo ya visto, con un día de margen)
const resumenes = [];
for (let page = 0; resumenes.length < MAX_RESUMENES; page++) {
  const d = await getJSON(`${BASE}/convocatorias/busqueda?vpd=GE&page=${page}&pageSize=250&order=fechaRecepcion&direccion=desc`);
  if (!d?.content?.length) break;
  resumenes.push(...d.content);
  await dormir(PAUSA_MS);
  const masAntigua = d.content[d.content.length - 1].fechaRecepcion;
  if (ultimaVista && masAntigua < ultimaVista) break;
}

// 2) Descartar lo que no es para empresas y lo ya visto
const descarte = /nominativ|concesi[oó]n directa|a favor de|convenio|erasmus|estudiantes|becas?\b|alumn|matr[ií]cula|natalidad|maternidad|comedor|libros de texto|asociaci[oó]n|club |fiestas|cofrad|ampa\b|parroquia/i;
const candidatas = resumenes.filter((c) => !vistas.has(c.numeroConvocatoria) && !descarte.test(c.descripcion || ""));
console.log(`${resumenes.length} resúmenes · ${candidatas.length} candidatas nuevas · ${conservadas.length} conservadas`);

// 3) Detalle de cada candidata nueva
const tipoEmpresa = /PYME|GRAN EMPRESA/i;
const nuevas = [];
let revisadas = 0;
for (const c of candidatas) {
  const d = await getJSON(`${BASE}/convocatorias?numConv=${encodeURIComponent(c.numeroConvocatoria)}&vpd=GE`);
  revisadas++;
  if (revisadas % 200 === 0) console.log(`revisadas ${revisadas}/${candidatas.length} · válidas ${nuevas.length}`);
  await dormir(PAUSA_MS);
  if (!d) continue;
  const benef = (d.tiposBeneficiarios || []).map((b) => b.descripcion.trim());
  if (!benef.some((b) => tipoEmpresa.test(b))) continue;
  if (/directa/i.test(d.tipoConvocatoria || "")) continue;
  const fin = d.fechaFinSolicitud || null;
  const abierta = d.abierto === true || (fin && fin >= hoy);
  if (!abierta) continue;
  const sectores = d.sectores || [];
  nuevas.push({
    id: d.codigoBDNS,
    titulo: (d.descripcion || "").replace(/\s+/g, " ").trim(),
    organo: [d.organo?.nivel1, d.organo?.nivel2, d.organo?.nivel3].filter(Boolean).join(" · "),
    nivel: d.organo?.nivel1 || "",
    presupuesto: d.presupuestoTotal ?? null,
    beneficiarios: benef,
    sectores: sectores.map((s) => s.descripcion.trim()),
    grupos: [...new Set(sectores.map(grupoDe).filter(Boolean))],
    regiones: (d.regiones || []).map((r) => r.descripcion.trim()),
    finalidad: d.descripcionFinalidad || "",
    instrumento: (d.instrumentos || []).map((i) => i.descripcion.trim()).join(", "),
    inicio: d.fechaInicioSolicitud || null,
    fin,
    textoInicio: d.textInicio || null,
    textoFin: d.textFin || null,
    fondosUE: d.mrr === true || (d.fondos || []).length > 0,
    url: d.sedeElectronica || d.urlBasesReguladoras || null,
    ficha: `https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/${d.codigoBDNS}`,
    recibida: d.fechaRecepcion,
  });
}

const salida = [...nuevas, ...conservadas].sort((a, b) => (a.fin || "9999").localeCompare(b.fin || "9999"));
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ actualizado: new Date().toISOString(), fuente: "BDNS · infosubvenciones.es", total: salida.length, convocatorias: salida }));
console.log(`OK · ${nuevas.length} nuevas + ${conservadas.length} conservadas = ${salida.length} abiertas para empresas -> ${OUT}`);
