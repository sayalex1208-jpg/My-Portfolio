# How it works

A short guide for reading this site. Each interactive piece is a small JavaScript file.

## Name switch (`js/name-switch.js`)

The blue **A** is a real `<button>`. You can drag it with a mouse or a finger, or focus it and press Enter or Space.

While you drag, the letter follows the pointer with a spring. It tilts and stretches a little. If you let go too early, it springs back and the name stays the same. If the drag is long enough, the letter dissolves into small sparkles and re-forms as the other name.

**ALEX** becomes **អេឡិច**. Every translatable line fades out in about 90ms, swaps to the new language while invisible, and fades back in over about 110ms. The lines move together, with no stagger. The big name is left out of that fade and keeps its own morph. The text fonts are self-hosted in `fonts/` and preloaded. The fade waits until the next language font is ready, including when switching back to English. Drag the Khmer letter to switch back.

The chosen language is saved in `localStorage`, so a refresh keeps it. The page also sets `<html lang="en">` or `<html lang="km">`, which helps screen readers and tells the CSS to use the Khmer font.

In Khmer, **អ** and the vowel **េ** are drawn as one cluster. That is why the blue part is **អេ**, not **អ** alone.

The strings live in `js/strings.js`. If a Khmer sentence sounds wrong, that is the file to edit.

## Ripple

When the name switches, a few thin circles grow out from the letter and fade, like rings on still water. They are just `<span>` elements with a CSS animation. If the computer asks for reduced motion, the rings are skipped.

## ASCII falling and healing (`js/terminal.js`)

The terminal does not show the photo as a normal `<img>` on top. It draws the photo onto a `<canvas>`.

The canvas still measures the photo in a small grid, about 17 pixels each. For every square, the code picks a character from `" .:-=+*#%@"` based on brightness. Brighter patches get denser characters, because the letters are light on a dark page.

When the pointer moves over the photo, the break starts at that point and spreads outward. The edge fades, so the hole does not look like a hard square. Large letters from that area fall with gravity, drift a little sideways, spin, bounce, and settle at the bottom of the terminal, then fade. Each letter picks a terminal color at random: green `#4ADE80`, blue `#5AB0FF`, red `#F87171`, yellow `#FACC15`, or cyan `#7FE3FF`, with a soft glow.

Inside the hole you see the dark terminal background, plus a faint ASCII drawing of the same selfie. No second photo appears there.

The hole does not stay forever. After about two and a half seconds, the letters fly back to their places and the photo returns.

## Terminal buttons

The three dots are real close, minimize, and zoom buttons, like a small macOS window. Close hides the terminal and leaves an “open terminal” pill. Minimize folds it into the title bar. Zoom enlarges it over a dimmed page. Escape, the backdrop, or zoom again returns it.

## Name sparkle

Small white and gray sparkles sit on the edges of **ALEX** and **អេឡិច**, with a soft gray glow. They are redrawn after the name switches.

If `me.jpg` is missing, the canvas loads a placeholder drawing instead, and the same effect still runs.

The drawing loop uses `requestAnimationFrame`, which asks the browser to paint once per frame. The canvas size is multiplied by `devicePixelRatio` so the photo stays sharp on high-density screens. The number of falling letters is capped so a phone does not have to draw hundreds of them.

## Starry night and grain (`js/background.js` and CSS)

The grain is an SVG noise filter laid over the whole page at low opacity. It does not catch clicks (`pointer-events: none`).

The background is a starry night. Stars are a little brighter than the quiet pass, and there are more of them again. A handful of brighter ones have a soft cross-glare. A shooting star crosses every few seconds as a quick bright streak with a tail. Fireflies drift slowly: about 7 on a wide screen and 4 on a phone. Canvas drawing stays at a low pixel ratio, and motion pauses when the tab is hidden.

Three very soft gray glows still drift behind the page, slowly enough that you mostly feel them rather than watch them.

## School logos

The education rows show the official CamTech seal and the official IFL lockup on small light chips. The chips fade in on scroll, and lift slightly on hover or tap.

The CamTech file came from camtech.edu.kh. The IFL site does not publish a standalone logo file, so the lockup was taken from the IFL Strategic Plan 2026–2030 cover linked on the official IFL page.

## About text

The About paragraph now says Alex learns best by building. The Khmer version of that sentence is flagged in `js/strings.js` for Alex to review.

The hero has a quiet line under the tagline: “Usually found with an iced coffee, a code editor, and too many open tabs.” The About coffee line is now “The quiet one in the room, usually watching more than talking.” Both Khmer versions are flagged in `js/strings.js` for Alex to review.

## Below the terminal

Each section label types itself out when it scrolls into view, with a blinking cursor, then the section content slides up. The education timeline line draws as you scroll, and each dot lights when the line reaches it. Project cards get a soft light sweep on hover or tap.

Skills are a slow marquee of official logos from Simple Icons, saved in `images/tech/`. The logos stay light gray until hover or tap, then show their brand color. Simple Icons and Devicon have no generic machine-learning mark. The scikit-learn mark is a dense wordmark that does not read at this size, so that item uses the official PyTorch logo.

## Reduced motion

If the visitor turns on “reduce motion” in their system settings, the falling letters, star twinkle, shooting stars, fireflies, ripple, name sparkles, language fade, section typing, and drifting glow animations stop. The language then swaps at once. The name switch, language toggle, terminal buttons, and the rest of the page still work.
