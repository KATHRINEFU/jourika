import { useMemo, useState } from 'react';
import { motion, type TargetAndTransition } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const B = import.meta.env.BASE_URL;
export const MAP = (id: string) => `${B}maps/jourika-video-explore-pair-${id}.webp`;
export const IDS = {
  crochet: '2113834690566308020',
  watercolor: '2114923318344364537',
  paper: '2114703653139562674',
  sketch: '2114674322816328173',
  poster: '2113849071668740574',
  antique: '2114363628715663450',
  photo: '2115942008887927162',
  book: '2114563480355561938',
};

const RUST = '#c65f42';
const INK = '#3b3632';
const FOREST = '#3d6153';
const DAY = ['#d6402f', '#7b4bb3', '#2a9d8f'];
const spring = { type: 'spring' as const, stiffness: 320, damping: 18 };
const EASE_IN_OUT: [number, number, number, number] = [0.7, 0, 0.3, 1];
// Scene exit targets carry their own transition; this framer-motion build's Target typing omits it.
const exitTo = (t: Record<string, unknown>) => t as TargetAndTransition;
const display = { fontFamily: 'var(--font-display)' };

const DAYS = [
  ['Kyoto Station', 'Sanjusangen-do', 'Kiyomizu-dera', 'Gion'],
  ['Nishiki Market', 'Nijo Castle', 'Kyoto Imperial Palace'],
  ['Arashiyama Bamboo Grove', 'Tenryu-ji', 'Togetsukyo Bridge'],
];

