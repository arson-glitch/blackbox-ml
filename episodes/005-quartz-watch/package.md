# BlackBox Episode 5: "Your watch ticks 32,768 times a second" (the quartz watch)

Prepared by BlackBox Writer, 30 Nov 2026. I fetched every source and every Commons file page myself on 30 Nov 2026 (Europe/Madrid). All quotes are verbatim, except that PDF ligatures ("ﬁ") are written as plain "fi" and superscripts flattened by the PDF are shown as ¹³ / ¹⁵.
Year note for the engineer: in the fact values, years are written as words and flagged [YEAR], so the site formatter doesn't turn them into "1,927". The Lab post also writes years as words (same as Ep4). The VO and social captions use digits, since they don't go through the site formatter.

---

## 0. Verification summary (read first)

| Claim from brief / pitch | Status |
|---|---|
| Quartz watch crystal vibrates at 32,768 Hz | ✅ Verified, but NIST says **"usually 32,768 Hz"**. Always say "usually". NIST also says "like most wristwatches", not all. |
| Divided by 32,768 to get 1-second ticks | ✅ Verified (NIST FAQ) |
| 32,768 = 2¹⁵, so 15 halvings reach 1 | ✅ Arithmetic checked (2¹⁵ = 32,768). Also stated by NIST's own history article (GP350: "32768 Hz (2¹⁵ Hz) and included a 15-stage CMOS divider circuit"). |
| "Your watch **ticks** 32,768 times a second" | ⚠️ **Corrected.** The crystal *vibrates* 32,768 times a second; NIST uses "ticks" for the one-per-second output. On-screen claim and titles say "vibrates", not "ticks". |
| Warren Marrison and J.W. Horton, Bell Labs, first quartz clock | ✅ Verified (NIST history article, NIHF, Guinness). Presented October 1927; 50 kHz crystal. NIST says the invention is "generally credited" to Marrison. ⚠️ The NIST PDF misprints his first name as "William"; NIHF and IEEE/ETHW say **Warren**. Use Warren. |
| Seiko Astron = first quartz watch | ⚠️ **Hedged.** Astron (25 Dec 1969) was the first quartz wristwatch **sold to the public** (IEEE Milestone). NIST's history says the Swiss CEH **Beta 1 prototype (July 1967) "qualifies as the first quartz watch."** Say "first sold", never just "first". |
| Astron ran at 32,768 Hz? | ❌ **No.** Astron ran at **8,192 Hz** with 13 divider stages (Seiko museum, IEEE/ETHW, NIST). 32,768 Hz became the industry standard later, after Girard-Perregaux's GP350 (by 1972), per NIST. Used as the caption bonus: 8,192 is step 2 of our countdown. |
| Watch crystal is a tuning fork | ✅ Verified (Seiko: tuning-fork resonator "still the standard components of the quartz watches made today"; NIST: Astron "used a quartz tuning fork oscillator rather than a bar"). This is Seiko's own claim, so attribute it. |
| Pitch: "the crystal itself (a few millimeters long)" | ⚠️ Not used as a fact. Only source is a Commons uploader's description ("8.2mm x 3mm" can). |
| "15-step halving countdown" | ✅ 15 halvings = **16 numbers on screen** (32,768 plus 15 results, ending on 1). Editor: don't drop the start number or you get 14 steps. |
| Marrison's clock "halved" the frequency | ❌ Don't imply it. His refined clock divided **by 10, twice** (NIST). Halving to 1 Hz is the modern watch method. The script keeps them separate. |
| Superlatives found in sources | Not used: Seiko's "97% of the world's wristwatches", NIST's "about 99%" quartz (2005) (the two conflict), and "one of the most significant inventions of the 20th century". |

---

## 1. Episode facts table

Source keys: **NIST-FAQ** = https://www.nist.gov/pml/time-and-frequency-division/timekeeping-and-clocks-faqs · **NIST-HIST** = M. A. Lombardi (NIST), "The Evolution of Time Measurement, Part 2: Quartz Clocks", IEEE Instrumentation & Measurement Magazine, Oct 2011, hosted by NIST: https://tf.nist.gov/general/pdf/2534.pdf · **NIHF** = https://www.invent.org/inductees/warren-marrison · **ETHW** = https://ethw.org/Milestones:Electronic_Quartz_Wristwatch,_1969 · **SEIKO-IEEE** = https://museum.seiko.co.jp/en/seiko_history/milestone/milestone_03/ · **SEIKO-ASTRON** = https://museum.seiko.co.jp/en/collections/watch_latestage/collect020/ · **GWR** = https://www.guinnessworldrecords.com/world-records/754830-first-quartz-clock

