# Nestora 3D: Mahal

Designed and built by Abdul Mueed, MERN Stack Developer.
Live: https://umerabdul5544.github.io/NESTORA-3D/

A scroll-driven 3D website about one palace in black marble and gold, by the sea. It opens with a flight from the night sky
over a small lit town, down to the palace and the four cars beside its pool, where a helicopter later hovers over the water. Then scrolling sinks the brick wells, lays the black marble floor, grows the walls,
closes the dome like a flower and opens a wall, a window and every room. Then the camera walks in under the arch,
past the lotus fountain, the salon, the bedchamber, the bath and the hall of mirrors, and out to the garden. The lamps
are lit by moonlight, the palace comes apart and goes back together, and at the end visitors choose a stone and send
a request.

The palace is drawn by code in the browser. The furniture, the stone and cloth pictures and the skies come from
Poly Haven. There is no video.

## Run it

Needs Node.js 22 or newer.

    npm install
    npm run dev        # while working on it
    npm run build      # makes the finished site in dist/
    npm run preview    # shows the finished site

On Windows you can also double-click `start.cmd` after `npm install`.

## Connect the form

The request form sends nothing until it has an address. Copy `.env.example` to `.env`, set `VITE_BOOKING_ENDPOINT` to
a URL that accepts a JSON POST, and build again. Until then the form tells visitors that nothing was sent.

## Where things are

| File | What it holds |
|---|---|
| `index.html` | All text on the page, chapter by chapter |
| `src/palace.js` | The outside: plinths, walls, portals, domes, towers |
| `src/halls.js` | The seven rooms, their lamps, and the path of the walk |
| `src/garden.js` | Pool, paths, hedges, cypresses, pavilions, lanterns |
| `src/town.js` | The town, street lamps, trees and coast around the palace |
| `src/cars.js` | The four cars: place, colour, open doors |
| `src/heli.js` | The helicopter: how it arrives, hovers and is lit |
| `src/house.js` | Puts all parts together, plus the wall and window seen up close |
| `src/finish.js` | The list of materials |
| `src/props.js`, `src/assets.js` | Load the furniture and the pictures |
| `src/geo.js` | Shapes the palace is made from |
| `src/main.js` | Camera, scroll animation, labels, choices |
| `src/rooms.js` | Light of each chapter, the five stones |
| `src/shader.js` | Light, shadow, reflections and materials |
| `src/pack.js`, `src/screen.js` | Speed and picture quality |
| `src/page.js` | Menu, gallery, form |
| `src/glide.js` | Smooth scrolling (Lenis) and reveals (Motion) |
| `tools/lighter.mjs` | Packs the finished palace into `public/palace/mahal.bin` |
| `src/style.css` | Layout, type and colours of the page |
| `public/palace` | Furniture, pictures of the materials, skies, and the room light worked out beforehand |
| `public/stills`, `src/thumbs` | Pictures of the palace, taken from the 3D scene |

**After any change to a shape** (palace, halls, garden, cars, helicopter, furniture) run `npm run lighter`, about half a minute.
The page shows the packed copy in `public/palace/mahal.bin`, so without this step the change stays invisible.

If the look of the palace changes, the pictures in `public/stills`, `src/thumbs` and `public/poster.jpg` need to be
taken again. If lamps, walls or furniture in `src/halls.js` move, the room light in `public/palace/light.bin` no longer
fits exactly.

## Sources

Furniture models, material pictures and skies: Poly Haven (polyhaven.com), licence CC0, free for any use.
The cars are from Sketchfab (through the Objaverse collection), licence CC BY 4.0, which asks for this credit to stay:
"Mercedes S-class" by sipanbareyan, "BMW M8 2018" by SergioRafaelH, "BMW E36 M3" by Bexxie and "2012 Mercedes Benz SLS AMG
Roadster" by the_86_guy, and the helicopter "Bell 429 Helicopter" by davidre. Changed here: simplified, recoloured, number plates removed, wheels made to turn. The site has no
connection to Mercedes-Benz, BMW or Bell; their names and badges belong to them.
The floral drawings, floors, rugs and lattices were drawn by code for this site. Fonts: Forum and Onest, SIL Open Font License.
Libraries: three.js, Lenis, Motion and meshoptimizer, all MIT.

## Good to know

- Sharpness follows the speed of the computer, so slower machines get a slightly softer picture instead of a jerky one, and draw
  the full scene for every other frame only. A laptop on its charger is much faster than on battery.
- With "reduce motion" switched on in the system, chapters change without animation.
- Without WebGL the page shows a picture of the palace and all the text.

## Search engines

`seo.js` adds the canonical link, share picture and structured data, and writes `robots.txt` and `sitemap.xml` into
`dist/` on every build. The public address is `VITE_SITE_URL` in `.env.production`; the copy on Vercel names the same one. Set
`VITE_GOOGLE_SITE_VERIFICATION` once Google Search Console gives a code. Title, description and all text are in `index.html`.
