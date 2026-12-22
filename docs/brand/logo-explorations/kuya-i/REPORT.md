# Kuya i

A tall "i" and a small "i" stand under one graduation cap. The word Iskotify has two i's; the mark is those two letters.

## Hidden elements
- **Tall i:** the cap is its dot, the left page its stem. This is the kuya.
- **Small i:** the amber dot is a head and the right page a shoulder. This is the student.
- **Open book:** the two stems are pages meeting at a spine.
- **Reminder:** the amber dot is the only accent, so it reads as the unread badge.

## Construction
- 512 square. The cap is a 2:1 rhombus, 300 wide. Each page is 100 wide on a centred spine.
- One gap of 24 runs along the spine, under the cap and around the dot. The left page is cut parallel to the cap. All page curves share one arc.
- The small i leans 3 units toward the spine so its head sits close to the kuya.
- `reduced.svg` (16-32px) is redrawn: gap 32 (3/48), wider cap, larger dot, tighter corners.
- `icon.svg` is what the launcher shows (72dp): shapes stay inside the 66/72 circle. For the full 108dp canvas use `adaptive-foreground.svg`, where they stay inside 66/108.
- Lettering is drawn from outlines. The I wears the cap and the i carries the amber dot; I, k, t and i take the page's slanted cut. In the lockup the I drops its cap, so there is only one.

## Weaknesses
- At first glance some people will see a box or a lantern before the cap and book. The amber dot does much of the work; one-colour versions lose the reminder cue.
- At 16px it is a cap over a figure; the book and the two i's are gone.
- In `wordmark.svg` the capped I can look like an accented Î at small sizes. Use the lockup there.
- It drops Kuya Baw. The carabao would live on as the mascot only.

## Resemblance risks
- Cap, book and person are common in education logos; what is distinct is the two nested i's. The flat rhombus over two faces has a distant relation to isometric box marks.
- It shares nothing with the marks listed in the brief. No trademark or reverse-image search was done.

Source: `_work/build.mjs` regenerates every SVG.
