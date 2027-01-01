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

The canvas is split into a grid of small squares, about 9 pixels each. For every square, the code measures how bright that patch of the photo is, and picks a character from `" .:-=+*#%@"`. Brighter patches get denser characters, because the letters are light on a dark page.

When the pointer moves over the photo, squares near the pointer are removed. Each removed square can become a falling letter: it drops with gravity, drifts a little sideways, spins, and fades near the bottom of the terminal.

The hole does not stay forever. After about two and a half seconds, the missing squares fade back in.

Under the adult photo sits the baby photo. Where squares have fallen out, you can see the baby picture through the hole. If a large part of the portrait falls away at once, a tiny label `alex v0.1` appears for a moment.

The baby photo is an easter egg, not a second portrait for everyday view.

If `me.jpg` or `baby.jpg` is missing, the canvas loads a placeholder drawing instead, and the same effect still runs.

The drawing loop uses `requestAnimationFrame`, which asks the browser to paint once per frame. The canvas size is multiplied by `devicePixelRatio` so the photo stays sharp on high-density screens. The number of falling letters is capped so a phone does not have to draw hundreds of them.

## Glitter and grain (`js/background.js` and CSS)

The grain is an SVG noise filter laid over the whole page at low opacity. It does not catch clicks (`pointer-events: none`).

The glitter is a small set of white specks and a few thin crosses. JavaScript places them at random, and CSS slowly changes their opacity. There are not many of them, on purpose.

Three very soft gray glows drift behind the page, slowly enough that you mostly feel them rather than watch them.

## Reduced motion

If the visitor turns on “reduce motion” in their system settings, the falling letters, glitter twinkle, ripple, and drifting glow animations stop. The name switch, language toggle, and the rest of the page still work.
