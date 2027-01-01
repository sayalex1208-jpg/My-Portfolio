# Say Alex — personal portfolio

This is my personal site: a quiet, one-page portfolio with a name that can switch between **ALEX** and **អេឡិច**, and a terminal photo that falls apart into ASCII when you move over it.

I am a second-year Software Engineering student in Phnom Penh. The site is plain HTML, CSS, and JavaScript. There is no framework and no build step.

## Run it locally

You can open `index.html` in a browser. Some browsers are stricter with JavaScript modules when the page is opened as a file, so a tiny local server is more reliable:

```bash
python3 -m http.server
```

Then visit [http://localhost:8000](http://localhost:8000).

## Photos

Real photos live in `images/`:

- `me.jpg` — selfie, head and shoulders
- `baby.jpg` — baby photo, similar framing (the terminal easter egg)
- `studying.jpg` — writing / learning
- `coffee.jpg` — iced coffee by a window
- `highschool.jpg` — class group photo

If a photo is missing, the page falls back to a simple `placeholder-*.svg` drawing. See `images/README.md`.

## GitHub Pages

1. Open the repo on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Set the branch to **main** and the folder to **/ (root)**.
5. Save.

The live URL will be [https://sayalex1208-jpg.github.io/My-Portfolio/](https://sayalex1208-jpg.github.io/My-Portfolio/).

## How the interactive bits work

See [NOTES.md](NOTES.md) for a plain-language walkthrough of the name switch, the ripple, the falling ASCII, and the background.