| # | Claim | Value | Source URL | Exact quote |
|---|---|---|---|---|
| 1 | Watch crystal frequency | **usually** 32,768 Hz | NIST-FAQ | "With a quartz clock (like most wristwatches), a piece of quartz crystal is cut and used in an electronic circuit where it vibrates at a certain frequency (usually 32,768 Hz)." |
| 2 | Counting to one second | divide by 32,768 → one-second ticks that advance the seconds | NIST-FAQ | "The frequency is "counted" by dividing it by 32,768 to equal one second 'ticks'. The ticks are used to advance the seconds on the clock." |
| 3 | Why start high | dividing down increases accuracy | NIST-FAQ | "By dividing a high frequency down to a low frequency, the accuracy can be increased." |
| 4 | Error comparison | 0.1 Hz off: pendulum 1 s per 10 s; watch about 0.26 s per day | NIST-FAQ | "if a half-swing of a pendulum is actually 0.1 Hz off, then the grandfather clock will be off by one second in ten seconds. If the quartz frequency on a watch is 0.1 Hz off, the watch will be off by one second in 327,680 seconds or, roughly, 0.26 seconds per day." (Check: 32,768 ÷ 0.1 = 327,680 s ≈ 3.79 days → ≈0.264 s/day ✓) |
| 5 | 32,768 = 2¹⁵ and 15 stages | 15 halvings: 32,768 → 1 | NIST-HIST | "the GP350 that ran at a frequency of 32768 Hz (2¹⁵ Hz) and included a 15-stage CMOS divider circuit." (Arithmetic ✓: 32,768 / 2¹⁵ = 1) |
| 6 | 32,768 becomes standard | after the GP350, by the year nineteen seventy-two [YEAR] | NIST-HIST | "By 1972, the Swiss watch company Girard-Perregaux had introduced a quartz watch movement called the GP350 … Over 50,000 GP350 movements were sold, and the 32768 Hz frequency became the standard for the quartz watch industry [28]." |
| 7 | Squeeze → charge (piezoelectricity) | Pierre and Jacques Curie, the year eighteen eighty [YEAR] | NIST-HIST | "While studying pyroelectricity in 1880, brothers Pierre and Jacques Curie demonstrated that crystals would also produce a charge when mechanical pressure was applied." |
| 8 | Charge → change shape (inverse effect) | the year eighteen eighty-one [YEAR] | NIST-HIST | "In 1881, based on a theoretical suggestion by the French mathematician Gabriel Lippman, the Curies demonstrated that piezoelectricity had an inverse effect: if an electrical charge was applied to the crystal, it would physically strain and change its shape." |
| 9 | Scale today (no superlative used) | billions of oscillators a year | NIST-HIST | "Billions of quartz oscillators are manufactured annually for use inside clocks, watches, mobile phones, computers, radios, and televisions." |
| 10 | Marrison's problem | too fast to count | NIHF | "But, at that time there was no way of counting and displaying the number of vibrations as the frequency was too high." |
| 11 | Marrison's fix | divided electronically, the year nineteen twenty-seven [YEAR] | NIHF | "In 1927 Marrison succeeded in dividing the frequency electronically until it was low enough to drive a synchronous motor. Although his purpose was to determine the frequency accurately by counting the number of vibrations that occurred in a given time, he had incidentally produced the first quartz crystal clock." |
| 12 | Marrison and Horton present it | October, the year nineteen twenty-seven [YEAR]; 50 kHz crystal | NIST-HIST | "At Bell, he worked on quartz frequency standards with his supervisor and colleague Joseph W. Horton. In October 1927, the two presented a paper where they described two new clocks: one referenced to the 100 Hz frequency of an electric tuning fork, the other to the 50 kHz frequency of a quartz crystal [18]. This was the first published account of a quartz clock" |
| 12b | Same, secondary | Bell Telephone Laboratories, New York City; 50,000 Hz | GWR | "It is not clear exactly when they made the clock, but it was first shown to the public at an academic conference in October 1927. The clock used a quartz crystal that oscillated at 50,000 Hz" |
| 13 | Credit | "generally credited" to Marrison (first name: **Warren**) | NIST-HIST + NIHF | NIST-HIST: "The invention of the quartz clock is generally credited to William Marrison." ⚠️ misprint; NIHF page title: "NIHF Inductee Warren Marrison Invented the Quartz Clock"; NIHF: "Born May 21, 1896 - Died March 27, 1980" |
| 14 | Marrison's divider | a "reducing gear": ÷10 twice (not halving) | NIST-HIST | "a frequency divider that, as Marrison wrote, functioned as a “reducing gear”. The frequency was divided twice, each time by a factor of 10" |
| 15 | Refined clock's accuracy | within 0.2 s per day (vs. Naval Observatory, Dec–Jan, the years nineteen twenty-nine/thirty [YEAR]) | NIST-HIST | "Marrison compared his clock to U. S. Naval Observatory time signals during December 1929 and January 1930. The clock was accurate to within 0.2 s per day or less" |
| 16 | Horton's next move | General Radio, the year nineteen twenty-eight [YEAR] | NIST-HIST | "The first commercial quartz clocks were sold by General Radio. Horton had left Bell Labs to join General Radio in 1928, becoming their chief engineer." |
| 17 | Early size | rack-sized | NIST-HIST | "They were intended to be used with quartz frequency standards that often filled large equipment racks." |
| 18 | Many teams tried | seven programs, the years nineteen fifty-five to nineteen sixty-nine [YEAR] | NIST-HIST | "Seven different programs to build a quartz watch were launched between 1955 and 1969 [28]." |
| 19 | Swiss choice of 8,192 | Armin Frei (CEH, Neuchâtel); power of two, 13 stages | NIST-HIST | "To keep the electronics simple, the oscillator frequency had to be a power of two in order to produce a pulse with a period of one second at the end of the divider chain. Frei chose a frequency of 8192 Hz, or 2¹³ Hz. This meant that by using 13 binary flipflop stages, the frequency could be reduced to 1 Hz" |
| 20 | First quartz watch (prototype) | CEH Beta 1, July, the year nineteen sixty-seven [YEAR] | NIST-HIST | "The first Beta 1 prototype was assembled in July 1967 and qualifies as the first quartz watch." |
| 21 | First sold to the public | Seiko Quartz-Astron 35SQ, Tokyo, 25 December, the year nineteen sixty-nine [YEAR]; team led by Tsuneya Nakamura | ETHW | "After ten years of research and development at Suwa Seikosha, a manufacturing company of Seiko Group, a team of engineers headed by Tsuneya Nakamura produced the first quartz wristwatch to be sold to the public. The Seiko Quartz-Astron 35SQ was introduced in Tokyo on December 25, 1969." |
| 22 | Astron frequency | 8,192 Hz | ETHW + SEIKO-IEEE | ETHW: "Its quartz crystal oscillates at a rate of 8,192 cycles per second" · SEIKO-IEEE: "Quartz frequency 8,192HZ (vibration)" |
| 23 | Astron build | tuning fork, 13 binary divider stages, stepping motor | NIST-HIST | "It used a quartz tuning fork oscillator rather than a bar. Like the Beta 1, it used 13 binary divider stages and a stepping motor to drive its second hand." |
| 24 | Astron accuracy | within 5 s per month | ETHW | "It was accurate to within five seconds per month." |
| 25 | Astron price | $1,250 (450,000 yen, 18K gold) | ETHW + SEIKO-IEEE | ETHW: "Within one week of the introduction, 100 18-karat gold watches had been sold, at a retail price of $1,250." · SEIKO-IEEE: "Price 450,000 Yen (18K gold-cased)" |
| 26 | One step a second | second hand moves once per second | SEIKO-IEEE | "adopted a method to advance the second hand at just one step per second." |
| 27 | Tuning fork still standard (Seiko's claim, attribute it) | tuning-fork resonator + step motor | SEIKO-ASTRON | "Seiko’s proprietary tuning fork quartz resonator and open-type step motor are still the standard components of the quartz watches made today." |
| 28 | Everyday accuracy today | usually within 0.5 s per day | NIST-HIST | "Today, even the least expensive quartz watches are usually accurate to within 0.5 s per day" |

Dropped or not used: "ticks 32,768 times" (corrected to "vibrates"); "Astron was the first quartz watch" (hedged to "first sold to the public"); "a few millimetres long" (no reliable source); Seiko's "97%" and NIST's "about 99%" share figures (conflicting, superlative-ish); the Commons caption saying Marrison's clock kept time "to better than one hundredth of a second per day" (uploader paraphrase of a 1931 caption, not checked).

---

## 2. Voice-over script (vertical, FASTER PACING test)

**Word count: 133 written** (numbers as digits) · **143 spoken** (with "32,768" read as "thirty-two thousand seven hundred sixty-eight" twice, and "1927" as "nineteen twenty-seven")
**Estimated duration at 200 wpm: 39.9 s on the written count, 42.9 s on the spoken count.** Use 42.9 s as the real target. No pauses or breathing beats.
**Question** asked at 0.0–2.7 s. **Reveal** ("You halve it") lands at 26.7 s = **62%** of 42.9 s. The countdown runs 28.2–32.7 s.

### VO (clean read)

How does a crystal know what a second is? It doesn't.
This is the quartz inside a watch. Cut like a tiny tuning fork.
It usually vibrates 32,768 times a second.
Squeeze quartz, you get a charge. Charge it, it changes shape.
So a circuit keeps it vibrating. One steady beat.
Way too fast for a second hand.
At Bell Labs, Warren Marrison and J.W. Horton hit that wall with the first quartz clock in 1927.
How do you get down to one?
You halve it. Fifteen times.
Half. Half. Half. Half. Half. Half. Half. Half. Half. Half. Half. Eight. Four. Two. One.
One pulse. One step of the second hand.
NIST says dividing down like this boosts accuracy.
The crystal never knew what a second was. The chip just counts to 32,768.

### Beat sheet (cut on every row)

| Time (s) | Visual beat | On-screen text | VO |
|---|---|---|---|
| **0.0–1.0** | **FRAME 0:** macro of the bare tuning-fork crystal (Mister rf photo; PD fallback: Chribbe76) | Huge **32,768** + claim line: "A quartz watch crystal usually vibrates 32,768 times a second." | "How does a crystal…" |
| 1.0–2.7 | Fast push-in on the tines | "HOW DOES A CRYSTAL KNOW WHAT A SECOND IS?" | "…know what a second is?" |
| 2.7–3.3 | Hard cut to black, one beat | "IT DOESN'T." | "It doesn't." |
| 3.3–5.0 | Wristwatch (Chameri, CC0), quick whip-in | — | "This is the quartz inside a watch." |
| 5.0–7.2 | Crystal with case off (Chribbe76, PD), tuning-fork outline traced | "TUNING FORK" | "Cut like a tiny tuning fork." |
| 7.2–8.7 | Back to the macro, counter spinning up fast | "32,768 / second" | "It usually vibrates 32,768…" |
| 8.7–10.5 | Counter locks; "usually" underlined | "usually · NIST" | "…times a second." |
| 10.5–12.2 | Animated hand squeezes a crystal, +/− sparks | "SQUEEZE → CHARGE" | "Squeeze quartz, you get a charge." |
| 12.2–13.8 | Reverse: spark in, crystal flexes | "CHARGE → BEND" | "Charge it, it changes shape." |
| 13.8–15.2 | Movement photo (Garitzko, PD), zoom to the crystal can, circuit loop animates | — | "So a circuit keeps it vibrating." |
| 15.2–16.5 | Flat, steady sine wave | "ONE STEADY BEAT" | "One steady beat." |
| 16.5–17.6 | Second hand close-up (Chameri, CC0) | — | "Way too fast…" |
| 17.6–18.6 | Second hand buried under blur arrows | "32,768 ≠ 1" (red) | "…for a second hand." |
| 18.6–20.2 | Marrison's quartz clock (PD photo), slow push | "BELL LABS" | "At Bell Labs, Warren Marrison…" |
| 20.2–22.2 | Same photo, lower third | "Warren Marrison & J.W. Horton" | "…and J.W. Horton hit that wall…" |
| 22.2–24.6 | Stamp slams on | "1927 · FIRST QUARTZ CLOCK" | "…with the first quartz clock in 1927." |
| 24.6–26.7 | Big number centre, question mark pulses | "32,768 → 1 ?" | "How do you get down to one?" |
| **26.7–28.2** | **REVEAL** | "÷2 × 15" | "You halve it. Fifteen times." |
| 28.2–28.5 | Countdown cut 1 | **16,384** | "Half." |
| 28.5–28.8 | cut 2 | **8,192** | "Half." |
| 28.8–29.1 | cut 3 | **4,096** | "Half." |
| 29.1–29.4 | cut 4 | **2,048** | "Half." |
| 29.4–29.7 | cut 5 | **1,024** | "Half." |
| 29.7–30.0 | cut 6 | **512** | "Half." |
| 30.0–30.3 | cut 7 | **256** | "Half." |
| 30.3–30.6 | cut 8 | **128** | "Half." |
| 30.6–30.9 | cut 9 | **64** | "Half." |
| 30.9–31.2 | cut 10 | **32** | "Half." |
| 31.2–31.5 | cut 11 | **16** | "Half." |
| 31.5–31.8 | cut 12 | **8** | "Eight." |
| 31.8–32.1 | cut 13 | **4** | "Four." |
| 32.1–32.4 | cut 14 | **2** | "Two." |
| 32.4–32.7 | cut 15, hold and flash | **1** | "One." |
| 32.7–34.0 | Second hand jumps exactly one step (Chameri, CC0) | "1 PULSE = 1 STEP" | "One pulse. One step…" |
| 34.0–35.1 | Movement photo (Garitzko, PD), stepper-motor coil highlighted | "STEPPER MOTOR" | "…of the second hand." |
| 35.1–36.4 | NIST source card | "NIST: dividing down = more accurate" | "NIST says dividing down like this…" |
| 36.4–37.5 | Two drift bars | "0.1 Hz off → about 0.26 s a day" | "…boosts accuracy." |
| 37.5–39.6 | Back to the frame-0 macro, slow drift | "IT NEVER KNEW" | "The crystal never knew what a second was." |
| 39.6–42.9 | Counter rolls 1 → 32,768 and loops to frame 0; BlackBox logo | "32,768" | "The chip just counts to 32,768." |

Countdown arithmetic check: 32,768 ÷ 2 fifteen times gives 16,384 · 8,192 · 4,096 · 2,048 · 1,024 · 512 · 256 · 128 · 64 · 32 · 16 · 8 · 4 · 2 · 1. That's 15 results, so 16 numbers counting the 32,768 start. 2¹⁵ = 32,768 ✓. The countdown cuts run at 0.3 s each on purpose. That's faster than the 1–2 s beat rule, because it's the fast-cut centerpiece.

Editor notes: keep "usually" on screen at 8.7 s. Don't animate Marrison's clock as "halving" (his clock divided by 10). The 0.26 s figure at 36.4 s is NIST's own number, so don't round it to "a quarter second" on screen.

On-screen credit (end card): "Photos via Wikimedia Commons: Mister rf (CC BY-SA 4.0); Chribbe76, Garitzko (public domain); Francis Flinch (CC0); Marrison clock photo, Electronics magazine 1931 (public domain)."

---

## 3. Captions

### Instagram (@blackbox.ml)

The crystal in a quartz watch usually vibrates 32,768 times a second. It has no idea what a second is.

A tiny chip does the counting. 32,768 is 2 multiplied by itself 15 times, so the chip halves the signal 15 times and lands on exactly 1. One pulse, one step of the second hand.

Bonus you won't hear in the video: the first quartz watch sold to the public, Seiko's Astron (Christmas Day 1969), didn't use 32,768. Its crystal ran at 8,192 Hz, step two of our countdown, so it only needed 13 halvings.

Follow @blackbox.ml for the hidden systems inside everyday things.

Send this to the friend who's always checking their watch.

Sources: NIST (Timekeeping and clocks FAQs; "Quartz Clocks" history by M. Lombardi) · National Inventors Hall of Fame · IEEE Milestone (ETHW) · Seiko Museum Ginza
Photos via Wikimedia Commons: Mister rf, CC BY-SA 4.0 · Chribbe76, public domain · Garitzko, public domain · Francis Flinch, CC0

#BlackBox #QuartzWatch #HowThingsWork #Engineering #Watches

### YouTube (@blaxbx)

**Title:** Why Your Quartz Watch Counts to 32,768 Every Second

**Description:**
The quartz crystal in a watch usually vibrates 32,768 times a second (NIST). A chip halves that signal 15 times, from 32,768 down to 1, and each pulse moves the second hand one step. Warren Marrison and J.W. Horton at Bell Labs described the first quartz clock in 1927.

Bonus: Seiko's Quartz-Astron, the first quartz wristwatch sold to the public (25 Dec 1969), ran at 8,192 Hz with 13 halvings. According to NIST's history, 32,768 Hz became the industry standard after Girard-Perregaux's GP350 movement.

Subscribe to @blaxbx for hidden systems explained in under a minute. And send this to the friend who's always checking their watch.

Sources:
- NIST, Timekeeping and clocks FAQs: https://www.nist.gov/pml/time-and-frequency-division/timekeeping-and-clocks-faqs
- NIST, "The Evolution of Time Measurement, Part 2: Quartz Clocks" (M. Lombardi): https://tf.nist.gov/general/pdf/2534.pdf
- National Inventors Hall of Fame, Warren Marrison: https://www.invent.org/inductees/warren-marrison
- IEEE Milestone, Electronic Quartz Wristwatch, 1969: https://ethw.org/Milestones:Electronic_Quartz_Wristwatch,_1969

Photo credits (Wikimedia Commons):
- "32768 Hz quartz crystal resonator" by Mister rf, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/): https://commons.wikimedia.org/wiki/File:32768_Hz_quartz_crystal_resonator.jpg
- "Inside QuartzCrystal-Tuningfork" by Chribbe76, public domain: https://commons.wikimedia.org/wiki/File:Inside_QuartzCrystal-Tuningfork.jpg
- "Armbanduhr Rueckseite" by Garitzko, public domain: https://commons.wikimedia.org/wiki/File:Armbanduhr_Rueckseite.jpg
- "Chameri Quartz watch" by Francis Flinch, CC0: https://commons.wikimedia.org/wiki/File:Chameri_Quartz_watch.jpg
- "Marrisons quartz crystal clock", Electronics magazine (May 1931), public domain in the US: https://commons.wikimedia.org/wiki/File:Marrisons_quartz_crystal_clock.jpg

