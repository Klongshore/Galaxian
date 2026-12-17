# Scarecrow Stand

An original arcade shooter for the browser. It's dusk on the farm, and a flock of crows,
rooks and ravens is gathering over the cornfield. You are the scarecrow on a little hay
cart, and your only defence is a pocket full of acorns.

Everything here is original: the name, the characters, the art (all drawn in code on a
canvas), the sound effects (made on the fly with the Web Audio API) and the waves.

## How it plays

- The flock gathers in rows at the top of the sky and sways from side to side.
- Birds peel off the edges of the flock, curl out in a loop and dive at your cart,
  dropping pinecones on the way down. A bird that misses flies off the bottom of the
  screen, comes back in from the top and settles into its place again.
- A **raven** sometimes dives with the two **rooks** beside it as escorts. Down the
  escorts first and the raven is worth far more.
- You can only have **one acorn in the air at a time**, so make each throw count.
- Clear every bird to finish the day. Each new day the birds dive more often, fly faster
  and drop more pinecones. When only a few birds are left, they all get bolder.
- You start with 3 scarecrows. You get an extra one at 8,000 points and then every
  25,000 points (up to 6 at once). After losing one, the next scarecrow blinks for a
  moment and can't be hit.
- Your top 5 scores are saved in your browser with the date.

### Points

| Bird  | Sitting in the flock | In flight |
|-------|---------------------:|----------:|
| Crow  | 30                   | 60        |
| Rook  | 50                   | 100       |
| Raven | 80                   | 160       |

A raven diving with escorts is worth 250, or 500 if you downed one escort first,
or 1,000 if you downed both escorts first.

## Controls

| Action        | Keyboard                    | Mouse                 | Touch                     |
|---------------|-----------------------------|-----------------------|---------------------------|
| Start         | Enter or Space              | Click                 | Tap                       |
| Move          | Left/Right arrows or A/D    | Move the mouse        | Drag a finger             |
| Throw acorn   | Space, Z, X, W or Up arrow  | Click or hold button  | Hold your finger down     |
| Pause         | P or Esc                    | Pause button, top right | Pause button, top right |
| Sound on/off  | M                           | Speaker button        | Speaker button            |

The game pauses by itself if you switch to another tab or app.

## Running it

There is no build step. Open `index.html` in a browser, or serve the folder:

```sh
npm start
```

That runs a small local web server (`http-server`) and prints the address to open.

## Tests

The tests use Node's built-in test runner (Node 18 or newer), so there is nothing to install:

```sh
npm test
```

They cover the game rules (formation, dives, escorts, scoring, lives, days, pausing),
the saved top 5 scores, and a run of the real page scripts in a pretend browser
for several minutes of play with keys and with touch.

## Putting it on GitHub Pages

1. On GitHub, open this repository and go to **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Pick the **main** branch and the **/ (root)** folder, then press **Save**.
4. After a minute or two the game is live at
   `https://<your-user-name>.github.io/<repository-name>/`.
   The repository name part of that address is case-sensitive.

## Files

- `index.html`, `style.css`: the page
- `src/config.js`: the numbers that tune the game
- `src/logic.js`: the game rules, with no drawing, so they can be tested
- `src/scores.js`: the top 5 scores
- `src/render.js`: all the drawing
- `src/audio.js`: the sound effects
- `src/input.js`: keyboard, mouse and touch
- `src/main.js`: starts the game and runs the loop
- `test/`: the tests
