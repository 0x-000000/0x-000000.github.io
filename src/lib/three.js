import { Timer } from "three/src/Three.js";

export * from "three/src/Three.js";

export function Clock(autoStart = true) {
    const timer = new Timer();

    return {
        autoStart,
        running: false,
        startTime: 0,
        oldTime: 0,
        elapsedTime: 0,

        start() {
            timer.reset();
            this.startTime = performance.now();
            this.oldTime = this.startTime;
            this.elapsedTime = 0;
            this.running = true;
        },

        stop() {
            this.getElapsedTime();
            this.running = false;
            this.autoStart = false;
        },

        getDelta() {
            if (this.autoStart && !this.running) {
                this.start();

                return 0;
            }

            if (!this.running) return 0;

            this.oldTime = performance.now();
            timer.update(this.oldTime);
            this.elapsedTime += timer.getDelta();

            return timer.getDelta();
        },

        getElapsedTime() {
            this.getDelta();

            return this.elapsedTime;
        },
    };
}
