import type { KeyboardEvent, ReactNode, SVGProps } from "react";
import type { AvatarAppearance } from "../avatar";

/* Chunky 2D cartoon avatar: thick dark outline, flat fills, one soft shade tone per colour. */

const INK = "#2b211f";
const OUTLINE = 3.6;
const SHOE_HEIGHT = 20;
const GROUND_Y = 282;
const SOLE = "#f7f3ea";
const SIDES = [-1, 1] as const;

type HairStyle = AvatarAppearance["hairStyle"];
export type AvatarPart = "hair" | "face" | "eyes" | "shirt" | "arms" | "trousers" | "shoes";

/** Styles whose hair falls over the ears, so the ears are not drawn. */
const EARS_HIDDEN: readonly HairStyle[] = ["wavy", "long", "layered", "bob", "dreads", "hijab"];

/** Darken (amount < 0) or lighten (amount > 0) a #rrggbb colour. */
function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const mix = (channel: number) => Math.round(amount < 0 ? channel * (1 + amount) : channel + (255 - channel) * amount);
  const r = mix((value >> 16) & 255);
  const g = mix((value >> 8) & 255);
  const b = mix(value & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Blend two #rrggbb colours (t = 0 gives a, t = 1 gives b). */
function blend(a: string, b: string, t: number): string {
  const av = parseInt(a.slice(1), 16);
  const bv = parseInt(b.slice(1), 16);
  const mix = (shift: number) => Math.round(((av >> shift) & 255) * (1 - t) + ((bv >> shift) & 255) * t);
  return `#${((1 << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)).toString(16).slice(1)}`;
}

/** Draws the same shapes as one merged blob with a single outer outline (no seams between overlapping shapes). */
function Merged({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <>
      <g fill={INK} stroke={INK} strokeWidth={OUTLINE * 2}>{children}</g>
      <g fill={fill} stroke="none">{children}</g>
    </>
  );
}

/** Draws children once as drawn (left side) and once mirrored (right side). */
function Mirror({ children }: { children: ReactNode }) {
  return <>{SIDES.map((side) => <g key={side} transform={`scale(${side} 1)`}>{children}</g>)}</>;
}

/** A curved leaf-shaped lock of hair from base to tip. Positive bend curls to the left of the direction of travel. */
function leaf(bx: number, by: number, tx: number, ty: number, bend: number, width: number): string {
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const f = (value: number) => value.toFixed(1);
  const [a, b] = [bend + width, bend - width];
  return `M${f(bx)},${f(by)} Q${f(mx + nx * a)},${f(my + ny * a)} ${f(tx)},${f(ty)} Q${f(mx + nx * b)},${f(my + ny * b)} ${f(bx)},${f(by)} Z`;
}

/** A dreadlock: a thick rounded rope with a few bands across it. */
function Rope({ from, ctrl, to, width, hair, shadeColor }: { from: [number, number]; ctrl: [number, number]; to: [number, number]; width: number; hair: string; shadeColor: string }) {
  const d = `M${from[0]},${from[1]} Q${ctrl[0]},${ctrl[1]} ${to[0]},${to[1]}`;
  const bands = [0.3, 0.5, 0.7, 0.88].map((t) => {
    const x = (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * ctrl[0] + t ** 2 * to[0];
    const y = (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * ctrl[1] + t ** 2 * to[1];
    const tx = 2 * (1 - t) * (ctrl[0] - from[0]) + 2 * t * (to[0] - ctrl[0]);
    const ty = 2 * (1 - t) * (ctrl[1] - from[1]) + 2 * t * (to[1] - ctrl[1]);
    const len = Math.hypot(tx, ty) || 1;
    const px = (-ty / len) * width * 0.36;
    const py = (tx / len) * width * 0.36;
    return `M${(x - px).toFixed(1)},${(y - py).toFixed(1)} L${(x + px).toFixed(1)},${(y + py).toFixed(1)}`;
  });
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + OUTLINE * 2} />
      <path d={d} fill="none" stroke={hair} strokeWidth={width} />
      {bands.map((band) => <path key={band} d={band} fill="none" stroke={shadeColor} strokeWidth="1.8" />)}
    </>
  );
}

interface HairParts {
  /** Drawn before the body (e.g. a ponytail hanging behind the shoulder). */
  behind?: ReactNode;
  /** Drawn over the shoulders but behind the head (long hair, buns). */
  back?: ReactNode;
  /** Drawn over the face edges: the main hair shape. */
  front: ReactNode;
}

interface HairPalette {
  hair: string;
  shade: string;
  light: string;
  stubble: string;
  tie: string;
}

const strand = (d: string, stroke: string, width = 2.4) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} />;

