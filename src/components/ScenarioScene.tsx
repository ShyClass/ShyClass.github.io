import type { NoiseState, ScenarioId } from "../types";

interface SceneProps {
  scenario: ScenarioId;
  noiseState: NoiseState;
  progress: number;
  animationsEnabled: boolean;
}

interface PositionProps {
  x: number;
  y: number;
  scale?: number;
}

const activeStates = new Set<NoiseState>(["ideal", "appropriate"]);

function frameProps(noiseState: NoiseState, progress: number, animationsEnabled: boolean) {
  return {
    className: `environment-svg savanna-scene${animationsEnabled ? "" : " reduce-scene-motion"}`,
    "data-noise-state": noiseState,
    "data-progress": Math.max(0, Math.min(1, progress)),
    role: "img" as const,
  };
}

/* ---------- deterministic randomness so the scene never jitters between renders ---------- */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- scenery pieces ---------- */
function Cloud({ x, y, scale = 1, opacity = 1, tint = "#ffe2b8", drift = 0 }: PositionProps & { opacity?: number; tint?: string; drift?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      <g className="savanna-cloud-drift">
        {drift > 0 && <animateTransform attributeName="transform" type="translate" values={`0 0;${drift} 0;0 0`} dur="90s" repeatCount="indefinite" />}
        <path d="M-160 12c40-6 70-12 110-14 20-24 52-28 78-12 20-16 54-12 66 10 30-4 62 0 96 14-110 14-250 14-350 2z" fill={tint} />
        <path d="M-120 2c36-4 60-8 90-8 16-18 42-20 62-8 18-12 44-8 54 8 24-2 48 2 74 10-92 8-190 6-280-2z" fill="#fff6e2" opacity=".55" />
      </g>
    </g>
  );
}

function Streak({ x, y, w, opacity = 0.5, fill = "#ffd9a6" }: { x: number; y: number; w: number; opacity?: number; fill?: string }) {
  return <path d={`M${x} ${y}q${w * 0.25}-9 ${w * 0.5}-4t${w * 0.5} 4q${-w * 0.25} 7 ${-w * 0.5} 5t${-w * 0.5}-5z`} fill={fill} opacity={opacity} />;
}

