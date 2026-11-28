# Radar de Ayudas

Muestra a cada empresa y a cada asesoría las subvenciones **abiertas** que encajan con ella.
Usa los datos oficiales de la Base de Datos Nacional de Subvenciones (BDNS) y se actualiza solo
cada mañana. Funciona entero gratis en GitHub.

## Qué hay en la carpeta

| Archivo | Qué hace |
|---|---|
| `pagina.html` | La web: buscador para empresas y vista para asesorías |
| `scripts/actualizar.mjs` | Descarga de la BDNS las ayudas abiertas para empresas y las guarda en `datos/convocatorias.json` |
| `scripts/construir.mjs` | Convierte `pagina.html` en `index.html`, la página que publica GitHub |
| `datos/convocatorias.json` | Los datos del último día |
| `.github/workflows/actualizar.yml` | El robot gratuito de GitHub: cada día actualiza los datos y publica la web |

## Probarlo en tu PC

```powershell
node scripts/actualizar.mjs
```

```powershell
node scripts/construir.mjs
```

```powershell
npx --yes serve .
```

Después abre la dirección que te indique (normalmente http://localhost:3000).

## Publicarlo gratis en internet (15 min)

1. Crea una cuenta en https://github.com (gratis) y un repositorio **público** llamado `radar-ayudas`.
2. Sube todo el contenido de esta carpeta. Puedes arrastrar los archivos en la web de GitHub:
   *Add file → Upload files*. La carpeta `.github` también, porque ahí está el robot.
3. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
4. **Actions → Actualizar ayudas y publicar web → Run workflow**.
5. En unos 10 minutos la web estará en `https://TU-USUARIO.github.io/radar-ayudas/`.
   A partir de ahí se actualiza sola cada mañana.

## Aviso legal de los datos

Los datos vienen del Sistema Nacional de Publicidad de Subvenciones y Ayudas Públicas
(infosubvenciones.es) y se reutilizan según su aviso legal. El script descarga una vez al día y
despacio para no sobrecargar el servicio. La web cita la fuente y recuerda que hay que confirmar
siempre en la convocatoria oficial.
