import { network } from "@/lib/traffic";

export function portLedOn(state, direction, port, speed) {
    if (speed) return port < 4;

    const recent = state.time - state.ports[direction][port];

    return (
        recent * network.slowdown >= 150 || (state.time * network.slowdown + port * 31) % 240 >= 100
    );
}
