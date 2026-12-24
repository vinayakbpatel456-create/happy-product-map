# The Happy Product Map

**A research project by Vinayak Patel · tool #2 of 20.**

Everyday products people love, mapped by category. Each land on the planet is one kind of product, laid out in the order of an ordinary day, from the bathroom shelf in the morning to the open road. Dr. V, the product doctor, walks the map from the west coast. The lands sit in a ring around a central land (On the Road), each sized by how many products it holds, split by winding rivers with inked banks; the relief is shaded in small flat facets with ink borders and snow on the peaks, and a crowd of tiny people lives on the land: texture from afar, people up close. Land names are hand-lettered with an inked outline. He crosses wooden bridges over the rivers from one land to the next. The look is a calm atlas: muted land colours, a quiet sea, and nothing on the land but the products.

For every product you get:

- the one reason it won
- the marketing that kept it on shelves
- how long it has lasted

## How to play

- **Walk:** use the arrow keys or WASD (hold Shift to run), or click or tap anywhere on land. Dr. V finds his own way there, over the bridges.
- **Visit:** walk up to a product, or click it, and Dr. V's field notes open.
- **Next stop** walks to the nearest unvisited product in the first unfinished land.
- **Near a product, its name lights up** under it. Click the product to open its field notes; nothing pops up on its own.
- **Music** starts on the first click (browsers block sound before that); the ♪ button turns it off and the choice is remembered. It is an original arrangement of the traditional folk song "House of the Rising Sun" (public domain melody and chords; the Animals’ 1964 recording is not used), played live in the browser: picked guitar, bass, organ melody and drums that build. To use a licensed track instead, set `CUSTOM_TRACK` in `js/music.js`.
- **Music:** slow and quiet (no drums); while Dr. V speaks it drops right down and thins to a soft pad. His words show as a caption with the spoken word lit up.
- **Dr. V's voice:** all 80 lines are recorded with Kokoro (a free, open-source voice model, Apache 2.0, voice `am_michael`) in `audio/voice/`. To re-record, run the server and open `/tools/voice-gen.html` (add `?only=land-bath` for one line, `?voice=` for another voice), then `powershell -ExecutionPolicy Bypass -File tools/make-voice-manifest.ps1`. Your own recordings with the same names work too.
- **Bridges:** every pair of neighbouring lands has a wide bridge (long borders get two). Walk into a river with the arrow keys and Dr. V heads for the nearest bridge that way and crosses it.
- **Dr. V’s voice** speaks only his story and his point of view: the opening of his story, his thought on managing each kind of product as he enters a land, and his lesson ("My take on …") when you open a product. The music drops almost to silence while he talks. It uses the browser’s built-in speech engine; the Voice button turns it off.
- **The chart in the corner** places every product by need versus want and by every day versus now and then. A square marks the product you are at or nearest to. Click a dot to walk there, or hide the chart with the – button. Zoom with the + and − tiles in the bottom-right corner.
- **The Field Journal** tracks your progress by land and explains the research method.

Progress is saved in the browser.

## The 10 lands

1. **Bath & Morning Care:** Colgate, a toothbrush, Lifebuoy, toilet paper, the jet spray, Dove.
2. **Grooming & Fragrance:** Dabur Amla, Axe, Fogg, Pond's talc, Nivea, Gillette, Old Spice, Vicks.
3. **Clothes & Wearables:** Levi's 501, Heattech, Apple Watch, AirPods.
4. **Footwear:** Paragon, Bata, Nike, Adidas, Reebok, Puma, Converse, Woodland.
5. **Food & Drinks:** Parle-G, Amul, Tata Salt, Maggi, Frooti, Dairy Milk, Thums Up, Lay's, Balaji.
6. **Home & Kitchen:** Nirma, Amway, Hawkins, Tupperware, Milton, Stanley, Owala.
7. **Stationery & Office:** Natraj, Camel, chart paper and sketch pens, Xerox, Fevicol, Classmate.
8. **Phones & Screens:** Nokia 1100, Samsung Galaxy phone and tab, iPhone, Onida, Jio, WhatsApp.
9. **Sports & Games:** roller skates, Speedo, Nivia, PlayStation 2, Angry Birds.
10. **On the Road:** a Hero bicycle, Chetak, Splendor, Activa, Maruti 800, Bullet.

## Research status

All the field notes live in [`js/products.js`](js/products.js). Every figure is a first pass that is still being checked against its sources. Where a company does not publish a number, the card says so. The positions on the need-versus-want chart are first-pass judgements, not measured data.

## Run it locally

```powershell
.\tools\serve.ps1 -Port 5510
```

Then open http://localhost:5510/. It needs a local server rather than opening the file directly, because the page reads the map image.

## How it's built

- One static page with no build step:
  - `index.html`
  - `js/app.js`: the journey (camera, bridges, pathfinding, walking, the chart, journal, story)
  - `img/island.png`: the painted island
  - `js/doodles.js`: product doodles
  - `js/products.js`: the research data
- The island is a hand-painted image (`img/island.png`, shown at 1.75x). The code reads it by colour:
  - blue is water, water between two different lands is a river, and the rest is sea
  - each large dry area is one land, matched to the category whose `at` point (in `js/products.js`) is nearest
  - bridges go wherever two neighbouring lands come closest across a river
  - to use a different painting, replace the image, update `ART` in `js/app.js` with its size, and move the `at` points
- Dr. V finds his route by searching a grid of walkable ground. Water blocks him and the bridges let him cross. The route is then straightened so he walks naturally.
- Dr. V is a small pixel-art figure redrawn frame by frame. His legs and arms swing in step with the distance he actually walks, so his feet never slide, and he eases in and out of a walk.
- Pan and zoom use d3-zoom.
- Fonts: Instrument Serif for headings, Inter for everything else.

Inspired by the storytelling of The Pudding's "Happy Map" and the pixel figures of their "teenagers" story. The art, characters, data and code here are original. Products are drawn as generic shapes, without brand logos.
