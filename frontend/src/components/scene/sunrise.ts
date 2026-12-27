// The moving picture on the login page. The crest rises like the sun, students run up the hill in front of its light:
// some fly kites, some cheer, one films. The counters go up meanwhile. After about 8 seconds everything stands still.
import { drawActor, drawKite, drawString, type Spot, type Student } from "./students";
import {
  clamp,
  easeInOut,
  easeOut,
  fitCanvas,
  mix,
  mixColor,
  paintClouds,
  paintGlow,
  paintHill,
  paintSky,
  paintStars,
  palette,
  part,
  scatterStars,
  type Star,
  wantsCalm,
} from "./tools";

const RISE: [number, number] = [0.1, 2.9]; // When the crest rises, in seconds
const COUNT: [number, number] = [0.9, 4.1]; // When the counters run
const END = 8;
const LEAVE = 0.9; // How long the flight into the light takes after logging in

// Where the form stands beside the picture: on a wide screen, and on a phone held sideways ("low"). The same conditions
// are in first-light.css.
const WIDE_SCREEN = "(min-width: 900px)";
const LOW_SCREEN = "(min-width: 600px) and (max-height: 500px)";

// at: where they stop, counted from the crest in body heights. arrive: when, in seconds. fromRight: where they come from.
// kite: where in the sky (share of the width, share of the height above the horizon).
type Player = Student & {
  at: number;
  arrive: number;
  fromRight?: boolean;
  kite?: Spot;
  tone?: number;
};
const WIDE: Player[] = [
  { at: -4.75, arrive: 2.75, look: 1, tall: 1, act: "kite", kite: [0.435, 0.3], bag: true },
  {
    at: -3.55,
    arrive: 2.65,
    look: 1,
    tall: 0.86,
    act: "kite",
    girl: true,
    kite: [0.515, 0.13],
    tone: 1,
  },
  { at: -2.1, arrive: 2.7, look: 1, tall: 0.95, act: "jump", girl: true },
  { at: -1.05, arrive: 2.6, look: 1, tall: 1.04, act: "cup" },
  { at: -0.1, arrive: 2.5, look: -1, tall: 0.8, act: "jump", bag: true },
  { at: 1.35, arrive: 2, look: -1, tall: 1.02, act: "film", fromRight: true },
  {
    at: 2.35,
    arrive: 2.1,
    look: 1,
    tall: 0.9,
    act: "kite",
    girl: true,
    kite: [0.9, 0.17],
    tone: 1,
    fromRight: true,
  },
];
const NARROW: Player[] = [
  { at: -3.3, arrive: 2.4, look: 1, tall: 1, act: "kite", kite: [0.18, 0.28], bag: true },
  { at: -2, arrive: 2.4, look: 1, tall: 0.92, act: "jump", girl: true },
  { at: -0.95, arrive: 2.3, look: 1, tall: 1.02, act: "cup" },
  { at: 0.75, arrive: 1.9, look: -1, tall: 1, act: "film", fromRight: true },
  {
    at: 1.75,
    arrive: 2,
    look: 1,
    tall: 0.9,
    act: "kite",
    girl: true,
    kite: [0.84, 0.36],
    tone: 1,
    fromRight: true,
  },
];
// Share of the width, share of the height, size. On a phone there is less room.
const CLOUDS: [number, number, number][] = [
  [0.47, 0.42, 1],
  [0.95, 0.5, 0.8],
  [0.8, 0.09, 0.62],
  [0.12, 0.13, 0.8],
];
const FEW_CLOUDS: [number, number, number][] = [
  [0.12, 0.13, 0.9],
  [0.96, 0.52, 0.8],
  [0.06, 0.6, 0.6],
];

