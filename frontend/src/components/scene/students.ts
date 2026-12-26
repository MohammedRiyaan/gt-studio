// The students in the drawn scenes. They are made of lines and circles in this file, and are nobody in particular.
import { clamp, easeInOut, easeOut, mix, type Palette, type Pen } from "./tools";

export type Spot = [x: number, y: number];
type Pose = { lean: number; arms: Spot[]; legs: Spot[] };
export type Student = {
  act: "kite" | "jump" | "cup" | "film";
  /** Height, where 1 is a grown student */
  tall: number;
  /** Where they look when they stand: 1 is right, -1 is left */
  look: 1 | -1;
  girl?: boolean;
  bag?: boolean;
};

// Angles of the body: 0 hangs down, positive is forward. [upper arm, lower arm] and [thigh, shin]
const POSES = {
  stand: {
    lean: 0,
    arms: [
      [0.12, 0.3],
      [-0.16, 0.06],
    ],
    legs: [
      [0.1, 0.06],
      [-0.12, -0.16],
    ],
  },
  cheer: {
    lean: -0.05,
    arms: [
      [2.55, 2.85],
      [-2.5, -2.85],
    ],
    legs: [
      [0.22, 0.16],
      [-0.24, -0.3],
    ],
  },
  tuck: {
    lean: 0.05,
    arms: [
      [2.4, 2.7],
      [-2.35, -2.75],
    ],
    legs: [
      [0.75, -0.5],
      [-0.1, -1.15],
    ],
  },
  kite: {
    lean: -0.16,
    arms: [
      [2.25, 2.5],
      [1.2, 2.1],
    ],
    legs: [
      [0.34, 0.2],
      [-0.3, -0.42],
    ],
  },
  carry: {
    lean: 0.02,
    arms: [
      [0.35, 1.5],
      [0.2, 1.6],
    ],
    legs: [
      [0.1, 0.06],
      [-0.12, -0.16],
    ],
  },
  cup: {
    lean: -0.05,
    arms: [
      [2.75, 3.0],
      [-2.85, -3.05],
    ],
    legs: [
      [0.2, 0.14],
      [-0.22, -0.28],
    ],
  },
  film: {
    lean: 0.14,
    arms: [
      [1.0, 1.75],
      [0.5, 1.5],
    ],
    legs: [
      [0.2, 0.08],
      [-0.24, -0.32],
    ],
  },
} satisfies Record<string, Pose>;
function runPose(step: number): Pose {
  const leg = (phase: number): Spot => {
    const thigh = 0.18 + 0.78 * Math.sin(phase);
    return [thigh, thigh - 0.15 - 1.25 * Math.max(0, Math.cos(phase + 0.25))];
  };
  const arm = (phase: number): Spot => [0.75 * Math.sin(phase), 0.75 * Math.sin(phase) + 1.35];
  return {
    lean: 0.2,
    arms: [arm(step + Math.PI), arm(step)],
    legs: [leg(step), leg(step + Math.PI)],
  };
}
const mixPairs = (a: Spot[], b: Spot[], x: number) =>
  a.map((pair, i): Spot => [mix(pair[0], b[i][0], x), mix(pair[1], b[i][1], x)]);
const mixPoses = (a: Pose, b: Pose, x: number): Pose => ({
  lean: mix(a.lean, b.lean, x),
  arms: mixPairs(a.arms, b.arms, x),
  legs: mixPairs(a.legs, b.legs, x),
});

