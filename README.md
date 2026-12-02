# CMPE 206

TCP congestion control presentation by Miles Nguyen and Connor Starnes.

```sh
npm install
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

GitHub Pages serves this presentation at https://0x-000000.github.io/. Push source changes to `main`. GitHub Actions installs the locked dependencies, checks lint, tests and formatting, then builds and publishes `dist`.

The presentation uses the lab's 174 completed trials, grouped into 58 settings with three repeats, with a configured 40 ms base RTT. Measured values are bundled from `src/lib/results.json`. The Wireshark screenshots are in `public/`. The socket traces are measured run 1 data; diagrams and packet travel animations are explanatory illustrations.

The low-rate UDP experiment sends 160-byte payloads at 64 kbps alongside one Reno flow. Its one-way delay estimate uses idle H1→H5 and loaded H4→H8 pings with equal configured path delays: idle RTT / 2 + (loaded RTT - idle RTT), assuming the added RTT comes from the forward queue.

The opening scene and topology share a TCP event model. Four connections start together with the [ten-segment initial window](https://www.rfc-editor.org/rfc/rfc6928) and unlimited application data. ACKs open the sending window; slow start increases it, and congestion avoidance adds about one segment per round trip. Three duplicate ACKs trigger loss recovery. The sender sets `cwnd` and `ssthresh` to half the outstanding data, with a two-segment minimum, uses a SACK scoreboard to retransmit missing segments, and resumes growth after recovery. Timeout recovery restarts with one segment and backs off the retransmission timer. These rules follow [TCP congestion control](https://www.rfc-editor.org/rfc/rfc5681), [SACK recovery](https://www.rfc-editor.org/rfc/rfc6675), and [retransmission timers](https://www.rfc-editor.org/rfc/rfc6298). A queue drop does not instantly inform the sender.

Both views use 100 Mbps access links, a full-duplex 10 Mbps shared link, 2 ms sender-side propagation and 18 ms receiver-side propagation. Serialization takes bytes × 8 / bandwidth: 0.12112 ms on an access link and 1.2112 ms on the shared link for a 1,514-byte frame. Each shared-link direction has 100 waiting slots and drops new arrivals only when full. The shared cable lights while bits are being serialized; it has no added propagation delay. Access-link markers follow the last bit after serialization. Base ACKs are 66 bytes; SACK options increase their size and serialization time.

The model runs 50 times slower for viewing and never loops or stops at a packet count. It uses one ACK per received segment, a 256-segment receive window, a one-second initial retransmission timeout, and a 200 ms minimum after RTT samples, matching the lab's configured minimum. It illustrates Reno congestion control with SACK recovery rather than replaying a capture or reproducing Linux's HTB, PRR, offload and delayed-ACK behavior. Its queue and drop counters belong to the illustration, not the measured result charts. Completed packet records are discarded to keep memory bounded.

React Three Fiber 9 still expects `Clock`. The local Three entry uses the native `Timer` behind that API until the stable renderer migrates.

The 3D scene loads on slide 1 and the topology loads on slide 3. Each has its own lazy chunk and an empty loading area. Leaving either slide stops its animation and removes the model. Hidden tabs, pause and reduced motion also stop animation.

Leaving slide 1 zooms into the first switch; returning zooms back out. Other slide transitions keep their usual fade. The opening scene keeps the small names on computer screens, without device labels or queue counters around the model.

Dropped packets scatter under gravity, lose energy at each bounce, then roll with their remaining momentum and slow under friction before fading. Each packet has stable variation in its launch and rebounds. Both views use the same elapsed-time physics; the topology uses a deeper floor. This is a visual effect for queue drops and does not change the TCP model or measured results.

Drag the 3D scene to rotate, scroll or pinch to zoom, and use the reset icon to return smoothly and restart the traffic simulation, including its queues and drop count. Reset preserves the pause setting. A focused canvas also accepts W A S D and plus/minus; arrow keys still change slides. Reduced motion makes the camera reset immediate. Port LEDs use [this documented dual-LED convention](https://dlcdnets.asus.com/pub/ASUS/E23697_ESC4000A-E11_UM_V7_WEB.pdf): green link/activity, orange for 100 Mbps, and an unlit speed LED at 10 Mbps. Unconnected ports stay dark. Activity pulses come from each port's simulated transmit/receive events and are held briefly so they remain visible.

Design guidance: [Anthropic frontend design](https://github.com/anthropics/skills/tree/main/skills/frontend-design), [Vercel React and web guidelines](https://github.com/vercel-labs/agent-skills), and [Ibelick motion performance](https://github.com/ibelick/skills).