/** Short cropped cap used by the buzz, undercut and mohawk styles. */
const CAP = "M-47,-2 C-51,-30 -42,-55 0,-56 C42,-55 51,-30 47,-2 L43,-12 C41,-24 24,-31 0,-31 C-24,-31 -41,-24 -43,-12 Z";

/** Dome with the hairline cut out, shared by the long and tied-back styles. */
const SPIKY = "M-47,0 L-51,-18 L-48,-38 L-56,-52 L-36,-50 L-40,-70 L-22,-58 L-18,-76 L-5,-60 L6,-78 L14,-60 L28,-74 L30,-54 L46,-62 L42,-42 L52,-28 L47,0 L41,-6 L40,-24 L30,-11 L22,-28 L11,-8 L3,-29 L-8,-12 L-15,-29 L-27,-9 L-33,-26 L-40,-20 L-41,-4 Z";

const CURLS: readonly (readonly [number, number, number])[] = [
  [-40, -34, 12], [-30, -48, 13], [-14, -58, 13], [4, -62, 13], [22, -58, 13], [36, -48, 13], [44, -32, 12],
  [-47, -14, 10], [47, -14, 10],
  [-30, -20, 10], [-16, -26, 10], [0, -23, 10], [16, -27, 10], [31, -20, 10],
];

const MESSY_TOP: readonly (readonly [number, number, number, number, number, number])[] = [
  [-32, -46, -50, -68, -6, 11], [-16, -50, -22, -76, 6, 11], [0, -52, 10, -80, 8, 11], [16, -50, 34, -74, -6, 11], [30, -44, 54, -58, -8, 11],
];
const MESSY_FRINGE: readonly (readonly [number, number, number, number, number, number])[] = [
  [-36, -34, -31, -8, -5, 9], [-20, -36, -13, -12, 5, 9], [-4, -36, 3, -4, -6, 9], [12, -36, 22, -10, 5, 9], [28, -34, 37, -4, -4, 9],
];