function Flock({ x, y, scale = 1, seed = 3, count = 9, flapping = true }: PositionProps & { seed?: number; count?: number; flapping?: boolean }) {
  const r = rng(seed);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {Array.from({ length: count }, (_, i) => {
        const bx = i * 24 + (r() - 0.5) * 14;
        const by = (r() - 0.5) * 34 + Math.abs(i - count / 2) * 3;
        const s = 0.48 + r() * 0.28;
        const speed = 1.25 + r() * 0.55;
        return (
          <g key={i} transform={`translate(${bx} ${by}) scale(${s})`} fill="none" stroke="#3f3035" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity=".68">
            <g>
              {flapping && <animateTransform attributeName="transform" type="rotate" values="-16 0 0;18 0 0;-16 0 0" dur={`${speed}s`} begin={`${-r() * speed}s`} repeatCount="indefinite" />}
              <path d="M0 0Q7-7 14-1" />
            </g>
            <g>
              {flapping && <animateTransform attributeName="transform" type="rotate" values="16 14 -1;-18 14 -1;16 14 -1" dur={`${speed}s`} begin={`${-r() * speed}s`} repeatCount="indefinite" />}
              <path d="M14-1Q21-7 28 0" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Acacia({ x, y, scale = 1, fill = "#76543d", leaf = "#71804c" }: PositionProps & { fill?: string; leaf?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="5" rx="76" ry="11" fill="#2a1b1c" opacity=".25" />
      <path d="M-19 0C-22-17-18-39-16-59c2-48-5-94-14-137-8-38-12-73-9-106l22-12c-1 35 4 69 14 105 13 48 21 102 23 153 1 19 8 38 18 55C22-6 11-8 2-2-7-8-14-7-19 0z" fill={fill} />
      <path d="M-30-244C-53-270-78-288-111-300M-23-273C-7-292 18-306 48-320M-8-225C18-255 51-276 94-288" fill="none" stroke={fill} strokeWidth="17" strokeLinecap="round" />
      <path d="M-196-287C-194-311-174-328-146-328C-132-349-100-355-73-341C-52-359-20-361 4-345C30-359 64-354 85-332C114-337 146-323 153-300C180-294 196-275 186-257C173-236 144-239 122-251C101-238 73-240 53-253C31-239 2-242-18-258C-42-244-74-249-92-267C-116-253-147-261-158-281C-179-275-196-278-196-287Z" fill="#4d5b3b" />
      <path d="M-182-290C-177-309-157-319-135-313C-120-334-92-339-70-327C-48-345-20-346 2-331C24-345 54-340 71-321C97-326 123-315 129-295C153-290 168-273 159-258C145-246 123-249 106-258C87-246 64-248 47-260C27-247 2-250-15-264C-36-251-63-255-80-271C-101-259-127-265-137-282C-157-276-177-281-182-290Z" fill={leaf} />
      <path d="M-151-306C-127-325-99-321-81-308c19-20 49-22 69-8 20-16 45-14 62 1 19-10 39-5 48 8-24-5-45 3-62 15-21-9-41-4-58 7-19-8-40-4-54 7-17-6-34-17-5-30z" fill="#a0a56b" opacity=".18" />
    </g>
  );
}

function Giraffe({ x, y, scale = 1, flip = false, fill = "#3a2a2d", spots = false, neck = 0 }: PositionProps & { flip?: boolean; fill?: string; spots?: boolean; neck?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <ellipse cx="6" cy="2" rx="82" ry="7" fill="#2a1b1c" opacity=".22" />
      <path d="M38-136L40 0m14-136 4 0M-44-136l-4 136m16-136-2 136" stroke={fill} strokeWidth="10" strokeLinecap="round" />
      <ellipse cx="0" cy="-152" rx="64" ry="30" transform="rotate(-5 0 -152)" fill={fill} />
      <g transform={`rotate(${neck} 40 -170)`}>
        <path d="M30-168C50-232 66-292 82-340l20 8C90-288 82-230 70-158z" fill={fill} />
        <ellipse cx="108" cy="-340" rx="26" ry="11" transform="rotate(22 108 -340)" fill={fill} />
        <path d="M88-348l-4-16m14 14 2-16" stroke={fill} strokeWidth="4" strokeLinecap="round" />
        <circle cx="84" cy="-366" r="4" fill={fill} /><circle cx="102" cy="-366" r="4" fill={fill} />
        <path d="M82-346c-16-4-26 0-32 10" stroke={fill} strokeWidth="6" strokeLinecap="round" />
      </g>
      <path d="M-64-162Q-84-132-78-88" fill="none" stroke={fill} strokeWidth="5" strokeLinecap="round" />
      <circle cx="-78" cy="-84" r="6" fill={fill} />
      {spots && (
        <g fill="#8a5a36" opacity=".8">
          {[[-30, -160, 11], [4, -142, 9], [30, -166, 10], [-4, -178, 7], [54, -206, 6], [62, -250, 6], [72, -294, 5]].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} />)}
        </g>
      )}
      <path d="M-30-182C0-190 40-186 62-174" fill="none" stroke="#f5b46c" strokeWidth="3" strokeLinecap="round" opacity=".5" />
    </g>
  );
}

function Elephant({ x, y, scale = 1, flip = false, fill = "#5b4a4f", rim = "#f2b072", drinking = false }: PositionProps & { flip?: boolean; fill?: string; rim?: string; drinking?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <ellipse cx="6" cy="4" rx="128" ry="12" fill="#2a1b1c" opacity=".28" />
      <g fill={fill}>
        <rect x="-76" y="-72" width="34" height="74" rx="14" />
        <rect x="-34" y="-72" width="32" height="74" rx="14" opacity=".9" />
        <rect x="30" y="-72" width="34" height="74" rx="14" />
        <rect x="70" y="-72" width="32" height="74" rx="14" opacity=".9" />
        <ellipse cx="2" cy="-112" rx="108" ry="66" />
        <circle cx="116" cy="-136" r="46" />
        <path d="M-102-132Q-122-110-114-76" stroke={fill} strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      <path d={drinking ? "M136-112c26 24 24 70 4 100" : "M138-114c24 20 28 58 18 100"} fill="none" stroke={fill} strokeWidth="24" strokeLinecap="round" />
      <ellipse cx="86" cy="-128" rx="32" ry="46" fill={fill} transform="rotate(10 86 -128)" />
      <ellipse cx="82" cy="-126" rx="22" ry="34" fill="#3d2f35" opacity=".45" transform="rotate(10 82 -126)" />
      <path d="M128-100c18 6 30 22 30 38" fill="none" stroke="#f4e8d0" strokeWidth="7" strokeLinecap="round" />
      <circle cx="132" cy="-146" r="3.4" fill="#1a1215" />
      <path d="M-70-168C-30-190 40-188 90-170" fill="none" stroke={rim} strokeWidth="4" strokeLinecap="round" opacity=".55" />
    </g>
  );
}

function Zebra({ x, y, scale = 1, flip = false, head = 0 }: PositionProps & { flip?: boolean; head?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <ellipse cx="4" cy="2" rx="62" ry="6" fill="#2a1b1c" opacity=".25" />
      <path d="M-34-54l-3 54m14-54-2 54m52-54 2 54m14-54 4 54" stroke="#2b2427" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="2" cy="-72" rx="52" ry="26" fill="#f4ead6" />
      <g stroke="#2b2427" strokeWidth="5" strokeLinecap="round" opacity=".92">
        <path d="M-34-92q6 22 0 40M-20-96q8 24 2 48M-6-98q8 26 4 52M8-98q8 26 4 52M22-96q8 24 4 48M36-90q6 20 2 38" fill="none" />
      </g>
      <g transform={`rotate(${head} 44 -86)`}>
        <path d="M38-88l22-36 14 8-12 34z" fill="#f4ead6" />
        <path d="M40-90l14-26" stroke="#2b2427" strokeWidth="5" />
        <ellipse cx="72" cy="-122" rx="19" ry="10" transform="rotate(32 72 -122)" fill="#f4ead6" />
        <ellipse cx="82" cy="-118" rx="8" ry="6" fill="#2b2427" />
        <path d="M50-128l2-12 8 8z" fill="#2b2427" />
      </g>
      <path d="M-50-80Q-70-62-64-30" stroke="#2b2427" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Herd({ x, y, count, seed, scale = 1, fill = "#4a3436" }: { x: number; y: number; count: number; seed: number; scale?: number; fill?: string }) {
  const r = rng(seed);
  const items = Array.from({ length: count }, () => ({ dx: (r() - 0.5) * 280, dy: r() * 26, s: 0.7 + r() * 0.5 }));
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill} stroke={fill}>
      {items.map((a, i) => (
        <g key={i} transform={`translate(${a.dx} ${a.dy}) scale(${a.s})`}>
          <ellipse cx="0" cy="-9" rx="10" ry="4.5" stroke="none" />
          <circle cx="11" cy="-10" r="3.2" stroke="none" />
          <path d="M-7-6l-1 7m4-7 0 7m7-7 1 7m3-7 1 7" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </g>
      ))}
    </g>
  );
}

function Rock({ x, y, scale = 1, fill = "#b28a68" }: PositionProps & { fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="4" cy="4" rx="68" ry="9" fill="#765238" opacity=".24" />
      <path d="M-68 1-59-13-42-20-28-48-12-43 2-26 16-34 32-21 51-17 66 1z" fill={fill} />
      <path d="M-42-20-28-48-12-43 2-26-14-15-35-14z" fill="#edc99b" opacity=".58" />
      <path d="M2-26 16-34 32-21 51-17 66 1 7 1-14-15z" fill="#765c49" opacity=".3" />
    </g>
  );
}

function Bush({ x, y, scale = 1, leaf = "#d1a950", sway = false }: PositionProps & { leaf?: string; sway?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="3" rx="51" ry="8" fill="#805b35" opacity=".22" />
      <path d="M-46 0C-32-11-21-13-7-8 8-14 24-11 45 0 28 3 13 4 0 3-17 5-31 4-46 0z" fill="#a8793f" />
      <g>
        {sway && <animateTransform attributeName="transform" type="rotate" values="-2.2 0 0;2.2 0 0;-2.2 0 0" dur="4.8s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" />}
        <path d="M-7 1C-20-18-36-42-45-70c19 14 35 35 46 69-5-29-9-61-4-88 12 23 16 54 13 87 8-30 23-58 42-75C47-48 31-20 11 2 23-18 40-34 60-43 50-18 32-1 13 5 5 5 0 4-7 1z" fill={leaf} />
        <path d="M-39-62C-22-47-10-25-3-7M-2-82C2-51 4-26 3-6M48-38C28-27 16-13 9 2" fill="none" stroke="#f0cd78" strokeWidth="4" strokeLinecap="round" opacity=".48" />
        <path d="M-7 1C-19-17-31-35-38-54M9 2C18-18 30-32 47-40" fill="none" stroke="#976b38" strokeWidth="3" strokeLinecap="round" opacity=".65" />
      </g>
    </g>
  );
}

/* ---------- the scene ---------- */
function Savanna({ noiseState, progress, animationsEnabled }: Omit<SceneProps, "scenario">) {
  const quiet = activeStates.has(noiseState);
  const loud = noiseState === "excessive" || noiseState === "tooLoud";
  const wildlifeOpacity = quiet ? 1 : noiseState === "elevated" ? 0.55 : 0.2;
  const motion = animationsEnabled && !loud;

  const riverPath = "M1002 474C960 500 880 520 878 580C876 640 962 662 904 724C864 772 820 826 770 900H1364C1344 832 1294 792 1252 744C1192 676 1254 622 1152 562C1104 534 1056 506 1036 474Z";

  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" {...frameProps(noiseState, progress, animationsEnabled)} aria-label="Golden-hour African savanna with baobabs, a river and wildlife">
      <defs>
        <linearGradient id="sv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2c5a78" />
          <stop offset=".3" stopColor="#6d98a2" />
          <stop offset=".47" stopColor="#d9c39a" />
          <stop offset=".55" stopColor="#f6b878" />
          <stop offset="1" stopColor="#e88a5c" />
        </linearGradient>
        <radialGradient id="sv-glow" cx="1010" cy="418" r="560" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff0bd" stopOpacity=".95" />
          <stop offset=".25" stopColor="#ffd68c" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffb870" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sv-ray" x1="0" y1="1" x2="0" y2="0" gradientUnits="objectBoundingBox">
          <stop stopColor="#fff0c0" stopOpacity=".5" />
          <stop offset="1" stopColor="#fff0c0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sv-mtn" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d8b8aa" /><stop offset="1" stopColor="#c9a092" /></linearGradient>
        <linearGradient id="sv-ridge" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a8798a" /><stop offset="1" stopColor="#e9a67a" /></linearGradient>
        <linearGradient id="sv-plain" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#efb775" /><stop offset=".5" stopColor="#d79a5a" /><stop offset="1" stopColor="#b97a46" /></linearGradient>
        <linearGradient id="sv-near" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#b5733f" /><stop offset=".6" stopColor="#7e4d33" /><stop offset="1" stopColor="#4a3029" /></linearGradient>
        <linearGradient id="sv-water" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffd6a0" /><stop offset=".25" stopColor="#d3b79a" /><stop offset=".55" stopColor="#6aa5a0" /><stop offset="1" stopColor="#2b5e68" /></linearGradient>
        <linearGradient id="sv-bark" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#2c1c20" /><stop offset=".55" stopColor="#5e3c32" /><stop offset="1" stopColor="#a8703f" /></linearGradient>
        <radialGradient id="sv-vignette" cx="800" cy="460" r="900" gradientUnits="userSpaceOnUse"><stop offset=".55" stopColor="#1d1020" stopOpacity="0" /><stop offset="1" stopColor="#1d1020" stopOpacity=".42" /></radialGradient>
        <clipPath id="sv-ground-bush-clip">
          <path d={`M0 0H1600V900H0Z ${riverPath}`} clipRule="evenodd" />
        </clipPath>
      </defs>

      {/* sky */}
      <rect width="1600" height="900" fill="url(#sv-sky)" />
      <circle cx="1010" cy="418" r="560" fill="url(#sv-glow)" />
      <g className="sun-halo" opacity={quiet ? 1 : noiseState === "elevated" ? 0.6 : 0.3}>
        {[[-420, -150], [-300, -70], [-190, -30], [-70, 0], [70, 0], [190, -30], [310, -70], [430, -150]].map(([dx], i) => (
          <polygon key={i} points={`1010,418 ${1010 + dx * 1.7},-40 ${1010 + dx * 1.7 + 70},-40`} fill="url(#sv-ray)" opacity=".14" />
        ))}
        <circle cx="1010" cy="418" r="116" fill="#fff0c4" opacity=".22" />
        <circle cx="1010" cy="418" r="76" fill="#ffe3a2" opacity=".6" />
        <circle cx="1010" cy="418" r="58" fill="#fff6dc" />
      </g>

      {/* clouds */}
      <Streak x={120} y={210} w={420} opacity={0.35} fill="#f6c9a0" />
      <Streak x={640} y={150} w={360} opacity={0.3} fill="#f6d2b0" />
      <Streak x={1180} y={130} w={380} opacity={0.34} fill="#f4c598" />
      <Streak x={300} y={330} w={500} opacity={0.5} fill="#ffcf9a" />
      <Streak x={1160} y={340} w={440} opacity={0.5} fill="#ffc88e" />
      <Cloud x={330} y={120} scale={1.2} opacity={0.82} tint="#f6c6a2" drift={36} />
      <Cloud x={1380} y={230} scale={0.95} opacity={0.8} tint="#ffd0a0" drift={-30} />
      <Cloud x={780} y={260} scale={0.6} opacity={0.6} tint="#ffd7ae" drift={24} />

      <g opacity={wildlifeOpacity} className="scene-wildlife">
        <g className="scene-drift bird-drift" opacity=".68">
          {motion && <animateTransform attributeName="transform" type="translate" values="2240 0;-2240 0" dur="160s" begin="-12s" repeatCount="indefinite" />}
          <Flock x={1720} y={230} scale={0.72} seed={3} count={9} flapping={motion} />
          {progress > 0.35 && <Flock x={2760} y={150} scale={0.52} seed={9} count={7} flapping={motion} />}
        </g>
      </g>

      {/* far mountains & ridges */}
      <path d="M0 470V438C92 427 156 410 235 418c92 9 150 34 245 35 113 2 163-31 272-32 89-1 155 28 237 30 105 3 197-26 311-24 110 2 202 20 300 9V470z" fill="url(#sv-mtn)" opacity=".62" />
      <path d="M900 470C990 450 1060 417 1118 367c53-47 105-87 162-114 42-20 80-31 119-19 57 17 102 49 143 70 23 12 41 23 58 34V470z" fill="url(#sv-mtn)" />
      <path d="M1262 258c34-20 72-36 106-35 35 1 67 14 100 31-31-7-55-1-76 9-27-10-52-5-76 8-20-2-39-5-54-13z" fill="#f3e7d0" opacity=".72" />
      <path d="M0 482C140 450 250 436 380 452c120 15 190 38 310 24 120-14 190-52 330-48 120 4 190 30 310 36 100 5 180-12 270-30V500H0z" fill="url(#sv-ridge)" />
      <rect y="440" width="1600" height="64" fill="#ffd9a0" opacity=".25" />

      {/* distant life */}
      <g fill="#6f4a52" opacity=".75">
        {[[96, 484, .22], [220, 480, .17], [440, 486, .19], [1180, 484, .21], [1500, 482, .24]].map(([x, y, s], i) => <Acacia key={i} x={x} y={y} scale={s} fill="#80664c" leaf="#778052" />)}
      </g>
      {progress > 0.18 && <g opacity={wildlifeOpacity} className="scene-wildlife"><Herd x={1280} y={496} count={22} seed={5} scale={0.9} fill="#6a4650" /></g>}

      {/* plains */}
      <path d="M0 482C200 472 400 488 640 478S1100 472 1600 484V900H0z" fill="url(#sv-plain)" />
      <ellipse cx="1010" cy="500" rx="720" ry="56" fill="#ffe2a8" opacity=".32" />
      <path d="M0 700C220 656 430 684 700 706S1180 694 1380 668 1540 676 1600 690V900H0z" fill="url(#sv-near)" />

      {/* river */}
      <path d={riverPath} fill="#a97648" opacity=".5" transform="translate(-6 4)" />
      <path d={riverPath} fill="url(#sv-water)" />
      <path d={riverPath} fill="none" stroke="#ffdca2" strokeWidth="3" opacity=".35" />

      {/* scattered scrub and stones in the open plains */}
      <g clipPath="url(#sv-ground-bush-clip)">
        <Bush x={145} y={625} scale={0.38} leaf="#d8b25e" sway={animationsEnabled} />
        <Rock x={200} y={755} scale={0.42} fill="#c1a080" />
        <Bush x={455} y={610} scale={0.34} leaf="#c99d4d" sway={animationsEnabled} />
        <Bush x={500} y={690} scale={0.34} leaf="#c99d4d" sway={animationsEnabled} />
        <Rock x={690} y={755} scale={0.4} fill="#b99473" />
        <Bush x={1500} y={620} scale={0.36} leaf="#d8b25e" sway={animationsEnabled} />
        <Rock x={1450} y={695} scale={0.4} fill="#c1a080" />
        <Bush x={1510} y={780} scale={0.34} leaf="#c99d4d" sway={animationsEnabled} />
      </g>

      {/* mid-ground trees & giraffes */}
      <Acacia x={720} y={522} scale={0.2} fill="#795a40" leaf="#75824d" />
      <Acacia x={1400} y={600} scale={0.38} fill="#76563e" leaf="#6e7c49" />
      <Acacia x={1190} y={540} scale={0.32} fill="#7d5b41" leaf="#74814b" />

      <g opacity={wildlifeOpacity} className="scene-wildlife">
        {progress > 0.2 && <Giraffe x={500} y={598} scale={0.4} fill="#4a3235" neck={-2} />}
        {progress > 0.2 && <Giraffe x={650} y={588} scale={0.33} fill="#4a3235" flip neck={6} />}
        {progress > 0.34 && <Giraffe x={790} y={564} scale={0.25} fill="#5a3b40" />}
      </g>

      {/* banks */}
      <Bush x={820} y={690} scale={0.56} leaf="#d8b25e" sway={animationsEnabled} />
      <Bush x={1290} y={712} scale={0.6} leaf="#c99d4d" sway={animationsEnabled} />
      <Rock x={1470} y={732} scale={0.72} fill="#b99473" />
      <Bush x={720} y={650} scale={0.42} leaf="#d8b25e" sway={animationsEnabled} />

      <g opacity={wildlifeOpacity} className="scene-wildlife">
        {progress > 0.45 && <Elephant x={1344} y={772} scale={0.62} flip drinking fill="#5d4650" />}
        {progress > 0.45 && <Elephant x={1460} y={742} scale={0.38} flip fill="#6a4e56" />}
        {progress > 0.6 && <Zebra x={560} y={730} scale={0.72} head={14} />}
        {progress > 0.6 && <Zebra x={680} y={748} scale={0.64} flip />}
      </g>

      {/* large flat-canopy savanna tree */}
      <Acacia x={310} y={800} scale={0.8} fill="#76563e" leaf="#70804b" />

      {/* foreground shrubs */}
      <Rock x={560} y={862} scale={0.52} />
      <g clipPath="url(#sv-ground-bush-clip)">
        <Bush x={90} y={884} scale={0.52} leaf="#d8b25e" sway={animationsEnabled} />
        <Bush x={1450} y={890} scale={0.56} leaf="#c99d4d" sway={animationsEnabled} />
      </g>

      <rect width="1600" height="900" fill="url(#sv-vignette)" pointerEvents="none" />
      <rect width="1600" height="900" fill="#a84330" opacity={noiseState === "excessive" ? 0.15 : noiseState === "tooLoud" ? 0.07 : 0} className="noise-warmth" pointerEvents="none" />
    </svg>
  );
}

export function ScenarioScene(props: SceneProps) {
  if (props.scenario !== "savanna") return null;
  return <Savanna {...props} />;
}
