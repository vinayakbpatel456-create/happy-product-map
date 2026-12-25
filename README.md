# The Happy Product Map

**A research project by Vinayak Patel · tool #2 of 20.**

**[▶ Open the live map](https://vinayakbpatel456-create.github.io/happy-product-map/)**

Everyday products people love, mapped by category. Each land on the island is one kind of product, laid out in the order of an ordinary day, from the bathroom shelf in the morning to the open road. Dr. V, the product doctor, starts in the west, in Bath & Morning Care. There are 100 products in 11 lands, split by winding rivers she can wade across anywhere.

For every product you get:

- the one reason it won
- the marketing that kept it on shelves
- how long it has lasted

## How to play

- **Go anywhere:** click any product or any spot on land and Dr. V dashes there in about half a second, however far it is. Or steer her with the arrow keys or WASD (hold Shift to run). Rivers do not stop her; only the open sea does.
- **Look around:** drag the map at any distance, scroll or pinch to zoom.
- **Visit:** click a product and its field notes open at once.
- **Next stop** walks to the nearest unvisited product in the first unfinished land.
- **Near a product, its name lights up** under it. Click the product to open its field notes; nothing pops up on its own.
- **Music** starts on the first click (browsers block sound before that); the ♪ button turns it off and the choice is remembered. It is our own arrangement of the traditional folk song "House of the Rising Sun" (public-domain tune), played live in the browser: picked guitar, organ melody and drums that join in. It plays at a middle speed Vinayak asked for (`EIGHTH` in `js/music.js`). While Dr. V speaks it drops almost to silence.
- **Dr. V's voice:** her 14 lines in `voice-script.csv` (the same words as `js/story.js`) are recorded slowly, with pauses, in a warm voice with Kokoro (a free, open-source voice model, Apache 2.0, voice `af_heart`, softened so nothing sounds sharp) in `audio/voice/`. To re-record, start the server and open `/tools/voice-gen.html` (add `?only=land-food` for one line, `?voice=am_liam&up=1.05` for another voice), then run `powershell -ExecutionPolicy Bypass -File tools/make-voice-manifest.ps1`.
- **Dr. V says very little.** The visitor is the explorer, so she says a hello of three lines (skippable, “Meet Dr. V” plays it again) and then one line about a land the first time you open a product in it. Walking around is silent, and opening another product stops the line before it. Products are never read aloud. The music drops almost to silence while she talks.
- **The big picture** (button at the top, or under the small chart) lines all 100 products up to answer three questions: why they won, when they began, and need or want. Every mark is a product; click one to walk to it on the map.
- **The chart in the corner** places every product by need versus want and by every day versus now and then. A square marks the product you are at or nearest to. Click a dot to walk there, or hide the chart with the – button. Zoom with the + and − tiles in the bottom-right corner.
- **The Field Journal** tracks your progress by land and explains the research method.

Progress is saved in the browser.

## The 11 lands

In walking order: Bath & Morning Care (9, in the middle), Grooming & Fragrance (10), Food & Snacks (10), Footwear (9), Phones & Screens (10), Drinks & Bottles (10), Sports & Games (10), Clothes & Wearables (9), Stationery & Office (9), Home & Kitchen (8) and On the Road (6).

## Research status

All the field notes live in [`js/products.js`](js/products.js). Launch years and sales figures were checked in December 2026 against the pages in [`js/sources.js`](js/sources.js), which each card links to. Where no figure could be confirmed, the card says so. The main reason each product won, its lesson and its place on the need-versus-want chart are judgements, not measured data.

## Run it locally

On Windows, double-click **Open Happy Map.cmd**. It starts the local server and opens http://localhost:5520/, an address used only by this project. By hand:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1
```

## How it's built

- One static page with no build step:
  - `index.html`
  - `js/app.js`: the journey (camera, pathfinding, walking, the chart, journal, story)
  - `js/products.js`: the research data
  - `js/sources.js`: where each card’s facts were checked
  - `js/big.js`: the big picture, all 100 products in three charts
  - `js/uses.js`: what each product is for and the side-by-side comparisons
  - `js/lines.js`: the line people remember from each product's own ads, with its source. 87 products have one; the other 13 had no line we could confirm, so their cards show a plain sentence
  - `js/story.js`: everything Dr. V says
  - `js/voice.js` and `js/music.js`: Dr. V's voice and the music
- The pictures are made by small pages in `tools/`, opened from the local server:
  - `bake-map.html` turns the painted island (`img/island.png`) into `img/map.webp`: the painting itself with its mountains, trees and blue sea, softened a little so the products stand out. It also writes `img/lands.png`, which says which land every spot belongs to. Blue in the painting is water; each large dry area is matched to the category whose `at` point (in `js/products.js`) is nearest.
  - `render-products.html` photographs the 100 product models in `tools/products3d.js` (three.js) into `img/products/`.
  - `render-drv.html` draws Dr. V in ink and flat colour: standing, 12 steps of a walk, and pointing.
- Products share each land evenly: each looks for the spot furthest from its neighbours, the label and the shore, until nothing improves.
- Dr. V finds her route by searching a grid of walkable ground. Only the open sea blocks her; rivers do not. The route is then straightened so she walks naturally.
- Dr. V's frame changes with the distance she actually walks, so her feet do not slide, and she eases in and out of a walk.
- Pan and zoom use d3-zoom.
- Fonts: Instrument Serif for headings, Inter for everything else.

Inspired by the storytelling of The Pudding's "Happy Map". The art, characters, data and code here are original. Products are drawn as generic shapes, without brand logos.
