# Department of Excessive Generosity

An investigation into Diana Zhelikhovska, who is 25 and will not stop giving people things.

A miniature five-storey building at the North Pole, cut open and lit from the inside. A wooden Diana rides the lift down through it. Each floor has something to do and adds one section of an orchestra. In the basement there is one box, and it's hers.

## How it's made

| Part | How |
| --- | --- |
| The building | Modelled in Python with Blender's `bpy`. Lighting is path-traced in Cycles, denoised, and baked to textures |
| Real time | Three.js and TypeScript, custom GLSL for the baked rooms, CRT, aurora, snow, bloom and tilt-shift lens |
| Gift testing | Rapier rigid-body physics (WebAssembly) |
| Motion | GSAP |
| Music | "Shchedryk" by Mykola Leontovych (1916), newly arranged and rendered from recordings of real instruments. Five synced stems that fade in floor by floor, then a separate finale |
| Build | Vite |

The `studio/` folder has the Blender scenes and the score as code.

## Run it

```
npm install
npm run dev
```

On Vercel, import the repo and keep the detected Vite settings.

## Credits

Music: "Shchedryk", Mykola Leontovych, public domain. Samples: VSCO 2 Community Edition, CC0. Fonts: Sofia Sans, Old Standard TT and Handjet, SIL Open Font License.