/* ---------- Shot 1: itinerary ---------- */
export function ItineraryScene() {
  let n = 0;
  return (
    <motion.div className="absolute inset-0 paper-bg grain overflow-hidden"
      initial={{ opacity: 1 }} exit={exitTo({ opacity: 0, transition: { duration: 0.35 } })}>
      <div className="absolute" style={{ left: '7vw', top: '24vh', ...display, color: INK }}>
        {['One trip.', 'Any style.'].map((w, i) => (
          <motion.div key={w} style={{ fontSize: '10vmin', lineHeight: 1.05, fontWeight: 700, fontStyle: i ? 'italic' : 'normal', color: i ? RUST : INK }}
            initial={{ y: '60%', opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ ...spring, delay: 0.1 + i * 0.45 }}>{w}</motion.div>
        ))}
        <motion.div style={{ fontSize: '3vmin', marginTop: '3vmin', color: '#7a6d63', fontFamily: 'var(--font-body)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
          Paste an itinerary. Jourika draws the map.
        </motion.div>
      </div>
      <motion.div className="absolute rounded-[2.4vmin] bg-[#fffdf8] shadow-[0_2vmin_5vmin_rgba(90,60,40,.18)]"
        style={{ right: '7vw', top: '12vh', width: '46vw', padding: '3.5vmin 4vmin', border: '0.3vmin dashed #e2cdb4' }}
        initial={{ rotate: 8, scale: 0.7, y: '20vh', opacity: 0 }}
        animate={{ rotate: [8, -2, -2, 6], scale: [0.7, 1, 1, 0.3], y: ['20vh', '0vh', '0vh', '-6vh'], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 4.2, times: [0, 0.12, 0.86, 1], ease: 'easeOut' }}>
        <div style={{ ...display, fontSize: '4.6vmin', fontWeight: 700, color: INK }}>Kyoto, Japan <span style={{ color: RUST }}>— 3 days</span></div>
        {DAYS.map((stops, d) => (
          <div key={d} className="flex flex-wrap items-center" style={{ gap: '1vmin', marginTop: '2.2vmin' }}>
            <span style={{ fontWeight: 700, fontSize: '2.4vmin', color: DAY[d], width: '8vmin' }}>Day {d + 1}</span>
            {stops.map((s) => {
              const i = n++;
              return (
                <motion.span key={s} className="rounded-full"
                  style={{ background: `${DAY[d]}18`, border: `0.25vmin solid ${DAY[d]}`, color: INK, fontSize: '2.1vmin', padding: '0.6vmin 1.6vmin', fontWeight: 500 }}
                  initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }}
                  transition={{ ...spring, delay: 0.55 + i * 0.22 }}>{s}</motion.span>
              );
            })}
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}

/* ---------- Shot 2: calibration ---------- */
const PLACES: [string, number, number, number][] = [
  ['Kyoto Station', 34.9858, 135.7588, 0], ['Sanjusangen-do', 34.988, 135.7717, 0], ['Kiyomizu-dera', 34.9949, 135.785, 0], ['Gion', 35.0037, 135.7752, 0],
  ['Nishiki Market', 35.005, 135.7649, 1], ['Nijo Castle', 35.0142, 135.7481, 1], ['Kyoto Imperial Palace', 35.0254, 135.7621, 1],
  ['Arashiyama Bamboo Grove', 35.017, 135.6713, 2], ['Tenryu-ji', 35.0157, 135.6738, 2], ['Togetsukyo Bridge', 35.0129, 135.6776, 2],
];
const px = (lon: number) => ((lon - 135.655) / 0.145) * 80 + 12;
const py = (lat: number) => 52 - ((lat - 34.978) / 0.055) * 40;

export function CalibrationScene() {
  return (
    <motion.div className="absolute inset-0 overflow-hidden" style={{ background: '#f3ece0' }}
      initial={{ clipPath: 'circle(0% at 70% 40%)' }} animate={{ clipPath: 'circle(150% at 70% 40%)' }}
      exit={exitTo({ clipPath: 'circle(0% at 50% 50%)', transition: { duration: 0.55, ease: EASE_IN_OUT } })}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
      <motion.svg viewBox="0 0 100 56.25" className="absolute inset-0 w-full h-full"
        initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 6, ease: 'easeOut' }}>
        {Array.from({ length: 21 }).map((_, i) => <line key={'v' + i} x1={i * 5} y1={0} x2={i * 5} y2={56.25} stroke="#e0d2bd" strokeWidth={0.08} />)}
        {Array.from({ length: 12 }).map((_, i) => <line key={'h' + i} x1={0} y1={i * 5} x2={100} y2={i * 5} stroke="#e0d2bd" strokeWidth={0.08} />)}
        <path d="M30 0 C32 15 28 30 33 56" stroke="#9cc3cf" strokeWidth={0.8} fill="none" opacity={0.6} />
        <path d="M80 0 C78 18 82 34 79 56" stroke="#9cc3cf" strokeWidth={0.5} fill="none" opacity={0.6} />
        {[135.68, 135.72, 135.76].map((l) => <text key={l} x={px(l)} y={55} fontSize={1.3} fill="#9a8a78" textAnchor="middle" fontFamily="JetBrains Mono">{l.toFixed(2)}°E</text>)}
        {[34.99, 35.01, 35.03].map((l) => <text key={l} x={1.5} y={py(l)} fontSize={1.3} fill="#9a8a78" fontFamily="JetBrains Mono">{l.toFixed(2)}°N</text>)}
        {[0, 1, 2].map((d) => {
          const pts = PLACES.filter((p) => p[3] === d).map((p) => `${px(p[2])},${py(p[1])}`).join(' L');
          return <motion.path key={d} d={`M${pts}`} fill="none" stroke={DAY[d]} strokeWidth={0.35} strokeDasharray="0.8 0.6"
            initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.8 }} transition={{ delay: 4.0 + d * 0.25, duration: 0.8 }} />;
        })}
        {PLACES.map(([name, lat, lon, d], i) => {
          const x = px(lon), y = py(lat), t = 0.5 + i * 0.33;
          const left = d === 2 ? false : x > 70 || name === 'Kyoto Station';
          return (
            <g key={name}>
              <motion.circle cx={x} cy={y} r={2.4} fill="none" stroke={DAY[d]} strokeWidth={0.2}
                initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: [2.5, 1, 1.2], opacity: [0, 1, 0] }}
                style={{ transformOrigin: `${x}px ${y}px` }} transition={{ delay: t + 0.15, duration: 0.7 }} />
              <motion.g initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: t }}>
                <circle cx={x} cy={y} r={0.9} fill={DAY[d]} stroke="#fffdf8" strokeWidth={0.3} />
              </motion.g>
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: t + 0.3 }}>
                <text x={left ? x - 1.6 : x + 1.6} y={d === 2 ? y + (i - 8) * 2.6 + 0.4 : y + 0.4} fontSize={1.35} fontWeight={600} fill={INK} textAnchor={left ? 'end' : 'start'} fontFamily="Rubik">{name}</text>
                <text x={left ? x - 1.6 : x + 1.6} y={d === 2 ? y + (i - 8) * 2.6 + 1.9 : y + 1.9} fontSize={0.95} fill="#8a7a68" textAnchor={left ? 'end' : 'start'} fontFamily="JetBrains Mono">{lat.toFixed(4)}, {lon.toFixed(4)}</text>
              </motion.g>
            </g>
          );
        })}
      </motion.svg>
      <motion.div className="absolute" style={{ left: '6vw', top: '7vh' }}
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <div style={{ fontSize: '2vmin', letterSpacing: '0.3em', fontWeight: 700, color: FOREST }}>LOCATION CALIBRATION</div>
        <div style={{ ...display, fontSize: '7vmin', fontWeight: 700, color: INK, lineHeight: 1.05, marginTop: '1vmin' }}>
          Every stop,<br /><span style={{ color: RUST, fontStyle: 'italic' }}>on the real map.</span>
        </div>
      </motion.div>
      <motion.div className="absolute rounded-full" style={{ right: '6vw', top: '7vh', background: FOREST, color: '#fffdf8', fontSize: '2.2vmin', padding: '1.2vmin 2.4vmin', fontWeight: 600 }}
        initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 4.0 }}>
        10 / 10 places located · north up
      </motion.div>
    </motion.div>
  );
}

