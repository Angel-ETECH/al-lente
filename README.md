# Al Lente · AG CodeLab

Teleprompter web para ensayar y grabar exposiciones con la cámara y el micrófono. El guion se superpone a la vista previa y queda fuera del video descargado.

## Ejecutar en Windows

Necesitas Node.js y un navegador como Chrome o Edge. Abre PowerShell en la carpeta Al Lente o ejecuta:

```powershell
Set-Location -LiteralPath (Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Proyectos Ing\Al Lente')
npx.cmd --yes serve dist --listen tcp://127.0.0.1:3000
```

Abre [http://localhost:3000](http://localhost:3000) en Chrome o Edge. La primera ejecución puede descargar el servidor estático. Mantén la terminal abierta mientras usas la app y pulsa Ctrl+C para detener el servidor. Si el puerto 3000 está ocupado, cambia 3000 en el comando y en la dirección del navegador.

## Grabar una toma

1. Pega el guion. Para destacar la pronunciación, ponla debajo de la frase en inglés y deja una línea en blanco entre pares.
2. Pulsa **Activar cámara** y concede permiso al navegador.
3. Pulsa **Leer guion** para ensayar y ajusta la velocidad, el tamaño o la altura.
4. Pulsa **Grabar** y concede permiso al micrófono. Pulsa **Detener** cuando termines.
5. Reproduce o descarga la grabación desde **Tomas**. Descarga las tomas que quieras conservar antes de recargar o cerrar la pestaña.

Puedes elegir o subir un fondo. Al hacerlo, la imagen de la cámara queda en un recuadro del video. Abre el proyecto desde localhost para usar la cámara y los fondos con normalidad.

## Archivos

- `dist/` contiene el sitio listo para servir, incluido el código y los recursos.
- `DESIGN.md` documenta el diseño.
- `FONT-LICENSE.txt` contiene la licencia de Instrument Sans.
