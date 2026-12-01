# Selector de Modelos 3D · Esqueleto de Brazos y Dedos (LSEC)

Aplicación web 3D local construida con **Three.js (0.174.0)** para evaluar comparativamente tres modelos humanos en formato `.glb`, sintetizar un esqueleto anatómico real (`THREE.SkinnedMesh` + `THREE.Skeleton`) con articulación de brazos, muñecas y dedos individuales, probar animaciones gestuales y exportar archivos `.glb` animados.

## Ejecución local

No requiere compilación ni dependencias externas (`Three.js` está empaquetado localmente en `vendor/three/`):

```bash
node server.js
```

Luego abrir en el navegador la dirección impresa en consola (por defecto `http://localhost:4175`).  
En Windows también puede iniciarse con doble clic en `iniciar-selector.bat`.

## Modelos incluidos (`models/`)

| Modelo | Archivo | Generación 2D→3D | Geometría | Manos | Dictamen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Personaje Base** | `man-character.glb` | Tripo 3D | 29.982 tris | 5 dedos completos | Modelo final ligero (pendiente de color PBR) |
| **2. Escultura Detallada** | `4ee67c73-abd1-428f-8c76-1b6273f7b1fd.glb` | Tripo 3D | 182.606 tris | 5 dedos completos | Modelo final principal (pendiente de color PBR) |
| **3. Modelo a Color PBR** | `sample_2026-11-26T094235.663.glb` | Microsoft TRELLIS.2 + manos Tripo | 282.775 tris | 5 dedos completos (manos trasplantadas de *Escultura Detallada* con tono PBR emparejado) | Modelo PBR a color con 5 dedos por mano y 54 huesos |

## Funcionalidades principales

- **Vista individual y Comparar los 3** lado a lado con normalización automática de altura (`1,85 m`) y selección directa en escena.
- **Esqueleto anatómico real**: `54 huesos` (`5 dedos por mano`, 3 falanges por dedo) en los tres modelos, con aislamiento de pesos por dedo y visualización en rayos X (`Ver esqueleto` / tecla `B`).
- **Animaciones y control manual**: *Saludo (Hola)*, *Contar dedos*, *Señas / Hablar*, *Onda de dedos*, *Pose base (A)* y 10 deslizadores manuales para brazos, codos, muñecas y cada dedo.
- **Exportación `.glb`**: genera archivos binarios `.glb` con `skins` y `AnimationClip` a 30 FPS vía `GLTFExporter`.

## Informe técnico

El informe completo en formato LaTeX y PDF se encuentra en `informe/`:
- `informe/Tarea1_2P_Avance1_Avatar3D_Guaman_Mariscal_Rea.pdf`
- `informe/informe_avance_avatar3d.tex`