/* ---------- Shot 3: X feed (right) -> generated itineraries (left) ---------- */
const SRC = (id: string) => `${B}sources/${id}.webp`;
const STYLES: [keyof typeof IDS, string, string, string, number, number][] = [
  ["crochet", "Crochet miniature", "#d6402f", "Goodmanprotocol", 25, 2],
  ["watercolor", "Ink & watercolor", "#2a6f8f", "Tanvir48992", 31, 4],
  ["paper", "Paper-cut waves", "#1f5f5b", "BeanieBlossom", 69, 8],
  ["sketch", "Vintage sketchbook", "#b5852a", "Taaruk_", 61, 2],
  ["poster", "Fashion poster", "#7b4bb3", "hey_am_cherry", 139, 8],
  ["antique", "Antique study", "#6b4f3a", "Goodmanprotocol", 21, 1],
];
const STEP = 1.05;
// Single shared phase: style i is "active" from AT(i). Feed scroll settles, ring + tag, arrow,
// map iris (+0.15) and label (+0.5) all derive from this one function and the same STYLES index.
const AT = (i: number) => i * STEP;
const POST = 46; // vh per post in feed

function XGlyph({ size, color }: { size: string; color: string }) {
  return <span style={{ display: "inline-block", width: size, height: size, background: color, WebkitMask: `url(${B}social/jourika-social-x.svg) center/contain no-repeat`, mask: `url(${B}social/jourika-social-x.svg) center/contain no-repeat` }} />;
}

const PHASE_EVENTS_KEYS = STYLES.map((_, i) => i).slice(1);