/** "scene" holds the canvas behind the crest, the crest, the canvas in front of it, the form and the number wheels. */
export function createSunrise(scene: HTMLElement) {
  const [canvas, front] = scene.querySelectorAll("canvas");
  const crest = scene.querySelector<HTMLElement>(".crest")!;
  const back = canvas.getContext("2d", { alpha: false })!;
  const pen = front.getContext("2d")!;
  const isCalm = wantsCalm();
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };

  let time = isCalm ? END : 0;
  let before: number | undefined; // The time of the last picture
  let leaving: number | undefined; // Seconds since logging in worked
  let frame = 0;
  let isOver = false;
  let countTime = COUNT;
  let wheels: { total: number; strips: HTMLElement[] }[] = [];
  let place = measure();

  // ---- Where everything is ----

  function measure() {
    const isLow = matchMedia(LOW_SCREEN).matches;
    const isWide = isLow || matchMedia(WIDE_SCREEN).matches;
    const width = scene.clientWidth;
    const height = canvas.clientHeight; // It is set in first-light.css.
    const size = isWide ? Math.min(height * 0.4, width * 0.26, 370) : 152;
    // The same 272 is in first-light.css. On a low screen, the browser's bars can cover the end of the water.
    const horizon = isWide ? Math.round(height * (isLow ? 0.64 : 0.7)) : 272;
    const sharpest = isWide && !isLow ? 1.5 : 2;
    fitCanvas(canvas, width, height, sharpest);
    fitCanvas(front, width, horizon, sharpest);
    const body = isWide ? Math.min(88, height * 0.1, width * 0.062) : 46; // Height of a student
    const lift = body * (isWide ? 1.5 : 1.44); // The crest hangs just above their heads
    const formEnd = isWide ? scene.querySelector(".login-form")!.getBoundingClientRect().right : 0;
    const sunX = isLow ? (formEnd + width) / 2 : isWide ? width * 0.69 : width / 2;
    for (const [name, value] of Object.entries({ horizon, size, lift, sun: sunX })) {
      scene.style.setProperty(`--${name}`, `${value}px`);
    }
    // Only where there is room: not behind the form, and not cut off by the edge of a small phone
    const from = isWide ? formEnd + body * 0.45 : body * 0.55;
    const players = (isWide ? WIDE : NARROW)
      .map((player) => ({ ...player, x: sunX + player.at * body }))
      .filter(({ x }) => x > from);
    const stars: Star[] = scatterStars(isWide ? 130 : 60, width, horizon);
    const crestY = horizon - lift - size / 2;
    return {
      width,
      height,
      isWide,
      isLow,
      horizon,
      size,
      body,
      lift,
      sunX,
      crestY,
      formEnd,
      players,
      stars,
    };
  }

  /** The hill the students stand on, and the one behind it: height above the horizon at x. */
  const groundAt = (x: number) =>
    place.body * (0.17 + 0.07 * Math.sin((x - place.sunX) / place.body / 2.1 + 1.7));
  const farHillAt = (x: number) => {
    const away = (x - place.sunX) / place.body;
    const waves = 0.52 + 0.24 * Math.sin(away * 0.62 + 0.5) + 0.08 * Math.sin(away * 1.4);
    return place.body * waves * (1 - 0.8 * Math.exp(-((away / 2.7) ** 2)));
  };

  // ---- One picture ----

  function draw() {
    const { width, height, horizon, sunX, size, isWide, isLow, crestY, lift, stars, formEnd } =
      place;
    const colors = palette();
    const dawn = easeInOut(part(time, RISE));
    const away = leaving === undefined ? 0 : easeInOut(clamp(leaving / LEAVE)) ** 1.4;
    const flow = END * easeOut(clamp(time / END)) * 1.5; // Water, kites and hair slow down until they stand still
    pointer.x += (pointer.toX - pointer.x) * 0.07;
    pointer.y += (pointer.toY - pointer.y) * 0.07;

    paintSky(back, colors, width, horizon, dawn);
    if (colors.hasStars) paintStars(back, stars, horizon, dawn, pointer.x * 2);
    else {
      const drift = (flow - END * 1.5) * 0.12 + pointer.x * -0.3;
      const unit = isWide && !isLow ? 34 : 17;
      paintClouds(back, isWide ? CLOUDS : FEW_CLOUDS, { width, horizon, unit, drift, dawn });
    }

    // The light behind the crest, and a wide band of it along the horizon. It swells once when the counters are done.
    const [, counted] = countTime;
    const swell = part(time, [counted, counted + 0.5]) * (1 - part(time, [counted + 0.5, END]));
    const strength = dawn * (1 + swell * 0.16) * (1 + away * 0.8);
    const light = { x: sunX, strength, floor: horizon };
    paintGlow(back, colors.band, {
      ...light,
      y: horizon,
      radius: size * 3.1 * (1 + away),
      flat: 0.42,
    });
    const lightY = mix(horizon + size * 0.6, crestY, dawn);
    paintGlow(back, colors.halo, { ...light, y: lightY, radius: size * 1.35 * (1 + away * 2) });
    drawWater(dawn, flow, away);

    // Quiet ground for the words of the form
    if (isWide) {
      const end = isLow ? formEnd * 1.3 : width * 0.5;
      const shade = back.createLinearGradient(0, 0, end, 0);
      shade.addColorStop(0, `rgb(${colors.behindForm} / 0.88)`);
      shade.addColorStop(0.6, `rgb(${colors.behindForm} / 0.6)`);
      shade.addColorStop(1, `rgb(${colors.behindForm} / 0)`);
      back.fillStyle = shade;
      back.fillRect(0, 0, end, height);
    }
    if (away) {
      back.fillStyle = `rgb(${colors.flash} / ${away ** 3 * 0.85})`;
      back.fillRect(0, 0, width, height);
    }
    const rise = easeOut(part(time, [RISE[0] + 0.1, RISE[1]]));
    crest.style.transform = `translateY(${mix(size + lift, 0, rise)}px) scale(${1 + away * 1.6})`;
    drawFront(flow);
    // Logging in: the hill comes towards us and we fly over it, into the light
    front.style.transform = away ? `translateY(${away * 60}%) scale(${1 + away * 1.8})` : "";
    front.style.opacity = String(1 - away ** 2);
    turnWheels(easeInOut(part(time, countTime)));
  }

  function drawWater(dawn: number, flow: number, away: number) {
    const { width, height, horizon, sunX, size, isWide } = place;
    const colors = palette();
    const depth = isWide ? height - horizon : 190;
    const water = back.createLinearGradient(0, horizon, 0, horizon + depth);
    water.addColorStop(0, mixColor(colors.water.far, dawn));
    water.addColorStop(0.35, mixColor(colors.water.near, dawn));
    water.addColorStop(1, `rgb(${colors.water.page.join(" ")})`); // It ends in the colour of the page
    back.fillStyle = water;
    back.fillRect(0, horizon, width, height - horizon);
    // The path of light on the water: short strokes that get wider and rarer towards us
    back.fillStyle = colors.path;
    const lines = isWide ? 46 : 30;
    for (let i = 0; i < lines; i++) {
      const near = i / lines;
      const y = horizon + 2 + near ** 1.7 * depth * 0.92;
      const spread = size * mix(0.34, 0.8, near);
      for (let k = 0; k < 3; k++) {
        const shift = Math.sin(flow * (0.7 + near * 0.5) + i * 2.4 + k * 2.1);
        const wave = 0.55 + 0.45 * Math.cos(flow * 0.9 + i * 1.3 + k);
        const long = Math.max(2, mix(12, 74, near) * wave * (isWide ? 1 : 0.7));
        const x = sunX + shift * spread * (0.25 + k * 0.35) - long / 2 + pointer.x * 4;
        back.globalAlpha = clamp(dawn * (1 - near) ** 1.5 * mix(0.85, 0.4, k / 2) * (1 + away));
        back.beginPath();
        back.roundRect(x, y, long, mix(1, 3, near), 2);
        back.fill();
      }
    }
    back.globalAlpha = 1;
  }

  // ---- In front of the crest: hills, students, kites ----

  function drawFront(flow: number) {
    const { width, horizon, formEnd, players } = place;
    const colors = palette();
    pen.clearRect(0, 0, width, horizon);
    paintHill(pen, colors.farHill, width, horizon, farHillAt);
    for (const player of players) drawPlayer(player, flow);
    paintHill(pen, colors.students, width, horizon, groundAt);
    if (formEnd && !colors.hasStars) {
      // By day the button is as dark as the hill. The hill fades out behind the form, so the button stands alone.
      const fade = pen.createLinearGradient(0, 0, formEnd + 24, 0);
      fade.addColorStop(0.8, "rgb(0 0 0 / 0.86)");
      fade.addColorStop(1, "rgb(0 0 0 / 0)");
      pen.globalCompositeOperation = "destination-out";
      pen.fillStyle = fade;
      pen.fillRect(0, 0, formEnd + 24, horizon);
      pen.globalCompositeOperation = "source-over";
    }
  }

  function drawPlayer(player: Player & { x: number }, flow: number) {
    const { width, horizon, body, isWide } = place;
    const colors = palette();
    const counted = countTime[1];
    const left = Math.max(0, player.arrive - time) * body * 3.4; // How far they still have to run
    const x = player.x + (player.fromRight ? left : -left);
    if (x < -body || x > width + body) return;
    const since = time - player.arrive;
    const hand = drawActor(pen, player, {
      x,
      left,
      side: player.fromRight ? 1 : -1,
      ground: horizon - groundAt(x) + 2,
      body,
      since,
      flow,
      cheers: easeOut(clamp((time - counted) / 0.35)), // Everybody is happy when the counters are done.
      energy: 1 - clamp((time - counted - 1) / (END - counted - 1.4)),
      hop: clamp((time - counted - 0.05) / 0.5),
      color: colors.students,
    });
    if (!player.kite || since <= 0.1) return;

    const { at, tone = 0 } = player;
    const [toX, toY] = [player.kite[0] * width, player.kite[1] * horizon];
    const up = easeOut(clamp(since / 2.8));
    const kite: Spot = [
      mix(hand[0], toX, up ** 0.8) +
        (Math.sin(flow * 0.9 + at) * body * 0.14 - pointer.x * 18) * up,
      mix(hand[1] - body * 0.3, toY, up) +
        (Math.cos(flow * 1.2 + at) * body * 0.07 - pointer.y * 10) * up,
    ];
    drawString(pen, colors, hand, kite, body * 0.28 * up);
    drawKite(pen, colors, {
      at: kite,
      size: body * (isWide ? 0.46 : 0.5) * mix(0.55, 1, up),
      tilt: (toX < hand[0] ? -0.32 : 0.32) + Math.sin(flow * 1.1 + at) * 0.09,
      flow,
      tone,
    });
  }

  // ---- Counters: number wheels, like in an old camera ----

  function turnWheels(share: number) {
    for (const { total, strips } of wheels) {
      const value = total * share;
      strips.forEach((strip, power) => {
        const unit = 10 ** power;
        // A wheel only turns while the wheel to its right goes from 9 to 0.
        const rest = value % unit;
        const turn =
          power === 0 ? value % 10 : (Math.floor(value / unit) % 10) + clamp(rest - (unit - 1));
        strip.style.transform = `translateY(${-turn * (100 / 11)}%)`;
      });
    }
  }

  // ---- Running ----

  function next(now: number) {
    // After a pause, such as a hidden tab, it goes on and doesn't jump.
    const passed = Math.min(0.05, (now - (before ?? now)) / 1000);
    before = now;
    time = Math.min(END, time + passed);
    if (leaving !== undefined) leaving += passed;
    draw();
    const drift = Math.abs(pointer.toX - pointer.x) + Math.abs(pointer.toY - pointer.y);
    frame = time < END || leaving !== undefined || drift > 0.004 ? requestAnimationFrame(next) : 0;
  }
  function run() {
    if (frame || isOver) return;
    before = undefined;
    frame = requestAnimationFrame(next);
  }

  function handlePointer({ clientX, clientY }: PointerEvent) {
    pointer.toX = clientX / innerWidth - 0.5;
    pointer.toY = clientY / innerHeight - 0.5;
    run();
  }
  if (!isCalm && matchMedia("(hover: hover)").matches) {
    scene.addEventListener("pointermove", handlePointer);
  }
  // On phones the address bar comes and goes, and an error makes the form longer. That must not move the sky.
  const observer = new ResizeObserver(() => {
    if (scene.clientWidth === place.width && canvas.clientHeight === place.height) return;
    if (scene.clientWidth === 0) return; // Next.js hides pages that it keeps in memory.
    place = measure();
    draw();
  });
  observer.observe(scene);

  draw();
  if (!isCalm) run();

  return {
    /** After changing between light and dark */
    repaint: draw,
    /** The numbers come from the database and may be a little late. Their wheels then start later. */
    startCounters() {
      wheels = [...scene.querySelectorAll<HTMLElement>("[data-total]")].map((box) => ({
        total: Number(box.dataset.total),
        strips: [...box.querySelectorAll<HTMLElement>("[data-strip]")].reverse(),
      }));
      if (time < END - 1.5) {
        const start = Math.max(COUNT[0], time);
        countTime = [start, Math.max(COUNT[1], start + 1.2)];
      }
      draw();
    },
    /** Flies over the hill into the light. Done when the next page may come. */
    async leave() {
      if (isCalm) return;
      time = Math.max(time, countTime[1]);
      leaving = 0;
      run();
      await new Promise((done) => setTimeout(done, 700));
    },
    stop() {
      isOver = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.removeEventListener("pointermove", handlePointer);
    },
  };
}
