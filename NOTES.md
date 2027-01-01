# How it works

A short guide for reading this site. Each interactive piece is a small JavaScript file.

## Name switch (`js/name-switch.js`)

The blue **A** is a real `<button>`. You can drag it with a mouse or a finger, or focus it and press Enter or Space.

While you drag, the letter follows the pointer. The farther you pull, the more it stretches and tilts, like a rubber band. When you let go, it springs back to its place.

After it springs back, the site switches language. **ALEX** becomes **អេឡិច**, and every sentence on the page changes too. Drag the Khmer letter to switch back.

The chosen language is saved in `localStorage`, so a refresh keeps it. The page also sets `<html lang="en">` or `<html lang="km">`, which helps screen readers and tells the CSS to use the Khmer font.

In Khmer, **អ** and the vowel **េ** are drawn as one cluster. That is why the blue part is **អេ**, not **អ** alone.

The strings live in `js/strings.js`. If a Khmer sentence sounds wrong, that is the file to edit.

## Ripple

When the name switches, a few thin circles grow out from the letter and fade, like rings on still water. They are just `<span>` elements with a CSS animation. If the computer asks for reduced motion, the rings are skipped.

## ASCII falling and healing (`js/terminal.js`)

The terminal does not show the photo as a normal `<img>` on top. It draws the photo onto a `<canvas>`.

The canvas still measures the photo in a small grid, about 17 pixels each. For every square, the code picks a character from `" .:-=+*#%@"` based on brightness. Brighter patches get denser characters, because the letters are light on a dark page.

When the pointer moves over the photo, a soft round brush opens a hole. The edge fades, so the hole does not look like a hard square. Large cyan letters from that area fall with gravity, drift a little sideways, spin, and fade near the bottom of the terminal. The letters are bright `#7FE3FF`, with a soft glow, so the fall is easy to see.

Inside the hole you see the dark terminal background, plus a faint ASCII drawing of the same selfie. No second photo appears there.

The hole does not stay forever. After about two and a half seconds, the photo fades back in.

If `me.jpg` is missing, the canvas loads a placeholder drawing instead, and the same effect still runs.

The drawing loop uses `requestAnimationFrame`, which asks the browser to paint once per frame. The canvas size is multiplied by `devicePixelRatio` so the photo stays sharp on high-density screens. The number of falling letters is capped so a phone does not have to draw hundreds of them.

## Glitter and grain (`js/background.js` and CSS)

The grain is an SVG noise filter laid over the whole page at low opacity. It does not catch clicks (`pointer-events: none`).

The glitter is a small set of white specks and a few thin crosses. JavaScript places them at random, and CSS slowly changes their opacity. There are not many of them, on purpose.

Three very soft gray glows drift behind the page, slowly enough that you mostly feel them rather than watch them.

## Reduced motion

If the visitor turns on “reduce motion” in their system settings, the falling letters, glitter twinkle, ripple, and drifting glow animations stop. The name switch, language toggle, and the rest of the page still work.
