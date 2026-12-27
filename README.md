# 2026 Rewind

By Asad Khan.

A wall of moving type, cut by one beat. No framework and no build step.

## Look at it

Double-click `start.cmd` (needs Node). It opens http://localhost:4300.

## The song

The site plays `assets/edit.dat`. Only the opening adds its own sounds, from `sound/zip.js`. It is made from the song in `assets/`, following the plan in `sound/edit.js`.
After changing the plan, delete `edit.dat` and double-click `start.cmd`. It is made again in about a minute.
`.vercelignore` keeps the original song and the tools at home. Only the edit goes online.

## Put it online

    npx vercel --prod

Framework: Other. No build command, no output folder.

## Where things are

- `about.js` who I am, where I worked, contact
- `table.js` the periodic table: every tool, its symbol, its note. `full.js` the list over it, also at `/elements`
- `letters.js` the letters of my name
- `posters/` one file per poster. Dates are in there too, in the line with `id`
- `sound/edit.js` which part of the song plays when
- `main.js` the wall, `case.js` the cuts behind a poster

## How each poster works

- **push** Every letter has a width it wants and a spring that takes it there. All widths are then divided by their sum, so the room is always exactly full.
- **crowd** The word is drawn on a hidden canvas and its pixels become places to stand. A place further to the right gets its person a little later, so every change sweeps across like a curtain.
- **corner** Each letter is a list of points, and one perspective formula moves all of them.
- **slice** The word is painted once into a small hidden canvas, then drawImage copies strips of it to new places. Every letter is a whole number of strips wide, so half of its strips still look like the letter.
- **wait** The word is drawn twice, once huge and once tiny inside the a. Zoom until the tiny one is as big as the first one was, and you can start again without anyone seeing the join.
- **turn** Every letter is cut into thin rows, and each row is drawn as a small box that can turn.
- **look** Each eye is a letter O with a white oval and a black dot inside. A short script says where they look on each beat, and springs do the moving.
- **again** The dance is two lists of poses with a beat next to each. Every letter has a small spring that pulls it into the newest pose.
- **late** Two numbers say where the seat begins and where the E is; the seconds fill whatever is between them, and a spring pulls each number to its place.
- **overprint** Real ink takes light away. So this poster is drawn as a photo negative: globalCompositeOperation lighter adds the inks up on black, and one white rectangle with difference turns it into the print.
- **heavy** Three heights describe the slab. Each letter is a list of points, and every point slides up or down so that the letter exactly fills the space between two edges.
- **type** Each letter is traced into a few hundred dots, and springs between the letters decide where the dots go.
