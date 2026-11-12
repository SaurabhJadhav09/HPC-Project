/// <reference lib="webworker" />

import { twoline2satrec, propagate, SatRec } from "satellite.js";
import { Tle } from "../lib/types";

export interface WorkerInitMessage {
  type: "init";
  tles: Tle[];
  workerIndex: number;
}

export interface WorkerPropagateMessage {
  type: "propagate";
  simTime: number;
}

export interface WorkerResultMessage {
  type: "result";
  workerIndex: number;
  positions: Float32Array;
}

let satrecs: SatRec[] = [];
let assignedWorkerIndex = 0;

self.onmessage = (event: MessageEvent<WorkerInitMessage | WorkerPropagateMessage>) => {
  const data = event.data;

  if (data.type === "init") {
    assignedWorkerIndex = data.workerIndex;
    satrecs = data.tles.map((tle) => twoline2satrec(tle.line1, tle.line2));
    return;
  }

  if (data.type === "propagate") {
    const simDate = new Date(data.simTime);
    const count = satrecs.length;
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const sat = satrecs[i];
      const posVel = propagate(sat, simDate);

      const offset = i * 3;
      if (posVel && posVel.position && typeof posVel.position !== "boolean") {
        const p = posVel.position;
        positions[offset] = p.x;
        positions[offset + 1] = p.y;
        positions[offset + 2] = p.z;
      } else {
        positions[offset] = NaN;
        positions[offset + 1] = NaN;
        positions[offset + 2] = NaN;
      }
    }

    // Post back with transferable ArrayBuffer
    const response: WorkerResultMessage = {
      type: "result",
      workerIndex: assignedWorkerIndex,
      positions,
    };

    (self as unknown as Worker).postMessage(response, [positions.buffer]);
  }
};