export function StylesScene() {
  // ONE shared active-style phase drives both halves: the feed scroll + spotted ring (right),
  // the connector arrow, the tint, and the generated map + label (left).
  const [phase, setPhase] = useState(0);
  const events = useMemo(() => PHASE_EVENTS_KEYS.map((i) => ({ time: AT(i) * 1000, callback: () => setPhase(i) })), []);
  useSceneTimer(events);
  const on = (i: number) => phase >= i;
  return (
    <motion.div className="absolute inset-0 overflow-hidden" style={{ background: "#f6d9c9" }}
      initial={{ clipPath: "circle(0% at 50% 50%)" }} animate={{ clipPath: "circle(120% at 50% 50%)" }}
      exit={exitTo({ opacity: 0, transition: { duration: 0.3 } })} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}>
      {STYLES.map(([, , c], i) => (
        <motion.div key={c} className="absolute inset-y-0 left-0" style={{ background: c, width: "50vw" }}
          initial={{ opacity: i === 0 ? 0.2 : 0 }} animate={{ opacity: on(i) ? 0.2 : 0 }} transition={{ duration: 0.3 }} />
      ))}
      <div className="absolute inset-y-0 right-0 paper-bg" style={{ width: "50vw", background: "#efe6d8" }} />
      <div className="absolute paper-bg" style={{ inset: 0, opacity: 0.2 }} />

      {/* LEFT HALF: generated itineraries iris in, synced to the post spotted on the right */}
      <div className="absolute" style={{ left: "25vw", top: "52%", width: "60vh", height: "80vh", transform: "translate(-50%,-50%)" }}>
        {STYLES.map(([k, label, c], i) => (
          <motion.div key={k} className="absolute inset-0"
            initial={{ clipPath: i ? "circle(0% at 100% 50%)" : "circle(80% at 50% 50%)", rotate: i ? -6 : 0, scale: i ? 0.9 : 1 }}
            animate={on(i) ? { clipPath: "circle(150% at 100% 50%)", rotate: i % 2 ? 1.5 : -1.5, scale: 1 } : undefined}
            transition={{ delay: 0.15, duration: 0.6, ease: [0.3, 1.3, 0.4, 1] }}>
            <img src={MAP(IDS[k])} className="w-full h-full object-cover rounded-[2vmin]" style={{ border: "1vmin solid #fffdf8", boxShadow: "0 2vmin 5vmin rgba(60,30,20,.3)" }} />
            <motion.div className="absolute rounded-full" style={{ left: "-3vmin", bottom: "7vh", background: c, color: "#fffdf8", fontSize: "2.8vmin", fontWeight: 700, padding: "1.2vmin 2.6vmin", boxShadow: "0 0.6vmin 0 rgba(0,0,0,.2)", whiteSpace: "nowrap" }}
              initial={{ scale: 0, rotate: -20 }} animate={on(i) ? { scale: 1, rotate: -6 } : undefined} transition={{ ...spring, delay: 0.5 }}>
              {label}
            </motion.div>
          </motion.div>
        ))}
      </div>
      <motion.div className="absolute" style={{ left: "4vw", top: "5vh", color: INK }}
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <div style={{ fontSize: "2vmin", letterSpacing: "0.3em", fontWeight: 700, color: FOREST }}>YOUR KYOTO, RESTYLED</div>
      </motion.div>

      {/* connector arrow between halves, re-fires on each phase */}
      <motion.div key={"arr" + phase} className="absolute rounded-full flex items-center justify-center"
        style={{ left: "47.2vw", top: "48vh", width: "5.6vmin", height: "5.6vmin", background: STYLES[phase][2], color: "#fffdf8", fontSize: "3.2vmin", fontWeight: 700, boxShadow: "0 0.6vmin 1.4vmin rgba(0,0,0,.2)" }}
        initial={{ scale: 0, x: "6vw" }} animate={{ scale: [0, 1.2, 1, 1, 0], x: ["6vw", "0vw", "-1vw", "-1vw", "-2vw"] }}
        transition={{ duration: STEP, times: [0, 0.25, 0.4, 0.85, 1] }}>&larr;</motion.div>

      {/* RIGHT HALF: phone scrolling X */}
      <motion.div className="absolute" style={{ left: "54vw", top: "6vh", width: "44vh", height: "88vh" }}
        initial={{ y: "20vh", rotate: 6, opacity: 0 }} animate={{ y: 0, rotate: 2, opacity: 1 }} transition={{ ...spring, stiffness: 240, delay: 0.1 }}>
        <div className="absolute inset-0 rounded-[5vh]" style={{ background: "#1d1b1a", boxShadow: "0 3vmin 6vmin rgba(40,25,15,.35)" }} />
        <div className="absolute overflow-hidden rounded-[4vh]" style={{ inset: "1.4vh", background: "#fbf8f3" }}>
          <div className="absolute left-0 right-0 top-0 flex items-center justify-between" style={{ height: "7vh", padding: "0 2.4vh", background: "#fbf8f3", zIndex: 2, borderBottom: "0.15vh solid #e8dfd2" }}>
            <span style={{ fontSize: "1.6vh", color: "#8a7a68", fontWeight: 600 }}>For you</span>
            <XGlyph size="2.8vh" color={INK} />
            <span style={{ fontSize: "1.6vh", color: "#8a7a68", fontWeight: 600 }}>Trending</span>
          </div>
          <motion.div className="absolute left-0 right-0" style={{ top: "7vh" }}
            initial={{ y: "0vh" }} animate={{ y: `${-phase * POST}vh` }} transition={{ duration: 0.45, ease: EASE_IN_OUT }}>
            {[...STYLES, STYLES[0]].map(([k, , c, handle, likes, reposts], i) => (
              <div key={i} className="relative" style={{ height: `${POST}vh`, padding: "1.8vh 2.2vh", borderBottom: "0.15vh solid #e8dfd2" }}>
                <div className="flex items-center" style={{ gap: "1vh" }}>
                  <div className="rounded-full flex items-center justify-center" style={{ width: "4vh", height: "4vh", background: c, color: "#fffdf8", fontWeight: 700, fontSize: "1.8vh" }}>{handle[0].toUpperCase()}</div>
                  <div style={{ fontSize: "1.7vh", fontWeight: 700, color: INK }}>@{handle}</div>
                </div>
                <div className="relative" style={{ marginTop: "1.2vh", height: "31vh" }}>
                  <img src={SRC(IDS[k])} className="w-full h-full object-cover rounded-[1.6vh]" />
                  {i < STYLES.length && (
                    <motion.div className="absolute rounded-[1.6vh]" style={{ inset: "-0.6vh", border: `0.6vh solid ${c}` }}
                      initial={{ opacity: 0, scale: 1.08 }} animate={on(i) ? { opacity: 1, scale: 1 } : undefined} transition={{ ...spring, delay: i ? 0.4 : 0 }} />
                  )}
                  {i < STYLES.length && (
                    <motion.div className="absolute rounded-full" style={{ right: "1vh", top: "1vh", background: c, color: "#fffdf8", fontSize: "1.5vh", fontWeight: 700, padding: "0.5vh 1.2vh" }}
                      initial={{ scale: 0 }} animate={on(i) ? { scale: 1 } : undefined} transition={{ ...spring, delay: i ? 0.5 : 0.1 }}>spotted</motion.div>
                  )}
                </div>
                <div className="flex" style={{ gap: "2.4vh", marginTop: "1.2vh", fontSize: "1.6vh", color: "#7a6d63", fontFamily: "JetBrains Mono" }}>
                  <span>&#9825; {likes}</span><span>&#8634; {reposts}</span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </motion.div>
      <motion.div className="absolute" style={{ left: "81vw", top: "22vh", width: "16vw", color: INK }}
        initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4, ...spring }}>
        <div style={{ fontSize: "2vmin", letterSpacing: "0.3em", fontWeight: 700, color: FOREST }}>TRENDING ON X</div>
        <div style={{ ...display, fontSize: "5.4vmin", fontWeight: 700, lineHeight: 1.02, marginTop: "1vmin" }}>Scroll.<br />Spot.<br /><span style={{ color: RUST, fontStyle: "italic" }}>Restyle.</span></div>
        <div style={{ fontSize: "2.1vmin", marginTop: "2vmin", color: "#6d5f55" }}>Styles from public posts, redrawn for your trip.</div>
        <div className="flex flex-wrap" style={{ gap: "0.8vmin", marginTop: "2vmin" }}>
          {["emerging", "popular post", "candidate"].map((t, i) => (
            <motion.span key={t} className="rounded-full" style={{ border: `0.25vmin solid ${FOREST}`, fontSize: "1.7vmin", padding: "0.4vmin 1.2vmin", color: FOREST, fontWeight: 600 }}
              initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 1.6 + i * 0.3 }}>{t}</motion.span>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------- Shot 4: animated route on the crochet map ---------- */
const H = 133.33;
const ROUTE: [number, number][][] = [
  [[44.3, 72.3], [81, 72.3], [85.3, 54.7], [78.5, 40.8]],
  [[53.4, 44.4], [37.4, 26.6], [60.2, 27]],
  [[6, 39.4], [6, 51], [6, 61.1]],
];
const RT = [0.5, 2.2, 3.8];
const RD = [1.5, 1.3, 1.1];
const pathOf = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${x},${(y / 100) * H}`).join(' L');

export function RouteScene() {
  return (
    <motion.div className="absolute inset-0 paper-bg overflow-hidden"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={exitTo({ opacity: 0, scale: 0.9, transition: { duration: 0.4 } })} transition={{ duration: 0.25 }}>
      <motion.div className="absolute" style={{ left: '50%', top: '50%', width: '67vh', height: '89vh', x: '-50%', y: '-50%' }}
        initial={{ scale: 1.25, rotate: -4 }} animate={{ scale: [1.25, 1, 1.06], rotate: [-4, 0, 0] }} transition={{ duration: 6.9, times: [0, 0.12, 1] }}>
        <img src={MAP(IDS.crochet)} className="w-full h-full object-cover rounded-[2vmin]" style={{ border: '1vmin solid #fffdf8', boxShadow: '0 2vmin 5vmin rgba(60,30,20,.3)' }} />
        <div className="absolute inset-0 rounded-[2vmin]" style={{ background: 'rgba(250,246,239,.18)' }} />
        <svg viewBox={`0 0 100 ${H}`} className="absolute inset-0 w-full h-full">
          {ROUTE.map((pts, d) => (
            <g key={d}>
              <motion.path d={pathOf(pts)} fill="none" stroke="#fffdf8" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: RT[d], duration: RD[d], ease: 'easeInOut' }} />
              <motion.path d={pathOf(pts)} fill="none" stroke={DAY[d]} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 0"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: RT[d], duration: RD[d], ease: 'easeInOut' }} />
              <motion.circle r={2.4} fill={DAY[d]} stroke="#fffdf8" strokeWidth={0.7}
                initial={{ opacity: 0 }}
                animate={{ cx: pts.map((p) => p[0]), cy: pts.map((p) => (p[1] / 100) * H), opacity: [0, 1, 1, 0].slice(0, Math.max(pts.length, 2)) }}
                transition={{ delay: RT[d], duration: RD[d], ease: 'easeInOut' }} />
              {pts.map(([x, y], i) => (
                <motion.g key={i} initial={{ scale: 0 }} animate={{ scale: [0, 1.5, 1] }} style={{ transformOrigin: `${x}px ${(y / 100) * H}px` }}
                  transition={{ delay: RT[d] + (RD[d] * i) / (pts.length - 1), duration: 0.4 }}>
                  <circle cx={x} cy={(y / 100) * H} r={3.4} fill={DAY[d]} stroke="#fffdf8" strokeWidth={0.8} />
                  <text x={x} y={(y / 100) * H + 1.3} fontSize={3.6} fontWeight={700} fill="#fffdf8" textAnchor="middle" fontFamily="Rubik">{i + 1}</text>
                </motion.g>
              ))}
            </g>
          ))}
        </svg>
      </motion.div>
      <motion.div className="absolute" style={{ left: '6vw', top: '14vh', color: INK, width: '26vw' }}
        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
        <div style={{ fontSize: '2vmin', letterSpacing: '0.3em', fontWeight: 700, color: FOREST }}>AFTER THE MAP</div>
        <div style={{ ...display, fontSize: '7vmin', fontWeight: 700, lineHeight: 1.02, marginTop: '1vmin' }}>Your route,<br /><span style={{ color: RUST, fontStyle: 'italic' }}>in motion.</span></div>
      </motion.div>
      <div className="absolute" style={{ right: '6vw', top: '30vh', width: '22vw' }}>
        {DAYS.map((stops, d) => (
          <motion.div key={d} className="rounded-[1.6vmin] bg-[#fffdf8]" style={{ padding: '1.6vmin 2.2vmin', marginBottom: '1.6vmin', borderLeft: `1vmin solid ${DAY[d]}` }}
            initial={{ opacity: 0.25, x: 30, scale: 0.92 }} animate={{ opacity: 1, x: 0, scale: [0.92, 1.06, 1] }} transition={{ delay: RT[d], duration: 0.5 }}>
            <div style={{ fontWeight: 700, fontSize: '2.6vmin', color: DAY[d] }}>Day {d + 1}</div>
            <div style={{ fontSize: '1.8vmin', color: '#6d5f55' }}>{stops.join(' → ')}</div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

/* ---------- Shot 5: share formats + logo ---------- */
const FRAMES: [string, number, number, number][] = [
  ['1:1', 34, 34, -6], ['3:4', 33, 44, 2], ['4:3', 44, 33, 7],
];
const SOCIAL: [string, string, string][] = [
  ['jourika-social-wechat.svg', 'WeChat', '#07c160'],
  ['jourika-social-x.svg', 'X', '#14171a'],
  ['jourika-social-instagram.svg', 'Instagram', 'linear-gradient(45deg,#f9a03f,#e1306c 55%,#833ab4)'],
];
export function ShareScene() {
  return (
    <motion.div className="absolute inset-0 overflow-hidden" style={{ background: '#24343a' }}
      initial={{ clipPath: 'inset(50% 0 50% 0)' }} animate={{ clipPath: 'inset(0% 0 0% 0)' }} transition={{ duration: 0.5, ease: [0.7, 0, 0.2, 1] }}
      exit={exitTo({ opacity: 0, transition: { duration: 0.3 } })}>
      <motion.div className="absolute inset-0"
        animate={{ y: [0, 0, '-100vh'] }} transition={{ duration: 3.6, times: [0, 0.8, 1], ease: [0.7, 0, 0.3, 1] }}>
        <motion.div className="absolute w-full text-center" style={{ top: '7vh', ...display, fontSize: '7.5vmin', fontWeight: 700, color: '#faf6ef' }}
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, ...spring }}>
          Ready to <span style={{ color: '#f2a07f', fontStyle: 'italic' }}>share.</span>
        </motion.div>
        <div className="absolute w-full flex items-center justify-center" style={{ top: "20vh", gap: "2.4vw" }}>
          {SOCIAL.map(([f, name, bg], i) => (
            <motion.div key={f} className="flex items-center rounded-full" style={{ gap: "1.2vmin", background: "#fffdf8", padding: "1vmin 2.4vmin 1vmin 1vmin", boxShadow: "0 1vmin 2vmin rgba(0,0,0,.3)" }}
              initial={{ scale: 0, rotate: -14, y: "4vh" }} animate={{ scale: 1, rotate: [-6, 4, -3][i], y: 0 }} transition={{ ...spring, delay: 1.5 + i * 0.22 }}>
              <span className="rounded-full flex items-center justify-center" style={{ width: "6vmin", height: "6vmin", background: bg }}>
                <span style={{ width: "3.4vmin", height: "3.4vmin", background: "#fffdf8", WebkitMask: `url(${B}social/${f}) center/contain no-repeat`, mask: `url(${B}social/${f}) center/contain no-repeat` }} />
              </span>
              <span style={{ fontWeight: 700, fontSize: "2.6vmin", color: INK }}>{name}</span>
            </motion.div>
          ))}
        </div>
        <div className="absolute flex items-end justify-center w-full" style={{ bottom: '9vh', gap: '4vw' }}>
          {FRAMES.map(([label, w, h, r], i) => (
            <motion.div key={label} className="relative" initial={{ y: '60vh', rotate: r * 3 }} animate={{ y: 0, rotate: r }} transition={{ ...spring, stiffness: 200, delay: 0.2 + i * 0.25 }}>
              <div className="overflow-hidden rounded-[1.6vmin]" style={{ width: `${w}vh`, height: `${h}vh`, border: '0.9vmin solid #fffdf8', boxShadow: '0 2vmin 4vmin rgba(0,0,0,.35)' }}>
                <motion.img src={MAP(IDS.paper)} className="w-full h-full object-cover" initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ delay: 0.4 + i * 0.25, duration: 1.4 }} />
              </div>
              <motion.div className="absolute rounded-full" style={{ top: '-2.4vmin', right: '-2vmin', background: RUST, color: '#fffdf8', fontWeight: 700, fontSize: '2.6vmin', padding: '0.8vmin 2vmin' }}
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 1.0 + i * 0.25 }}>{label}</motion.div>
            </motion.div>
          ))}
        </div>
      </motion.div>
      <motion.div className="absolute inset-0 flex flex-col items-center justify-center paper-bg"
        initial={{ y: '100vh' }} animate={{ y: [ '100vh', '100vh', '0vh'] }} transition={{ duration: 3.6, times: [0, 0.8, 1], ease: [0.7, 0, 0.3, 1] }}>
        <motion.img src={`${B}logo.png`} style={{ width: '62vmin', marginTop: '-12vmin', marginBottom: '-14vmin' }}
          initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 3.6 }} />
        <motion.div style={{ ...display, fontSize: '4.2vmin', color: INK, fontStyle: 'italic' }}
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 4.2 }}>
          Turn any itinerary into a map worth posting.
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
