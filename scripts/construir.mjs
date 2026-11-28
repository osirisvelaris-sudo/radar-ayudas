// Genera index.html (página completa para GitHub Pages) a partir de pagina.html
import { readFileSync, writeFileSync } from "node:fs";
const cuerpo = readFileSync("pagina.html", "utf8");
writeFileSync("index.html", `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${cuerpo}
</body></html>
`);
console.log("index.html generado");