---

## 4. Lab blog post

<!-- BLOG START -->
# The People Who Taught a Crystal to Count

*(597 words including the title and headings; 573 words of body text. Image placeholders and credits not counted)*

*[IMAGE 1, hero: "32768 Hz quartz crystal resonator" by Mister rf, CC BY-SA 4.0]*

Inside a quartz watch is a sliver of crystal shaped like a tiny tuning fork. According to NIST, it usually vibrates 32,768 times a second. It has no idea what a second is. Getting from that blur to one calm tick took decades and a handful of people.

## The crystal's trick

In the year eighteen eighty, the brothers Pierre and Jacques Curie showed that some crystals produce an electrical charge when you squeeze them. A year later they showed the reverse: apply a charge, and the crystal "would physically strain and change its shape." That two-way link lets a circuit keep a crystal vibrating at a steady rate.

## The first quartz clock

At Bell Telephone Laboratories in New York, Warren Marrison was working on frequency standards for radio, alongside his supervisor and colleague Joseph W. Horton. Quartz was steady, but it was fast. The National Inventors Hall of Fame puts the problem plainly: "there was no way of counting and displaying the number of vibrations as the frequency was too high."

Marrison's answer was to divide the frequency electronically until it was slow enough to drive a motor. In October of the year nineteen twenty-seven, he and Horton described a clock controlled by a 50 kHz quartz crystal. NIST's Michael Lombardi calls it "the first published account of a quartz clock." Marrison later described his divider as a "reducing gear," and his refined clock kept time to within 0.2 seconds a day. Horton moved to General Radio in the year nineteen twenty-eight, the company that sold the first commercial quartz clocks.

