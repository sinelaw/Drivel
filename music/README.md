# Music

Jazz covers as Opus audio in WebM: 48 kHz stereo, about 140-148 kbps.

| File | Title | Length |
|---|---|---|
| `back-home-again-in-indiana.webm` | Back Home Again in Indiana | 3:00 |
| `bill-bailey.webm` | Bill Bailey | 4:03 |
| `chicago.webm` | Chicago | 3:49 |
| `rose-room.webm` | Rose Room | 4:45 |
| `they-didnt-believe-me.webm` | They Didn't Believe Me | 3:50 |

## Streaming

Use a media element. It plays while the file downloads:

```js
const music = new Audio('music/chicago.webm'); // path relative to the page
music.volume = 0.5;
music.addEventListener('ended', () => { /* set music.src to the next track, then play() */ });

// Browsers block sound until the player interacts with the page
addEventListener('pointerdown', () => music.play().catch(console.warn), { once: true });
```

- Avoid `fetch` + `decodeAudioData` for these: it downloads the whole track first and
  holds it uncompressed in memory (roughly 90 MB for 4 minutes).
- To route it through Web Audio, use `audioContext.createMediaElementSource(music)`.
- To save data, set `preload = 'none'` on tracks that are not about to play.
- Seeking ahead needs a server that supports HTTP range requests. Most static hosts do;
  Python's `http.server` does not. To check, look for `206` in the reply:
  `curl -sI -r 0-99 <url of a track>`
- Serve the files as `audio/webm` or `video/webm`; both work in an audio element.
- iPhones before about iOS 17.4 may not play WebM Opus. They would need an AAC or MP3 copy.

## Adding a track

The source WAVs are in `rosadore-jazz-covers/`, which git ignores. From this folder:

```sh
ffmpeg -i "rosadore-jazz-covers/Chicago/Chicago.wav" -map 0:a:0 -map_metadata -1 \
  -metadata title="Chicago" -c:a libopus -b:a 128k -cues_to_front 1 chicago.webm
```

`-cues_to_front 1` puts the seek index at the start of the file, so seeking does not
have to read the end first.

## Between the songs

`radio/` holds 15 short pieces cut from seven old records: mono Opus, 48 kbps. `js/radio.js` plays them between the songs.

| Files | Record | Who | Issued | Source |
|---|---|---|---|---|
| station-dab, cooking-lesson, prize-fight | Listenin' In on Ruby Norton, a “radio novelty record” | Ruby Norton | Cameo 504, 1924 | [archive.org](https://archive.org/details/78_listenin-in-on-ruby-norton_ruby-norton_gbia0270880a) |
| station-wboe | Tuning In on the Radio | Broadway Comedy Players | Nadsco 4083, 1924 | [archive.org](https://archive.org/details/78_tuning-in-on-the-radio_broadway-comedy-players_gbia0468885a) |
| station-xyz, rabbits, dance-music | When Pa Listens In, “a wireless skit” | Ben Albert, Harry Fay | Parlophone E 5399, 1925 | [archive.org](https://archive.org/details/78_when-pa-listens-in_ben-albert-harry-fay-huntley-trevor-ben-albert_gbia3035661b) |
| babe-ruth-1, -2, -3 | “Babe” Ruth's Home Run Story | Babe Ruth | Actuelle 022443, 1920 | [archive.org](https://archive.org/details/78_babe-ruths-home-run-story_babe-ruth_gbia0293255a) |
| daily-dozen | The “Daily Dozen” | Walter Camp | Musical Health Builder, 1921 | [archive.org](https://archive.org/details/78_the-daily-dozen_walter-camp_gbia0186366a) |
| columbia-1, -2 | Special Columbia Advertising Record | speaker not named | Columbia, 1913 | [archive.org](https://archive.org/details/SpecialColumbiaAdvertisingRecord) |
| edison-1, -2 | I Am the Edison Phonograph, an advert | Len Spencer | Edison, 1906 | [archive.org](https://archive.org/details/iamed1906) |

Why records and not broadcasts: nearly all broadcasts of the 1920s that survive were never published, and in the US
[recordings that were not published before 1972 stay protected until February 2067](https://www.copyright.gov/music-modernization/pre1972-soundrecordings/).
Records that were sold are free there after 95 years, with a few years added for the older ones. Everything issued up to
the end of 1926 is free since 1 January 2027. So the "stations" here are comedy records of 1924 and 1925 that imitate the radio of their day.
In Europe a recording of that age is free too, and a text is free 70 years after its writer's death. Of the writers named,
Ben Albert died in 1925, Walter Camp in 1925, Huntley Trevor in 1943 and Babe Ruth in 1948. The other records name no writer.
The dates are those the archive gives. This is a reading of the rules, not legal advice.

To add a piece, cut it with `ffmpeg -ss 94.45 -t 9.7`, even out its loudness with `loudnorm=I=-18:TP=-2`, encode it with
`-ac 1 -c:a libopus -b:a 48k`, and name it in `js/radio.js`. Check when the record was sold, not when it was made.