function buildHair({ hair, shade: hs, light: hl, stubble, tie }: HairPalette, hijab: ReactNode): Record<HairStyle, HairParts> {
  /** Hair that frames the face: the dome continues down the cheeks to `len`, with the hairline dipping to `partY` at the centre. */
  const frame = (len: number, partY: number) => (
    <path
      d={`M-48,${len} C-59,${len * 0.1} -52,-60 0,-61 C52,-60 59,${len * 0.1} 48,${len} L42,${len - 4} C41,${len * 0.35} 42,${len * 0.05} 40,-14 C36,${partY + 19} 28,${partY + 13} 20,${partY + 9} C12,${partY + 5} 6,${partY + 3} 0,${partY} C-6,${partY + 3} -12,${partY + 5} -20,${partY + 9} C-28,${partY + 13} -36,${partY + 19} -40,-14 C-42,${len * 0.05} -41,${len * 0.35} -42,${len - 4} Z`}
      fill={hair}
    />
  );
  const framing = (partY: number) => `M-30,${partY + 11} C-42,${partY + 19} -46,-14 -44,-2 M30,${partY + 11} C42,${partY + 19} 46,-14 44,-2 M0,${partY} C0,${partY - 7} 0,${partY - 11} 0,${partY - 14}`;

  return {
    buzz: {
      front: (
        <>
          <path d="M-43,-12 C-41,-24 -24,-31 0,-31 C24,-31 41,-24 43,-12 L40,-8 C38,-19 22,-26 0,-26 C-22,-26 -38,-19 -40,-8 Z" fill={stubble} stroke="none" opacity=".7" />
          <path d={CAP} fill={hair} />
          {strand("M-24,-48 Q-8,-54 10,-52", hl, 2.2)}
        </>
      ),
    },

    short: {
      front: (
        <>
          <path d={SPIKY} fill={hair} />
          {strand("M22,-28 L24,-46 M3,-29 L4,-50 M-15,-29 L-20,-46", hs)}
        </>
      ),
    },

    quiff: {
      front: (
        <>
          <path
            d="M-47,-2 C-53,-24 -49,-46 -36,-55 C-34,-70 -6,-80 16,-74 C36,-70 42,-60 40,-54 C51,-46 53,-22 47,-2 L42,-8 C41,-20 36,-28 26,-32 C14,-39 -2,-37 -12,-30 C-22,-27 -36,-24 -41,-8 Z"
            fill={hair}
          />
          {strand("M-22,-52 C-12,-66 10,-70 26,-60 M-26,-40 C-16,-52 6,-56 20,-48", hs)}
          {strand("M-16,-66 C-6,-72 6,-72 14,-68", hl, 2.2)}
        </>
      ),
    },

    fringe: {
      front: (
        <>
          <path
            d="M-47,2 C-55,-24 -49,-54 0,-60 C49,-54 55,-24 47,2 L43,-6 C43,-11 41,-15 38,-18 C30,-12 12,-11 0,-11 C-12,-11 -30,-12 -38,-18 C-41,-15 -43,-11 -43,-6 Z"
            fill={hair}
          />
          {strand("M0,-58 C-2,-44 -2,-30 -3,-14 M-30,-50 C-34,-38 -34,-28 -35,-18 M30,-50 C34,-38 34,-28 35,-18", hs)}
          {strand("M-22,-52 Q-8,-58 8,-57", hl, 2.2)}
        </>
      ),
    },

    sidePart: {
      front: (
        <>
          <path
            d="M-47,-2 C-54,-26 -48,-52 -16,-58 C10,-64 44,-56 49,-26 C51,-14 49,-6 47,-2 L42,-8 C41,-18 34,-26 22,-29 C8,-32 -4,-36 -10,-44 C-18,-36 -32,-34 -42,-18 L-42,-6 Z"
            fill={hair}
          />
          {strand("M-10,-44 C-11,-52 -10,-57 -8,-60", hs)}
          {strand("M-6,-47 C8,-56 28,-52 40,-38 M-4,-41 C10,-47 28,-44 38,-30", hs)}
          {strand("M-2,-58 C12,-62 28,-58 38,-50", hl, 2.2)}
        </>
      ),
    },

    undercut: {
      front: (
        <>
          <path d={CAP} fill={stubble} />
          <path
            d="M-47,-2 C-53,-22 -47,-45 -31,-53 C-13,-62 13,-61 30,-51 C43,-43 48,-23 47,-2 C36,-9 27,-10 18,-4 C7,1 -1,-4 -11,-2 C-23,-7 -32,-2 -40,1 Z"
            fill={hair}
          />
          {strand("M-30,-46 C-12,-55 12,-54 31,-44 M-34,-34 C-14,-43 14,-42 37,-30", hs)}
          {strand("M-12,-55 C-2,-60 9,-59 18,-55", hl, 2.2)}
          {strand("M-37,-23 C-16,-32 13,-31 40,-19 M-35,-10 C-18,-17 5,-15 27,-7", hs, 2.2)}
        </>
      ),
    },

    messy: {
      front: (
        <>
          <Merged fill={hair}>
            <ellipse cx="0" cy="-34" rx="46" ry="22" />
            <path d={leaf(-40, -36, -46, -2, 3, 6)} />
            <path d={leaf(40, -36, 46, -2, -3, 6)} />
            {MESSY_TOP.map(([bx, by, tx, ty, bend, width]) => <path key={`t${bx}`} d={leaf(bx, by, tx, ty, bend, width)} />)}
            {MESSY_FRINGE.map(([bx, by, tx, ty, bend, width]) => <path key={`f${bx}`} d={leaf(bx, by, tx, ty, bend, width)} />)}
          </Merged>
          {strand("M-30,-30 C-32,-24 -32,-16 -31,-12 M-12,-32 C-12,-26 -9,-20 -6,-16 M8,-32 C10,-26 12,-20 14,-14 M26,-30 C30,-24 33,-16 35,-10", hs, 2)}
          {strand("M-10,-52 C-14,-60 -18,-66 -22,-70 M10,-54 C12,-62 14,-68 16,-74", hs, 2)}
        </>
      ),
    },

    curly: {
      front: (
        <>
          <Merged fill={hair}>
            <ellipse cx="0" cy="-36" rx="42" ry="22" />
            {CURLS.map(([cx, cy, r]) => <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} />)}
          </Merged>
          {[[-30, -48], [-4, -62], [34, -48], [-16, -26], [16, -27], [-42, -32]].map(([cx, cy]) => (
            <path key={`${cx},${cy}`} d={`M${cx + 3},${cy - 4} a4.5,4.5 0 1 0 2,6`} fill="none" stroke={hs} strokeWidth="2" />
          ))}
        </>
      ),
    },

    wavy: {
      back: (
        <Mirror>
          <path d="M-44,-12 C-56,0 -58,14 -54,26 C-50,38 -58,46 -56,58 C-55,68 -48,74 -41,76 C-37,68 -40,60 -36,50 L-33,18 Z" fill={hair} />
          {strand("M-49,8 C-52,20 -47,32 -50,44 C-52,54 -48,62 -45,68", hs)}
        </Mirror>
      ),
      front: (
        <>
          {frame(30, -45)}
          {strand(framing(-45), hs)}
          {strand("M-30,-52 C-20,-58 -8,-60 0,-59", hl, 2.2)}
        </>
      ),
    },

    long: {
      back: (
        <Mirror>
          <path d="M-45,-12 C-57,10 -58,40 -55,62 C-54,74 -53,84 -52,90 L-35,92 C-36,70 -36,40 -34,14 Z" fill={hair} />
          {strand("M-50,10 C-52,34 -51,58 -48,82", hs)}
          {strand("M-43,24 C-44,44 -43,62 -41,82", hs, 2)}
        </Mirror>
      ),
      front: (
        <>
          {frame(34, -45)}
          {strand(framing(-45), hs)}
          {strand("M-30,-52 C-20,-58 -8,-60 0,-59", hl, 2.2)}
        </>
      ),
    },

    layered: {
      back: (
        <Mirror>
          <path d="M-45,-12 C-57,6 -58,26 -56,44 L-62,58 L-52,55 L-53,68 L-44,60 L-40,70 L-34,50 L-33,14 Z" fill={hair} />
          {strand("M-50,12 C-52,28 -50,40 -52,52", hs)}
        </Mirror>
      ),
      front: (
        <>
          {frame(42, -36)}
          {strand(framing(-36), hs)}
          {strand("M-28,-52 C-18,-58 -6,-60 4,-59", hl, 2.2)}
        </>
      ),
    },

    bob: {
      back: (
        <Mirror>
          <path d="M-45,-12 C-58,4 -60,24 -56,38 C-52,46 -42,48 -35,42 L-33,12 Z" fill={hair} />
          {strand("M-50,10 C-53,22 -51,32 -47,40", hs)}
        </Mirror>
      ),
      front: (
        <>
          <path
            d="M-48,36 C-60,6 -52,-60 0,-61 C52,-60 60,6 48,36 L40,34 C41,20 42,8 43,-4 C43,-9 41,-14 38,-17 C26,-12 10,-16 0,-14 C-10,-16 -26,-12 -38,-17 C-41,-14 -43,-9 -43,-4 C-42,8 -41,20 -40,34 Z"
            fill={hair}
          />
          {strand("M0,-59 C-2,-44 -2,-30 -3,-17 M-30,-50 C-34,-38 -34,-28 -36,-19 M30,-50 C34,-38 34,-28 36,-19", hs)}
          {strand("M-24,-54 Q-8,-60 10,-59", hl, 2.2)}
        </>
      ),
    },

    ponytail: {
      behind: (
        <>
          <path d="M48,-26 C68,-24 80,6 74,36 C71,54 64,68 56,80 C50,66 50,56 48,44 C46,28 50,12 46,-10 Z" fill={hair} />
          {strand("M56,-12 C66,6 66,30 60,56", hs)}
        </>
      ),
      front: (
        <>
          <path
            d="M-47,-2 C-53,-26 -46,-52 -14,-58 C14,-62 46,-54 49,-26 C51,-14 49,-6 47,-2 L42,-8 C41,-18 36,-26 26,-30 C12,-34 -8,-38 -16,-44 C-24,-34 -36,-26 -42,-10 Z"
            fill={hair}
          />
          {strand("M-10,-48 C6,-58 28,-52 40,-38 M-4,-42 C12,-48 30,-44 40,-30", hs)}
          {strand("M-2,-59 C12,-62 28,-58 40,-50", hl, 2.2)}
          <ellipse cx="49" cy="-24" rx="4.6" ry="7.5" transform="rotate(-14 49 -24)" fill={tie} />
        </>
      ),
    },

    bun: {
      back: (
        <>
          <circle cx="0" cy="-68" r="15" fill={hair} />
          {strand("M-8,-72 Q0,-79 8,-72 M-9,-64 Q0,-58 9,-64", hs, 2)}
        </>
      ),
      front: (
        <>
          <path
            d="M-47,-2 C-54,-26 -46,-56 0,-58 C46,-56 54,-26 47,-2 L42,-8 C41,-22 30,-34 14,-38 C8,-40 4,-44 0,-47 C-4,-44 -8,-40 -14,-38 C-30,-34 -41,-22 -42,-8 Z"
            fill={hair}
          />
          {strand("M-30,-40 C-26,-52 -14,-60 -4,-64 M30,-40 C26,-52 14,-60 4,-64", hs)}
          <rect x="-11" y="-57" width="22" height="7" rx="3.5" fill={tie} />
        </>
      ),
    },

    dreads: {
      back: (
        <Mirror>
          <Rope from={[-46, -14]} ctrl={[-64, 26]} to={[-56, 70]} width={10} hair={hair} shadeColor={hs} />
          <Rope from={[-42, 0]} ctrl={[-56, 44]} to={[-47, 88]} width={10} hair={hair} shadeColor={hs} />
          <Rope from={[-36, 10]} ctrl={[-42, 40]} to={[-35, 68]} width={9} hair={hair} shadeColor={hs} />
        </Mirror>
      ),
      front: (
        <>
          <path
            d="M-47,0 C-55,-26 -48,-60 0,-63 C48,-60 55,-26 47,0 L42,-6 L40,-26 C40,-12 27,-12 26.5,-26 C26.5,-10 13,-10 13,-26 C13,-12 -0.5,-12 -0.5,-26 C-0.5,-10 -14,-10 -14,-26 C-14,-12 -27.5,-12 -27.5,-26 C-27.5,-10 -41,-10 -41,-26 L-42,-6 Z"
            fill={hair}
          />
          {[-30, -14, 2, 18, 32].map((x) => <path key={x} d={`M${x},-60 C${x + 2},-52 ${x},-44 ${x + 1},-32`} fill="none" stroke={hs} strokeWidth="2" />)}
          {[-34, -20, -6, 8, 22, 36].map((x) => <path key={x} d={`M${x - 3},-24 L${x + 3},-24`} fill="none" stroke={hs} strokeWidth="1.8" />)}
        </>
      ),
    },

    mohawk: {
      front: (
        <>
          <path d={CAP} fill={stubble} />
          <path
            d="M-20,-28 C-23,-42 -22,-52 -25,-60 L-14,-70 L-9,-61 L-2,-82 L5,-63 L12,-76 L15,-62 L25,-66 L21,-50 C21,-42 20,-34 19,-28 C10,-22 -10,-22 -20,-28 Z"
            fill={hair}
          />
          {strand("M-10,-30 L-13,-60 M0,-25 L-1,-70 M10,-30 L12,-62", hs, 2)}
        </>
      ),
    },

    hijab: { front: hijab },
  };
}