/** Draws one student with the feet at (0, 0), one unit tall. Gives back where the hands are. */
function drawStudent(pen: Pen, { girl, bag }: Student, pose: Pose, swing: number): Spot[] {
  const go = ([x, y]: Spot, angle: number, length: number): Spot => [
    x + Math.sin(angle) * length,
    y + Math.cos(angle) * length,
  ];
  const line = (points: Spot[], width: number) => {
    pen.lineWidth = width;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.stroke();
  };
  const legs = pose.legs.map(([thigh, shin]) => {
    const knee = go([0, 0], thigh, 0.235);
    return { knee, foot: go(knee, shin, 0.225), shin };
  });
  const hipY = -Math.max(...legs.map(({ foot }) => foot[1])) - 0.025; // The lower foot always stands on the ground
  pen.save();
  pen.translate(0, hipY);
  for (const { knee, foot, shin } of legs) {
    line([[0, 0], knee], girl ? 0.075 : 0.1);
    line([knee, foot], 0.062);
    line([foot, [foot[0] + Math.cos(shin) * 0.075, foot[1] - Math.sin(shin) * 0.075]], 0.05);
  }
  const neck = go([0, 0], Math.PI - pose.lean, 0.33);
  const shoulder = go([0, 0], Math.PI - pose.lean, 0.285);
  // Shirt, and a skirt or shorts
  pen.lineWidth = 0.05;
  pen.beginPath();
  pen.moveTo(shoulder[0] - 0.075, shoulder[1]);
  pen.lineTo(shoulder[0] + 0.075, shoulder[1]);
  pen.lineTo(0.06, 0.01);
  pen.lineTo(-0.06, 0.01);
  pen.closePath();
  pen.fill();
  pen.stroke();
  if (girl) {
    const hem = (legs[0].knee[0] + legs[1].knee[0]) * 0.35;
    const spread = Math.max(0.11, Math.abs(legs[0].knee[0] - legs[1].knee[0]) * 0.42);
    pen.beginPath();
    pen.moveTo(-0.05, -0.08);
    pen.lineTo(0.05, -0.08);
    pen.lineTo(hem + spread, 0.17);
    pen.lineTo(hem - spread, 0.17);
    pen.closePath();
    pen.fill();
    pen.stroke();
  }
  if (bag) {
    pen.save();
    pen.rotate(pose.lean);
    pen.beginPath();
    pen.roundRect(-0.215, -0.3, 0.15, 0.23, 0.05);
    pen.fill();
    pen.restore();
  }
  // Head and hair
  const head = go(neck, Math.PI - pose.lean * 0.6, 0.115);
  line([neck, head], 0.06);
  pen.beginPath();
  pen.ellipse(head[0], head[1], 0.082, 0.094, 0, 0, 7);
  pen.fill();
  if (girl) {
    // Two plaits with ribbons
    for (const [side, length] of [
      [-1, 0.15],
      [-0.55, 0.13],
    ]) {
      const top: Spot = [head[0] + side * 0.078, head[1] + 0.03];
      const end = go(top, -0.35 - swing, length);
      line([top, end], 0.038);
      line(
        [
          [end[0] - 0.03, end[1] - 0.012],
          [end[0] + 0.03, end[1] + 0.012],
        ],
        0.03,
      );
    }
  } else {
    pen.beginPath();
    pen.ellipse(head[0] - 0.012, head[1] - 0.045, 0.09, 0.066, -0.15, 0, 7);
    pen.fill();
  }
  const hands = pose.arms.map(([upper, lower], i) => {
    const from: Spot = [shoulder[0] + (i ? -0.05 : 0.05), shoulder[1] + 0.01];
    const elbow = go(from, upper, 0.16);
    const hand = go(elbow, lower, 0.155);
    line([from, elbow], 0.062);
    line([elbow, hand], 0.05);
    return [hand[0], hand[1] + hipY] as Spot;
  });
  pen.restore();
  return hands;
}

function drawCup(pen: Pen, [a, b]: Spot[]) {
  pen.save();
  pen.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  pen.beginPath();
  pen.moveTo(-0.085, -0.2);
  pen.lineTo(0.085, -0.2);
  pen.quadraticCurveTo(0.075, -0.07, 0.018, -0.055);
  pen.lineTo(0.018, -0.015);
  pen.lineTo(0.06, 0.02);
  pen.lineTo(-0.06, 0.02);
  pen.lineTo(-0.018, -0.015);
  pen.lineTo(-0.018, -0.055);
  pen.quadraticCurveTo(-0.075, -0.07, -0.085, -0.2);
  pen.fill();
  pen.lineWidth = 0.02;
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(side * 0.085, -0.145, 0.036, 0, 7);
    pen.stroke();
  }
  pen.restore();
}

/** A film camera on three legs, in front of the student. */
function drawCamera(pen: Pen, up: number) {
  pen.save();
  pen.translate(0.42, 0);
  pen.scale(1, up);
  pen.lineWidth = 0.026;
  for (const foot of [-0.17, 0.02, 0.19]) {
    pen.beginPath();
    pen.moveTo(0, -0.6);
    pen.lineTo(foot, 0);
    pen.stroke();
  }
  pen.beginPath();
  pen.roundRect(-0.12, -0.77, 0.23, 0.16, 0.025);
  pen.fill();
  pen.beginPath();
  pen.moveTo(0.1, -0.715);
  pen.lineTo(0.2, -0.765);
  pen.lineTo(0.2, -0.615);
  pen.lineTo(0.1, -0.665);
  pen.fill();
  for (const [x, r] of [
    [-0.065, 0.055],
    [0.045, 0.045],
  ]) {
    pen.beginPath();
    pen.arc(x, -0.81, r, 0, 7);
    pen.fill();
  }
  pen.restore();
}