These were lab instruments, paired with quartz standards that "often filled large equipment racks."

*[IMAGE 2: Marrison's quartz crystal clock, from Electronics magazine, May of the year nineteen thirty-one, public domain]*

## Shrinking it to a wrist

Between the years nineteen fifty-five and nineteen sixty-nine, seven programs set out to build a quartz watch. In Neuchâtel, Switzerland, engineer Armin Frei of the Centre Electronique Horloger built a miniature oscillator and chose 8,192 Hz. It's a power of two, so 13 simple halving stages land exactly on one pulse per second. Their Beta 1 prototype, assembled in July of the year nineteen sixty-seven, "qualifies as the first quartz watch," Lombardi writes.

Japan reached the shops first. At Suwa Seikosha, a Seiko Group company, a team led by Tsuneya Nakamura spent ten years on the problem. Their Seiko Quartz-Astron went on sale in Tokyo on Christmas Day of the year nineteen sixty-nine, the first quartz wristwatch sold to the public. It also ran at 8,192 Hz, used a quartz tuning fork, and was accurate to within five seconds a month. It cost $1,250.

*[IMAGE 3: "Seiko Astron" by the Deutsches Uhrenmuseum, CC BY-SA 4.0]*

## Where 32,768 comes from

According to Lombardi, by the year nineteen seventy-two Girard-Perregaux's GP350 movement ran at 32,768 Hz with a 15-stage divider, and "the 32768 Hz frequency became the standard for the quartz watch industry."

32,768 is two multiplied by itself fifteen times. Halve it fifteen times, through 16,384, 8,192, 4,096 and down, and you reach exactly one. Each pulse moves the second hand one step.

Why start so high? NIST explains that dividing a high frequency down makes a clock more accurate. If a watch crystal is a tenth of a hertz off, the watch drifts by "roughly, 0.26 seconds per day." A pendulum clock off by the same amount would be wrong by a second every ten seconds.

*[IMAGE 4: "Armbanduhr Rueckseite" by Garitzko, public domain. A cheap quartz movement: crystal, counter chip, battery and stepper-motor coil]*

Open a cheap quartz watch today and you'll find the same cast: a crystal, a chip that counts, and a coil that steps the hands. The crystal still doesn't know what a second is. It just needed people who knew how to count it.
<!-- BLOG END -->

**Image credits (place under each image, and repeat in a credits block at the end):**
1. "32768 Hz quartz crystal resonator" by Mister rf, licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Source: https://commons.wikimedia.org/wiki/File:32768_Hz_quartz_crystal_resonator.jpg
2. "Marrisons quartz crystal clock", photographer unknown, from Electronics magazine (McGraw-Hill), Vol. 2 No. 5, May 1931, p. 652. Public domain in the US (copyright not renewed). Source: https://commons.wikimedia.org/wiki/File:Marrisons_quartz_crystal_clock.jpg
3. "Seiko Astron" by Deutsches Uhrenmuseum (Deutsches-uhrenmuseum), licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Source: https://commons.wikimedia.org/wiki/File:Seiko_Astron.jpg
4. "Armbanduhr Rueckseite" by Garitzko, public domain (released by the author). Source: https://commons.wikimedia.org/wiki/File:Armbanduhr_Rueckseite.jpg

**Blog sources:** nist.gov Timekeeping and clocks FAQs · tf.nist.gov/general/pdf/2534.pdf (Lombardi, NIST, Oct 2011) · invent.org (NIHF, Warren Marrison) · ethw.org (IEEE Milestone, Electronic Quartz Wristwatch, 1969) · museum.seiko.co.jp (IEEE Award page; Astron collection page)

---

## 5. Image license audit (each Commons file page checked 30 Nov 2026)

| Image | Author (as on Commons) | License (from the file page) | Credit line | Use / notes |
|---|---|---|---|---|
| [32768_Hz_quartz_crystal_resonator.jpg](https://commons.wikimedia.org/wiki/File:32768_Hz_quartz_crystal_resonator.jpg) | Mister rf, own work, 14 Jul 2021 | **CC BY-SA 4.0** ✅ matches pitch | "32768 Hz quartz crystal resonator" by Mister rf, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), via Wikimedia Commons | **Frame 0 + blog hero.** Bare tuning-fork crystal on its base, 4348×6550 px, already vertical. The "2 mm" scale bar is part of the photo. ⚠️ **Share-alike:** putting "32,768" and the claim line over it makes an adapted image, and that frame must be released CC BY-SA 4.0 with credit. The rest of the video doesn't have to be. If we don't want BY-SA, use the PD fallback below. (The pitch called this a "cylindrical" resonator, which is the uploader's product name. The photo shows the fork out of its can.) |
| [Inside_QuartzCrystal-Tuningfork.jpg](https://commons.wikimedia.org/wiki/File:Inside_QuartzCrystal-Tuningfork.jpg) | Chribbe76, own work, 30 Dec 2007 | **Public domain** (PD-self) ✅ | "Inside QuartzCrystal-Tuningfork" by Chribbe76, public domain, via Wikimedia Commons (credit optional) | **PD frame-0 fallback** and the 5.0 s "tuning fork" beat. ⚠️ Only 640×759 px, and it's two stacked shots (each about 640×380). It will look soft full-screen on 1080×1920, so crop one panel and use it small or blurred-back. |
| [Armbanduhr_Rueckseite.jpg](https://commons.wikimedia.org/wiki/File:Armbanduhr_Rueckseite.jpg) | Garitzko, own work, Feb 2008 | **Public domain** (PD-self) ✅ | "Armbanduhr Rueckseite" by Garitzko, public domain, via Wikimedia Commons | Video (13.8 s, 34.0 s) and blog image 4. An ISA K63 movement, 1920×1440. The uploader's notes label the crystal (32.768 kHz), the battery, the divider/driver chip and the stepper coil. |
| [Chameri_Quartz_watch.jpg](https://commons.wikimedia.org/wiki/File:Chameri_Quartz_watch.jpg) | Francis Flinch, own work, 2 Sep 2022 | **CC0** ✅ matches pitch | "Chameri Quartz watch" by Francis Flinch, CC0, via Wikimedia Commons | Video wrist and second-hand beats. Only 929×1395 px, so OK for cuts but not deep zooms. |
| [Marrisons_quartz_crystal_clock.jpg](https://commons.wikimedia.org/wiki/File:Marrisons_quartz_crystal_clock.jpg) | Unknown; published in *Electronics* (McGraw-Hill), May 1931, p. 652 | **Public domain in the US** (PD-US-not renewed) | "Marrison's quartz crystal clock", Electronics magazine, May 1931, public domain, via Wikimedia Commons | Video 18.6 s and blog image 2. ⚠️ The PD basis is the uploader's check that the copyright was never renewed. It is a US-only tag, and the author is unknown. The risk is low (anonymous, 1931), but it isn't a government or museum release. 589×521 px, greyscale. The Commons caption's accuracy claim isn't used. |
| [Seiko_Astron.jpg](https://commons.wikimedia.org/wiki/File:Seiko_Astron.jpg) | Deutsches-uhrenmuseum (the German Clock Museum's account), own work, 6 Jun 2016 | **CC BY-SA 4.0** ✅ | "Seiko Astron" by Deutsches Uhrenmuseum, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), via Wikimedia Commons | Blog image 3. The real 1969 Astron from a museum collection. Share-alike notes as above. The SEIKO logo on the dial is a trademark, which is fine for editorial use but don't use it in ads or thumbnails as branding. |
| *Alternative:* [Seiko_35A.jpg](https://commons.wikimedia.org/wiki/File:Seiko_35A.jpg) | "Museumsfoto", Deutsches Uhrenmuseum (permission on file, VRT ticket 2011100710008431) | **CC BY 3.0 DE** | "Seiko 35A" by Museumsfoto / Deutsches Uhrenmuseum, CC BY 3.0 DE (https://creativecommons.org/licenses/by/3.0/de/deed.en), via Wikimedia Commons | The Astron's Cal. 35A movement, no share-alike. Small (456×456). Use it in place of Seiko_Astron.jpg if we want to avoid BY-SA. |
| *Not used:* Glosome's two movement photos (Quartz_Watch_Mechanism_Closeup.jpg, …Size_Comparison.png) | Glosome | CC BY-SA 4.0 ✅ matches pitch | — | Fine to use, but the PD Garitzko shot covers the same thing without share-alike. |
| *Not used:* QuartzDiapason.JPG (Alain Le Rille, CC BY-SA 2.5) · Crystal_oscillator_RU.jpg (Kae, CC BY-SA 3.0) | — | BY-SA | — | Low-res or Russian labels. |

**What's not on Commons as PD/CC0:** I found no CC0 or public-domain *high-resolution* macro of a bare watch crystal; the best free option is Mister rf (BY-SA). I found no free photo of Marrison or Horton themselves. The NIST PDF's figures (Marrison's clock, the 8,192 Hz CEH oscillator, "Seiko Astron (courtesy of Seiko)") are **not** cleared. The Astron one is credited to Seiko, and the PDF is © IEEE. **Don't lift any images from the NIST PDF, seiko.co.jp, ethw.org, invent.org or Guinness. Link to them instead.**

---

## 6. Interactive sim suggestion: "The halving machine"

**Goal:** let readers watch 32,768 vibrations a second turn into one tick.

**Layout (top to bottom)**
1. **Tuning-fork crystal**, animated vibrating. Label: "ILLUSTRATIVE: slowed down. 32,768 Hz is far too fast to see." Show a live counter of real elapsed vibrations (time × 32,768).
2. **Divider chain:** 15 boxes in a row, each with an LED blinking at half the rate of the one before (32,768 → 16,384 → … → 1). Only the last few blink slow enough to see, so the earlier ones show as "steady glow" with their Hz printed underneath.
3. **Second hand** that steps once each time box 15 fires.

**Controls**
- **Stages slider (0–15):** show which frequency comes out after each stage, and that only 15 stages give exactly 1 Hz.
- **Preset buttons:** "Modern watch: 32,768 Hz, 15 stages" (NIST, usually) · "Seiko Astron, 1969: 8,192 Hz, 13 stages" (Seiko/IEEE/NIST) · "Marrison 1927–30 style: ÷10 twice" (NIST; show it as a different kind of divider, not halving).
- **"Mistune the crystal" slider (±0.5 Hz):** readout of drift per day = offset ÷ 32,768 × 86,400 s. At 0.1 Hz this gives ≈0.26 s/day, matching NIST. Side-by-side "pendulum" bar using NIST's line: 0.1 Hz off → off by one second in ten seconds.

**Verified numbers it can use:** 32,768 Hz (usually); 2¹⁵ / 15 stages; 8,192 Hz / 13 stages (Astron); 50 kHz (Marrison and Horton, 1927); 100 kHz and ÷10 twice (Marrison's refined clock); 0.1 Hz → 0.26 s/day; ±5 s/month (Astron); within 0.5 s/day (least expensive quartz watches today, NIST history).

**Must be labelled ILLUSTRATIVE:** the vibration animation speed and amplitude, the fork's bending shape, any temperature effect, and LED timing for stages too fast to display.

