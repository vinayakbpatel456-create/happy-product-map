# The Happy Product Map

**A research project by Vinayak Patel · tool #2 of 20.**

Everyday products people love, mapped by category. Each land on the island is one kind of product, laid out in the order of an ordinary day, from the bathroom shelf in the morning to the open road. Dr. V, the product doctor, starts in the middle of the island, in Bath & Morning Care. There are 100 products in 11 lands, split by winding rivers with bridges between them.

For every product you get:

- the one reason it won
- the marketing that kept it on shelves
- how long it has lasted

## How to play

- **Walk:** use the arrow keys or WASD (hold Shift to run), or click or tap anywhere on land. Dr. V finds his own way there, over the bridges.
- **Visit:** walk up to a product, or click it, and Dr. V's field notes open.
- **Next stop** walks to the nearest unvisited product in the first unfinished land.
- **Near a product, its name lights up** under it. Click the product to open its field notes; nothing pops up on its own.
- **Music** starts on the first click (browsers block sound before that); the ♪ button turns it off and the choice is remembered. It is our own arrangement of the traditional folk song "House of the Rising Sun" (public-domain tune), played live in the browser: picked guitar, organ melody and drums that join in. This is the version Vinayak chose; do not change it. While Dr. V speaks it drops almost to silence.
- **Dr. V's voice:** all 117 lines in `voice-script.csv` are recorded with Kokoro (a free, open-source voice model, Apache 2.0, voice `am_puck`, raised slightly so he sounds about 20) in `audio/voice/`. To re-record, start the server and open `/tools/voice-gen.html` (add `?only=land-bath` for one line, `?voice=am_liam&up=1.05` for another voice), then run `powershell -ExecutionPolicy Bypass -File tools/make-voice-manifest.ps1`. Vinayak can record any line himself at `/tools/record.html`: his takes are saved as `me-*.wav` and always play first. They stay on his computer (see `.gitignore`) until he chooses to publish them.
- **Bridges:** every pair of neighbouring lands has a wide bridge (long borders get two). Walk into a river with the arrow keys and Dr. V heads for the nearest bridge that way and crosses it.
- **Dr. V’s voice** speaks only his story and his point of view: the opening of his story, his thought on managing each kind of product as he enters a land, and his lesson ("My take on …") when you open a product. The music drops almost to silence while he talks. His words show as a caption with the spoken word lit up. The Voice button turns him off.
- **The chart in the corner** places every product by need versus want and by every day versus now and then. A square marks the product you are at or nearest to. Click a dot to walk there, or hide the chart with the – button. Zoom with the + and − tiles in the bottom-right corner.
- **The Field Journal** tracks your progress by land and explains the research method.

Progress is saved in the browser.

## The 11 lands

In walking order: Bath & Morning Care (9, in the middle), Grooming & Fragrance (10), Food & Snacks (10), Footwear (9), Phones & Screens (10), Drinks & Bottles (10), Sports & Games (10), Clothes & Wearables (9), Stationery & Office (9), Home & Kitchen (8) and On the Road (6).

## Research status

All the field notes live in [`js/products.js`](js/products.js). Every figure is a first pass that is still being checked against its sources. Where a company does not publish a number, the card says so. The positions on the need-versus-want chart are first-pass judgements, not measured data.

## Run it locally

On Windows, double-click **Open Happy Map.cmd**. It starts the local server and opens http://localhost:5520/, an address used only by this project. By hand:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1
```

## How it's built

- One static page with no build step:
  - `index.html`
  - `js/app.js`: the journey (camera, bridges, pathfinding, walking, the chart, journal, story)
  - `js/products.js`: the research data
  - `js/uses.js`: what each product is for, the side-by-side comparisons, and Dr. V’s first four discoveries
  - `js/voice.js` and `js/music.js`: Dr. V's voice and the music
- The pictures are made by small pages in `tools/`, opened from the local server:
  - `bake-map.html` turns the painted island (`img/island.png`) into `img/map.webp`: calm, flat facets in one soft tone per land, no trees or texture, so the products carry the colour. It also writes `img/lands.png`, which says which land every spot belongs to. Blue in the painting is water; each large dry area is matched to the category whose `at` point (in `js/products.js`) is nearest.
  - `render-products.html` photographs the 100 product models in `tools/products3d.js` (three.js) into `img/products/`.
  - `render-drv.html` does the same for Dr. V: one standing frame and 12 steps of a walk.
- Products share each land evenly: each looks for the spot furthest from its neighbours, the label, the bridges and the shore, until nothing improves.
- Dr. V finds his route by searching a grid of walkable ground. Water blocks him and the bridges let him cross. The route is then straightened so he walks naturally.
- Dr. V's frame changes with the distance he actually walks, so his feet do not slide, and he eases in and out of a walk.
- Pan and zoom use d3-zoom.
- Fonts: Instrument Serif for headings, Inter for everything else.

Inspired by the storytelling of The Pudding's "Happy Map". The art, characters, data and code here are original. Products are drawn as generic shapes, without brand logos.