interface AvatarPreviewProps {
  avatar: AvatarAppearance;
  selectedPart?: AvatarPart;
  partLabels?: Record<AvatarPart, string>;
  onSelectPart?: (part: AvatarPart) => void;
}

export function AvatarPreview({ avatar, selectedPart, partLabels, onSelectPart }: AvatarPreviewProps) {
  // Height changes the legs and overall size, but never the head, so it still reads as a cartoon.
  const tall = Math.min(1, Math.max(0, (avatar.height - 140) / 60));
  const scale = 0.86 + 0.1 * tall;
  const legLength = 56 + 12 * tall;
  const hip = -(SHOE_HEIGHT + legLength);
  const shoulder = hip - 70;
  const headY = shoulder - 42;

  const skin = avatar.skinColor;
  const skinShade = shade(skin, -0.14);
  const shirt = avatar.shirtColor;
  const shirtShade = shade(shirt, -0.16);
  const jeans = avatar.trousersColor;
  const jeansShade = shade(jeans, -0.18);
  const hair = avatar.hairColor;
  const hairShade = shade(hair, -0.28);
  const hairLight = shade(hair, 0.22);
  const shoes = avatar.shoesColor;
  const shoesShade = shade(shoes, 0.22);

  const s = shoulder;
  const torso = `M-24,${s} L24,${s} Q30,${s} 31,${s + 8} L33,${hip + 2} Q33,${hip + 6} 28,${hip + 6} L-28,${hip + 6} Q-33,${hip + 6} -33,${hip + 2} L-31,${s + 8} Q-30,${s} -24,${s} Z`;
  const torsoShade = `M15,${s} L24,${s} Q30,${s} 31,${s + 8} L33,${hip + 2} Q33,${hip + 6} 28,${hip + 6} L15,${hip + 6} Z`;
  const sleeve = `M-22,${s + 1} Q-37,${s - 1} -43,${s + 10} L-50,${s + 28} Q-51,${s + 33} -46,${s + 34} L-31,${s + 32} Q-28,${s + 31} -29,${s + 27} L-30,${s + 12} Z`;
  const armPath = `M-39,${s + 26} L-43,${hip - 4}`;
  const handY = hip - 4;

  const head = "M-46,-4 C-46,-32 -27,-50 0,-50 C27,-50 46,-32 46,-4 C46,24 28,46 0,46 C-28,46 -46,24 -46,-4 Z";

  const hijabFront = (
    <>
      {/* One wrap: outer silhouette minus a face opening (evenodd), ending at the chin so nothing reaches the shoulders */}
      <path
        fillRule="evenodd"
        fill={hair}
        d="M0,-61 C30,-61 53,-40 53,-8 C53,14 49,30 38,40 C29,47 15,51 0,51 C-15,51 -29,47 -38,40 C-49,30 -53,14 -53,-8 C-53,-40 -30,-61 0,-61 Z
           M0,-40 C-26,-40 -42,-24 -42,-3 C-42,22 -26,43 0,45 C26,43 42,22 42,-3 C42,-24 26,-40 0,-40 Z"
      />
      {/* fabric folds and a soft highlight over the forehead */}
      <Mirror>
        <path d="M-32,-49 C-43,-38 -47,-22 -47,-3" fill="none" stroke={hairShade} strokeWidth="2.4" />
        <path d="M-46,18 C-44,29 -37,38 -27,44" fill="none" stroke={hairShade} strokeWidth="2.4" />
      </Mirror>
      <path d="M-22,-50 Q0,-58 22,-50" fill="none" stroke={hairLight} strokeWidth="2.4" />
    </>
  );

  const hairParts = buildHair(
    { hair, shade: hairShade, light: hairLight, stubble: blend(skin, hair, 0.72), tie: SOLE },
    hijabFront,
  )[avatar.hairStyle];

  const selectablePart = (part: AvatarPart): SVGProps<SVGGElement> => {
    if (!onSelectPart) return {};
    return {
      className: `avatar-part${selectedPart === part ? " is-selected" : ""}`,
      role: "button",
      tabIndex: 0,
      "aria-label": partLabels?.[part] ?? part,
      onClick: () => onSelectPart(part),
      onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelectPart(part);
        }
      },
    };
  };

  return (
    <svg className="avatar-illustration" viewBox="0 0 200 300" role={onSelectPart ? "group" : "img"} aria-label="Customizable illustrated class avatar">
      <ellipse cx="100" cy={GROUND_Y + 1} rx={56 * scale} ry="8" fill="#2a2420" opacity=".2" />
      <g transform={`translate(100 ${GROUND_Y}) scale(${scale})`} stroke={INK} strokeWidth={OUTLINE} strokeLinecap="round" strokeLinejoin="round">
        {hairParts.behind && <g {...selectablePart("hair")} transform={`translate(0 ${headY})`}>{hairParts.behind}</g>}

        {/* legs */}
        <g {...selectablePart("trousers")}><Mirror>
          <rect x="-29" y={hip - 2} width="26" height={legLength + 10} rx="6" fill={jeans} stroke="none" />
          <rect x="-12" y={hip + 4} width="9" height={legLength + 4} fill={jeansShade} stroke="none" />
          <rect x="-29" y={hip - 2} width="26" height={legLength + 10} rx="6" fill="none" />
        </Mirror></g>

        {/* sneakers */}
        <g {...selectablePart("shoes")}><Mirror>
          <path d="M-5,-20 L-29,-20 L-32,-12 C-43,-11 -44,0 -39,0 L-5,0 Q-2,0 -3,-8 Z" fill={shoes} />
          <path d="M-12,-14 L-23,-14 M-12,-9 L-27,-9" fill="none" stroke={shoesShade} strokeWidth="2" />
          <path d="M-42,-6 L-3.5,-6 L-4,-1 Q-4.5,0 -6,0 L-39,0 C-42,0 -43.5,-3 -42,-6 Z" fill={SOLE} />
        </Mirror></g>

        {/* shirt */}
        <g {...selectablePart("shirt")}>
          <path d={torso} fill={shirt} stroke="none" />
          <path d={torsoShade} fill={shirtShade} stroke="none" />
          <path d={torso} fill="none" />
        </g>

        {/* arms and hands */}
        <g {...selectablePart("arms")}><Mirror>
          <path d={armPath} fill="none" stroke={INK} strokeWidth={12 + OUTLINE * 2} />
          <circle cx="-43" cy={handY} r={8.5 + OUTLINE / 2} fill={INK} stroke="none" />
          <path d={armPath} fill="none" stroke={skin} strokeWidth="12" />
          <circle cx="-43" cy={handY} r="8.5" fill={skin} stroke="none" />
          <rect x="-45" y={s + 33} width="10" height="5" fill={skinShade} stroke="none" />
        </Mirror></g>

        {/* sleeves */}
        <g {...selectablePart("shirt")}><Mirror>
          <path d={sleeve} fill={shirt} />
        </Mirror></g>

        {/* collar */}
        <g {...selectablePart("face")}><path d={`M-15,${s} Q0,${s + 18} 15,${s} Z`} fill={skin} /></g>

        <g transform={`translate(0 ${headY})`}>
          {hairParts.back && <g {...selectablePart("hair")}>{hairParts.back}</g>}

          {/* ears */}
          {!EARS_HIDDEN.includes(avatar.hairStyle) && (
            <g {...selectablePart("face")}><Mirror>
              <circle cx="-46" cy="10" r="7" fill={skin} />
              <path d="M-48,8 Q-45,10 -48,13" fill="none" stroke={skinShade} strokeWidth="2" />
            </Mirror></g>
          )}

          {/* head */}
          <g {...selectablePart("face")}>
            <path d={head} fill={skin} stroke="none" />
            <path d="M-46,-4 C-46,24 -28,46 0,46 C28,46 46,24 46,-4 C40,22 24,36 0,36 C-24,36 -40,22 -46,-4 Z" fill={skinShade} stroke="none" opacity=".55" />
            <path d={head} fill="none" />
          </g>

          {/* eyes */}
          <g {...selectablePart("eyes")}><Mirror>
            <ellipse cx="-21" cy="8" rx="5.4" ry="9.2" fill={avatar.eyeColor} strokeWidth="2.4" />
          </Mirror></g>

          <g {...selectablePart("hair")}>{hairParts.front}</g>
        </g>
      </g>
    </svg>
  );
}