type Moment = {
  /** Where the student is, and how far there is still to run (from which side: 1 comes from the right) */
  x: number;
  left: number;
  side: 1 | -1;
  /** The height of the ground, and of a grown student */
  ground: number;
  body: number;
  /** Seconds since arriving. Below 0 while still running. */
  since: number;
  /** Time that slows down until everything stands still */
  flow: number;
  /** From 0 to 1: how happy everybody is, and how much is left of the jumping */
  cheers: number;
  energy: number;
  /** One little hop of the student with the cup, from 0 to 1 */
  hop?: number;
  color: string;
};

/** Draws one student who runs, then stands and does something. Gives back where the leading hand is. */
export function drawActor(pen: Pen, student: Student, moment: Moment): Spot {
  const { x, left, side, ground, since, flow, cheers, energy, hop = 0 } = moment;
  const unit = moment.body * student.tall;
  const settled = easeInOut(clamp(since / 0.32));
  let act: Pose = POSES.film;
  let jump = 0;
  if (student.act === "kite") {
    const pull = Math.sin(flow * 1.7 + x) * 0.1;
    const lean = POSES.kite.lean + pull * 0.5;
    act = {
      ...POSES.kite,
      lean,
      arms: POSES.kite.arms.map(([a, b]): Spot => [a + pull, b - pull]),
    };
  } else if (student.act === "jump") {
    const beat = Math.max(0, since - 0.3) / 0.56;
    if (since > 0.3) jump = Math.abs(Math.sin(Math.PI * beat)) * mix(0.14, 0.4, cheers) * energy;
    act = mixPoses(POSES.cheer, POSES.tuck, clamp(jump * 2.6));
  } else if (student.act === "cup") {
    act = mixPoses(POSES.carry, POSES.cup, cheers);
    jump = Math.sin(Math.PI * hop) * 0.13;
  }

  const pose =
    settled < 1 ? mixPoses(runPose((left / (unit * 1.35)) * -2 * Math.PI), act, settled) : act;
  const direction = settled > 0.5 ? student.look : -side;
  pen.save();
  pen.translate(x, ground - jump * unit);
  pen.scale(direction * unit, unit);
  pen.fillStyle = pen.strokeStyle = moment.color;
  pen.lineCap = pen.lineJoin = "round";
  const hands = drawStudent(
    pen,
    student,
    pose,
    since < 0 ? 0.9 : jump * 2 + Math.sin(flow * 2) * 0.08,
  );
  if (student.act === "cup") drawCup(pen, hands);
  if (student.act === "film" && since > 0) drawCamera(pen, easeOut(clamp(since / 0.35)));
  pen.restore();
  return [x + hands[0][0] * direction * unit, ground + (hands[0][1] - jump) * unit];
}

/** The string from a hand up to a kite. It hangs a little. */
export function drawString(
  pen: Pen,
  colors: Palette,
  [handX, handY]: Spot,
  [x, y]: Spot,
  slack: number,
) {
  pen.strokeStyle = `rgb(${colors.string} / 0.65)`;
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(handX, handY);
  pen.quadraticCurveTo(mix(handX, x, 0.35), mix(handY, y, 0.42) + slack, x, y);
  pen.stroke();
}

/** A paper kite in two colours. Its tail follows in waves, with small bows. */
export function drawKite(
  pen: Pen,
  colors: Palette,
  {
    at: [x, y],
    size,
    tilt,
    flow,
    tone,
  }: { at: Spot; size: number; tilt: number; flow: number; tone: number },
) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(tilt);
  pen.scale(size, size);
  const tail = (t: number): Spot => [Math.sin(t * 5 - flow * 2.2) * 0.13 * t, 0.62 + t * 1.25];
  pen.strokeStyle = `rgb(${colors.string} / 0.85)`;
  pen.lineWidth = 0.035;
  pen.beginPath();
  for (let t = 0; t <= 1; t += 0.05) pen.lineTo(...tail(t));
  pen.stroke();
  pen.fillStyle = colors.bows;
  for (const t of [0.35, 0.65, 0.95]) {
    const [bowX, bowY] = tail(t);
    pen.beginPath();
    pen.moveTo(bowX, bowY);
    pen.lineTo(bowX - 0.12, bowY - 0.06);
    pen.lineTo(bowX - 0.12, bowY + 0.06);
    pen.lineTo(bowX + 0.12, bowY - 0.06);
    pen.lineTo(bowX + 0.12, bowY + 0.06);
    pen.fill();
  }
  const [light, deep] = colors.kites[tone];
  const corners: Spot[] = [
    [0, -0.62],
    [0.48, -0.08],
    [0, 0.62],
    [-0.48, -0.08],
  ];
  corners.forEach((corner, i) => {
    pen.fillStyle = i % 2 ? deep : light;
    pen.beginPath();
    pen.moveTo(0, -0.08);
    pen.lineTo(...corner);
    pen.lineTo(...corners[(i + 1) % 4]);
    pen.fill();
  });
  pen.restore();
}
