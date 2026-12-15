# QA checklist

## Hinglish
- [ ] Select IRVHIN and Genesis 1.
- [ ] Select Hindi and confirm Devanagari.
- [ ] Select Hinglish and observe loading status.
- [ ] Network request `/api/dev/bible-transliterations` returns 200.
- [ ] Response is an array of `{verse_number, verse_text}` records.
- [ ] Verse text renders in Roman script.
- [ ] Empty/error response is visible and does not pretend Hinglish loaded.
- [ ] Switching chapter reloads the matching transliterations.
- [ ] Switching to WEBU does not show Hindi/Hinglish script controls.
- [ ] Bookmarks/highlights remain attached to the original verse IDs.

## Responsive
- [ ] 320 / 360 / 375 / 393 / 430 px mobile widths.
- [ ] 600 / 768 px tablet widths.
- [ ] 1024 / 1280 / 1440 / 1920 px desktop widths.
- [ ] Portrait and landscape.
- [ ] Sidebar opens/closes on mobile.
- [ ] Home hero/card text does not clip.
- [ ] Bible controls wrap without overlapping.
- [ ] Verse text wraps; verse actions remain reachable.
- [ ] Chat composer and journal editor fit.
- [ ] Settings and modal content fit.
- [ ] No unexpected horizontal scroll.
