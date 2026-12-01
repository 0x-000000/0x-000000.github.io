import { network } from "@/lib/traffic";

export function TrafficStatus({ status }) {
  return (
    <div className="traffic-status" ref={status}>
      <span>
        s1 queue <output aria-live="off">0</output> / {network.queuePackets}
      </span>
      <span>
        s2 queue <output aria-live="off">0</output> / {network.queuePackets}
      </span>
      <span className="traffic-drops">
        Dropped <output aria-live="off">0</output>
      </span>
    </div>
  );
}

export function updateTrafficStatus(status, state) {
  if (!status?.current) return;

  const values = [...state.queues, state.dropped];

  status.current.querySelectorAll("output").forEach((node, i) => {
    const value = String(values[i]);

    if (node.textContent !== value) node.textContent = value;
  });
}

export function portLedOn(state, direction, port, speed) {
  if (speed) return port < 4;

  const recent = state.time - state.ports[direction][port];

  return (
    recent * network.slowdown >= 150 ||
    (state.time * network.slowdown + port * 31) % 240 >= 100
  );
}
