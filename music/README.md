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
