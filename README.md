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
npm run format
npm run build
```

Lint runs Oxlint with React, accessibility and the shadcn arbitrary-value rule. The generated UI components are excluded. The production build is in `dist`. For source changes, use `npm run dev` while editing, then rebuild. Run `npm run preview` to serve it at http://127.0.0.1:5176. A static host only needs the contents of `dist`; Node and npm are build tools, not browser dependencies.

GitHub Pages serves this presentation at https://0x-000000.github.io/ and the CMPE 180D study guide at https://0x-000000.github.io/cmpe180d/. Pushing to `main` builds and deploys both. The study guide source is in `cmpe180d`. Its 20-slide deck uses the same presentation controls and visual theme, with an interactive 8088 board, register and branch experiments, and worked and practice mocks.

The presentation uses the lab's 174 completed trials, grouped into 58 settings with three repeats. Measured values are bundled from `src/lib/results.json`. The Wireshark screenshots are in `public/evidence`. The socket traces are measured run 1 data; diagrams and packet travel animations are explanatory illustrations. The original lab files are unchanged.

Design guidance: [Anthropic frontend design](https://github.com/anthropics/skills/tree/main/skills/frontend-design), [Vercel React and web guidelines](https://github.com/vercel-labs/agent-skills), and [Ibelick motion performance](https://github.com/ibelick/skills).
