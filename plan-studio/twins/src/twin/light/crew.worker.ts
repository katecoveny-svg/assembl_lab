// One of those who help follow the light (crew.ts): it is given the building and which rays are its own, and says what they met, and what can be seen from there.
import { Boxes, cast, sees, type From, type Met } from './trace';
let B: Boxes, from: From, met: Met, i = 1, of = 1;
self.onmessage = (e: MessageEvent) => {
  const port = e.data.port as MessagePort;
  port.onmessage = ({ data: q }) => {
    if (q.boxes) { B = Boxes.of(q.boxes); from = q.from; i = q.i; of = q.of; met = cast(B, from, i, of); port.postMessage(met); }
    else port.postMessage(sees(B, from, met, q.sun, q.lamps, i, of));
  };
  port.postMessage({ here: true });
};
