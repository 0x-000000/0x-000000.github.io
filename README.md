# CMPE 206

TCP congestion control presentation by Miles Nguyen and Connor Starnes.

```sh
npm install
npm ci --prefix cmpe180d
npm run build
npm run preview
```

Open http://127.0.0.1:5176. Use the arrow keys to move through all 22 slides, F for full screen and O for the slide list. Packet anatomy comes before buffer calculations. Each calculation leads directly into its measured results; no view switches are needed. The pause button stops the packet animations and playback. Reduced motion follows the system setting.

Vite, React, Tailwind, shadcn/ui, Lucide, Motion, Three.js and Recharts. Geist fonts are served locally. There are no external requests during the presentation.

```sh
npm run lint
npm test
npm run format
npm run build
```

Lint runs Oxlint with React, accessibility and the shadcn arbitrary-value rule. The generated UI components are excluded. The production build is in `dist`. For source changes, use `npm run dev` while editing, then rebuild. Run `npm run preview` to serve it at http://127.0.0.1:5176. A static host only needs the contents of `dist`; Node and npm are build tools, not browser dependencies.

GitHub Pages serves this presentation at https://0x-000000.github.io/ and the CMPE 180D study guide at https://0x-000000.github.io/cmpe180d/. Keep this source on the local `source` branch. Build and check both sites locally, then copy only the contents of `dist` into the publishing checkout at `../../work/cmpe206-publish`, keeping its `.git` file and adding an empty `.nojekyll`. Commit that checkout and push `HEAD:main`. Pages serves `main` directly. Do not push the source branch, source maps or build tooling. Earlier public commits still contain the previously published source.

The study guide source is in `cmpe180d`. Its 20-slide deck uses the same presentation controls and visual theme, with an interactive 8088 board, register and branch experiments, and worked and practice mocks.

The presentation uses the lab's 174 completed trials, grouped into 58 settings with three repeats. Measured values are bundled from `src/lib/results.json`. The Wireshark screenshots are in `public/evidence`. The socket traces are measured run 1 data; diagrams and packet travel animations are explanatory illustrations. The original lab files are unchanged.

The opening scene and topology share a TCP event model. Four connections start together with the [ten-segment initial window](https://www.rfc-editor.org/rfc/rfc6928) and unlimited application data. ACKs open the sending window; slow start increases it, and congestion avoidance adds about one segment per round trip. Three duplicate ACKs trigger loss recovery. The sender sets `cwnd` and `ssthresh` to half the outstanding data, with a two-segment minimum, uses a SACK scoreboard to retransmit missing segments, and resumes growth after recovery. Timeout recovery restarts with one segment and backs off the retransmission timer. These rules follow [TCP congestion control](https://www.rfc-editor.org/rfc/rfc5681), [SACK recovery](https://www.rfc-editor.org/rfc/rfc6675), and [retransmission timers](https://www.rfc-editor.org/rfc/rfc6298). A queue drop does not instantly inform the sender.

Both views use 100 Mbps access links, a full-duplex 10 Mbps shared link, 1 ms sender-side propagation and 21 ms receiver-side propagation. Serialization takes bytes × 8 / bandwidth: 0.12112 ms on an access link and 1.2112 ms on the shared link for a 1,514-byte frame. Each shared-link direction has 100 waiting slots and drops new arrivals only when full. The shared cable lights while bits are being serialized; it has no added propagation delay. Access-link markers follow the last bit after serialization. Base ACKs are 66 bytes; SACK options increase their size and serialization time.

The model runs 50 times slower for viewing and never loops or stops at a packet count. It uses one ACK per received segment, a 256-segment receive window, a one-second minimum retransmission timeout, and ideal link serialization. It illustrates Reno congestion control with SACK recovery rather than replaying a capture or reproducing Linux's HTB, PRR, offload and delayed-ACK behavior. Its queue and drop counters belong to the illustration, not the measured result charts. Completed packet records are discarded to keep memory bounded.

Drag the 3D scene to rotate, scroll or pinch to zoom, and use the reset icon to return smoothly and restart the traffic simulation, including its queues and drop count. Reset preserves the pause setting. A focused canvas also accepts W A S D and plus/minus; arrow keys still change slides. Reduced motion makes the camera reset immediate. Port LEDs use [this documented dual-LED convention](https://dlcdnets.asus.com/pub/ASUS/E23697_ESC4000A-E11_UM_V7_WEB.pdf): green link/activity, orange for 100 Mbps, and an unlit speed LED at 10 Mbps. Unconnected ports stay dark. Activity pulses come from each port's simulated transmit/receive events and are held briefly so they remain visible.

Design guidance: [Anthropic frontend design](https://github.com/anthropics/skills/tree/main/skills/frontend-design), [Vercel React and web guidelines](https://github.com/vercel-labs/agent-skills), and [Ibelick motion performance](https://github.com/ibelick/skills).
