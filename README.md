christmas-bloom
===============

A browser-based 3D ASCII Christmas tree and audio visualizer built with React,
HTML5 Canvas, and the Web Audio API. Timed specifically for the contemporary
"Noel" ("We Sing Noel" / "King of Kings and Lord of Lords, Emmanuel") track,
it renders a rotating tree, audio-paced lyrics, and fireworks with synthesized
background pops when you load the audio file from your device.

How it works
------------

Everything runs client-side with zero 3D libraries or bundled `.mp3` binaries:

- 3D ASCII projection (`src/components/AsciiTreeCanvas.jsx`): Generates a
  point cloud of ~3,400 coordinates (tiered pine branches, garlands, 88
  lights, a star topper, and wrapped boxes at the base), rotates them in 3D
  space, and projects them onto a character cell grid using a depth buffer
  (`zBuf`) so back-facing characters do not bleed through the front.

- Bottom-to-top reveal: Audio playback progress drives a vertical cutoff
  frontier from the base gifts up to the star. Once the frontier clears the
  top, the headline fades into place and firework shells begin launching.

- Firework physics and audio (`src/utils/fireworkAudio.js`): Particles run on
  clamped delta-time physics using pre-rendered offscreen glow sprites with
  additive (`lighter`) compositing instead of per-frame canvas shadow blurs.
  Alongside the track, the Web Audio API synthesizes distant launch whooshes,
  low-pass pops, and stereo-panned crackles from a smoothed noise buffer.

- Audio-paced lyrics (`src/data/lyrics.js`, `src/App.jsx`): Playback stays
  gated until you insert the audio file from disk (`.mp3` files are ignored
  by Git). Once loaded, an `AnalyserNode` tracks frequency energy while the
  "Noel" lyric cues map across normalized song timestamps (`0.0` to `1.0`) so
  word highlighting scales to the track's pace and duration.

Running locally
---------------

Requires Node.js.

    npm install
    npm run dev

Open the local URL printed by Vite (usually `http://localhost:5173`), click
the cover art or device icon on the bottom player bar to load your "Noel"
audio file, and press play. Scrubbing back to `0:00` or hitting the restart
icon resets the tree build and fireworks cycle. To use a different song,
update the lyric cues in `src/data/lyrics.js`.

Repository layout
-----------------

    src/
    ├── App.jsx                        # Audio state, AnalyserNode, player bar, lyric sync
    ├── index.css                      # Layout, typography, and player styling
    ├── components/
    │   └── AsciiTreeCanvas.jsx        # Depth-buffered ASCII renderer and particle loop
    ├── data/
    │   └── lyrics.js                  # Normalized "Noel" lyric timestamps
    └── utils/
        └── fireworkAudio.js           # Procedural Web Audio firework sound engine