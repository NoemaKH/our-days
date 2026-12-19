# Our days

A 99-day shared calendar for two people. To cross off a day, each of you draws one half of an X by hand on your own phone. Your real strokes meet on the calendar, and when the second line lands, the X is complete.

Every day of the 99 brings:

- **A quote** from a poet, writer, philosopher, theologian or artist, veiled until you open it.
- **A journal prompt** on conscious partnership, somatic work, tantra, the cosmos, energy, relationship science, or memory and the record. Each one carries its source and a label for what kind of source it is (see below).
- **A piece of media you can take in within two minutes**: a painting, a song, a short poem, a short film or a picture from space, rotating day by day, each with one line on why it's worth the time. Longer pieces say which two minutes to take.

Birthdays and an anniversary get their own quote, prompt and media. Your partner's reflection on a day opens once you've drawn your own half.

*Made by Ousios with Claude. Claude chose and cited every quote, prompt and link; belief traditions are cited from their own texts, not offered as fact, and none of this is therapy. Showing up for each other stays with you two.*

## What the source labels mean

| Label | Meaning |
|---|---|
| Peer-reviewed research or scholarship | A journal article or academic book. Cited by author, journal and year. |
| Clinical writing | A clinician's or researcher's practice model (Levine, Hendrix, Gottman's books). Informed by research, not itself a trial. |
| Classic text | A primary text: scripture, sutra, tantra, philosophy, poetry. Cited by work and, where known, verse. |
| Belief tradition | A system cited from its own founding texts (Theosophy and the Akashic records, the chakra system, qi, Reiki). Offered as a lens, not as established fact. |

## The eight faces

The app is a cube. Swipe left or right to turn the ring of six (Day, Calendar, Together, Play, Sketchbook, Sky), or use the bar along the bottom; tap the cube in the header to see all eight.

- **The day:** the day's quote (sealed until opened), a journal prompt, a piece of media, the drawing pad, your reflection and one line of appreciation.
- **Our calendar:** the 99 days, progress, and a fern print that develops one leaflet for each day you both cross off.
- **Together:** a heartbeat to send, a circle to hold and breathe together (both phones on one 10-second cycle), and sealed letters that open on a chosen day.
- **Play:** two-player cribbage to 121, live or one move at a time. The board is a whirlpool that is also a galaxy: each of you has an arm, and the 121st hole is the moon at its centre. The deck is drawn in a woodblock (ukiyo-e) manner with spirits of the northern wood: spruce, camellia, maple and a fairy ring for the suits, a fox (Kitsune), a crane (Tsuru) and an elk (Elg) for the court, and a folk spirit on each ace (a nisse, a kodama, a shika deer and a tusse). The server deals and checks every move. While the face is open each phone looks for the other's move every few seconds; away from it, the Play button shows a dot (and the widget a line) when it's your move. The show is counted aloud the traditional way, each count pegged in turn, and a scorecard keeps every hand and game (a game set aside with "Start a new game" is noted, and the other phone is told). If the other player deals on or starts a new game while you're away, the hand or game you missed waits for you once, and "Since you last looked" lists their moves. All the art is original and drawn in code (`public/crib-art.js`); the rules are in `public/crib.js`.
- **Sketchbook:** two pages. *Doodle together* is one shared sketchbook page you both draw on, each choosing an ink (seven) and a pen (fine, bold or a watercolour wash). Each line is sent when your finger lifts; while the page is open the other phone looks every second and a half and draws new lines in at about the speed they were drawn, and away from it the bar's Sketch button wears a dot. You can undo your own last line, never the other's. "Turn the page" keeps the finished page for the keepsake and opens a fresh one on both phones. *Pet love book* holds one photo of your pet(s) from each of you a day, taped in as polaroids with a handwritten caption; the photo is shrunk on the phone before it's sent, the other's photo "develops" the first time you see it, and earlier days collect below as pages of their own. Both doodle pages and pet photos go into the keepsake.
- **The sky:** the Moon's phase, planets to look for, eclipses, and transits (labelled as a belief tradition).
- **Our charts:** a birth chart for each of you with an in-depth reading (sect, chart ruler, elements, each planet's sign, house, dignity and aspects), annual profection years, and a shared page that opens on today's closest contact with one shared question (answered in its own box on the Day page, each answer opening once both have shared or the day is over), then how your charts meet (aspects, house overlays, Ptolemy's old luminary test) and a midpoint composite. Each claim is cited to the tradition's own texts (Ptolemy, Valens, Lilly, Hand), and the page also summarises what controlled studies have found (Carlson 1985; Ertel 2009; Dean and Kelly 2003). Belief tradition, not fact.
- **Keepsake and settings:** a printable book of your days (with your pet photos on their days, and every doodle page), sharing links, dates and birth details.

Small extras in the Sketchbook: a doodle prompt of the day (an invitation, never a rule); a heart, paw or spark you can leave on the other's photo or on a doodle page; a "send a paw" nudge from the other's empty polaroid, once a day; a streak counting the days in a row both pets are in the book; and soft sounds made on the phone itself (no sound files), sharing one switch with Play and muted by the iPhone's silent switch.

## On the Home Screen, and as a widget

**Home Screen app.** In Safari, tap Share, then Add to Home Screen. iPhone gives the Home Screen app its own memory, so the first time it opens it asks for this phone's link: copy "Link for this phone" from Settings and sharing (in Safari) and paste it once.

**Widget.** `public/widget/our-days.js` (served at `/widget/our-days.js`; Settings has a Copy button) is a widget for [Scriptable](https://scriptable.app), a free iPhone app. It shows the day, both lines as they were drawn, the day's quote, and on the large size the day's prompt; Lock Screen sizes show the day and whether you've both drawn. Paste the script into Scriptable, run it once and paste this phone's link (it's kept in the phone's Keychain, not in the script), then add a Scriptable widget and choose "Our days". The widget only reads; iPhone decides how often it refreshes. Type `cribbage` in the widget's Parameter (Edit Widget) for the cribbage board instead: both pegs where they stand and whose move it is, and a tap opens the game. `node scripts/test-widget.mjs` runs it against the local server with stand-ins for Scriptable's APIs.

## How it works

- **No accounts.** Creating a calendar makes a random 32-character code. The creator gets an invite link (`/#join-<code>`) to send their partner. Anyone holding that link can join as the partner, so it is sent to one person only.
- **What is stored:** the two first names you enter, day one, the month and day of birthdays and an anniversary, optional birth details for the charts (date, time, and a place rounded to about a kilometre), each stroke you draw (up to 40 points) and how long it took, reflections, appreciations, sealed letters (the server returns a letter's text to nobody, the writer included, before its day), the time of the last heartbeat, the current cribbage game with your record, every line drawn on the doodle pages (its points, ink, pen and how long it took), and the pet photos with their captions (a photo up to 1280 pixels on its long side and a small copy for the book, both JPEG, re-encoded on the phone, which also drops the photo's location and camera details). Each phone is sent only its own cards, but both phones hold the same code, so this keeps an honest game honest rather than locking anyone out. Only a SHA-256 hash of the code is stored, and the code travels in a request header, never in a URL query.
- **Where:** Postgres (Neon). Without a database the app still works, saving to one phone only.
- **Front end:** plain HTML, CSS and JavaScript in `public/`. No framework and no build step for the app itself.

## Deploy your own

1. Fork this repository and import it into Vercel.
2. In the Vercel project, open **Storage**, create a **Neon** Postgres database and connect it. That sets `DATABASE_URL`. Tables are created on first use.
3. Deploy. Open the site, fill in the setup form, and send the invite link.

## Develop

```sh
npm install
npm run dev        # http://127.0.0.1:5178, in-memory store, nothing kept
npm test           # API, sky, widget and cribbage-rules checks
node scripts/e2e.js   # two-partner browser test in headless Chrome (FRAME=360 for phone width)
node scripts/e2e-crib.js   # a cribbage game in headless Chrome: one phone on screen, the other through the API (AXE=path/to/axe.min.js adds an accessibility run)
```

## Change the content

The content is plain files in `content/`:

- `quotes-base.cjs` and `quotes-more.cjs`: 99 quotes, `{t, a, s}`.
- `prompts.cjs`: 14 or 15 prompts per theme plus the special days, each `{text, source, basis}`.
- `media.tsv`: kind (art, music, poem, video, cosmos), title, creator, URL and a one-line note. Each link goes to the work itself: the holding museum's page (or Google Arts & Culture), the full poem on poets.org or the Folger, a recording or film on the artist's, label's or institution's own YouTube channel, or the NASA/ESA image page. Every URL was checked on 2026-12-15 (HTTP status and page title; YouTube by its oEmbed title and channel). Links can still move or be region-locked later.

Then run `npm run build:content`, which writes `public/days.js` and refuses to build if any count is off.

## License

Code: MIT (see `LICENSE`). The Ousios name and fern mark are not covered by the license, and quoted words belong to their authors.
