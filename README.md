# Life OS

A personal app whose home screen is a night desert. Everything is sand, and only the doorways have colour.

![Two standing stones with glowing doorways and a moon made of sand](images/home.png)

- **The moon is today.** It holds 86,400 grains, one for every second of the day, and one falls each second. By midnight it is gone.
- **The doorways are the tabs.** Each name and its live number are cut through the stone, so the light behind shines out and lands on the sand.
- **Someone is walking there.** Point at a doorway and the figure goes to it, leaving footprints that the wind fills in.
- **The sand is real enough to draw in.** Drag a finger or the mouse across it.
- **The moon has a secret.** Hold it.

Behind the doors are two small apps: a to-do list with families, routines and a 14-day deadline strip, and a calorie, macro and water tracker you type food into.

| | | |
|---|---|---|
| ![The home screen on a phone](images/phone.png) | ![The to-do list](images/tasks.png) | ![The macro tracker](images/macros.png) |

![Flying through a doorway](images/doorway.png)

![The moon's grains rearranged into a compass](images/compass.png)

All the tasks, foods and targets here are invented examples.

## Try it

It is plain HTML and JavaScript, with nothing to install or build. The page loads its parts in frames, so it needs a small local server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. You need a browser with WebGL2, which any recent one has.

Nothing you change is saved: reload and the examples come back. Calorie estimates return the same example answer, because outside Claude there is no AI connected.

| Key | What it does |
|---|---|
| Arrow keys, Enter | Pick a doorway and go in |
| T, M | Open Tasks or Macros |
| C, held | The same as holding the moon |
| Escape | Go back to the desert |

## How it works

The desert is raw WebGL2, with no libraries, models or image files.

| File | What is in it |
|---|---|
| `index.html` | The page around everything: the tab row, the live numbers, and what the apps may use |
| `desert.js` | The layout, dunes, walking figure, footprints, clock and controls |
| `shaders.js` | The light, stone, sand, mist, moon and compass |
| `kit.js` | The drawing loop, which lowers its own sharpness on a slow device |
| `tasks.html`, `macros.html` | The two apps, each in its own frame |
| `keys.js` | Moving around with the arrow keys |
| `demo.js` | The invented example data |

- The dunes are worked out once into a texture of heights and slopes, and each pixel is traced against it.
- The moon's grains are moved on the graphics card with transform feedback. The compass is the same grains given new places to be.
- The light from the doorways is solved with formulas instead of many random samples, which keeps it clean and fast.
- The figure is a handful of rounded shapes posed from 19 joints.

It was made to run as a [Claude artifact](https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them), where saving and food estimates work. The ideas and direction came from a person, and Claude wrote the code.
