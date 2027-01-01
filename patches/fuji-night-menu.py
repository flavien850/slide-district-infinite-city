from pathlib import Path
import sys
ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:80]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

replace_once(
    "src/bodyKit.ts",
    """if (setup.aero === 'drift' || setup.aero === 'timeattack') {
    for (const side of [-1, 1]) {
      addArch""",
    """if (setup.aero === 'drift' || setup.aero === 'timeattack' || setup.aero === 'widebody' || setup.aero === 'rally') {
    for (const side of [-1, 1]) {
      addArch"""
)
replace_once(
    "src/bodyKit.ts",
    """if (setup.aero === 'drift' || setup.aero === 'timeattack') {
    // High twin-post GT wing""",
    """if (setup.aero === 'drift' || setup.aero === 'timeattack' || setup.aero === 'widebody') {
    // High twin-post GT wing"""
)
replace_once(
    "src/bodyKit.ts",
    """if (setup.aero === 'drift') {
    // A restrained neon blade under each sill: visible at low camera angles,
    // never a large light source that washes out the original environment.""",
    """if (setup.aero === 'drift' || setup.aero === 'night') {
    // A restrained neon blade under each sill: visible at low camera angles,
    // never a large light source that washes out the original environment."""
)
replace_once(
    "src/bodyKit.ts",
    "  group.traverse(object => {\n    if (object instanceof T.Mesh) {\n      object.layers.enable(1)",
    """  if (setup.aero === 'rally') {
    const lampMetal = new T.MeshPhysicalMaterial({
      color: 0xc9d2d7, metalness: 0.72, roughness: 0.26,
      clearcoat: 0.7, clearcoatRoughness: 0.2
    })
    const lampGlass = new T.MeshStandardMaterial({
      color: 0xe9f3e8, emissive: 0xc6e8d1, emissiveIntensity: 0.5,
      metalness: 0.18, roughness: 0.2
    })
    addBox(group, carbon, 'Rally front bash plate', [1.28, 0.065, 0.39], [0, 0.155, -2.08])
    addBox(group, lampMetal, 'Rally roof lamp bar', [1.02, 0.065, 0.17], [0, 1.235, -0.52])
    for (const x of [-0.39, -0.13, 0.13, 0.39]) {
      const lamp = mesh(new T.SphereGeometry(0.064, 14, 10), lampGlass, 'Rally auxiliary lamp')
      lamp.position.set(x, 1.27, -0.52)
      group.add(lamp)
    }
    for (const side of [-1, 1]) {
      addBox(group, carbon, 'Rally mud flap front ' + side, [0.035, 0.23, 0.18], [side * 0.91, 0.235, -1.47])
      addBox(group, carbon, 'Rally mud flap rear ' + side, [0.035, 0.25, 0.19], [side * 0.91, 0.235, 1.49])
    }
  }

  if (setup.aero === 'widebody') {
    for (const side of [-1, 1]) {
      addBox(group, accent, 'Widebody side blade ' + side, [0.028, 0.035, 1.38], [side * 0.935, 0.31, 0.04])
    }
    for (const side of [-1, 1]) {
      const canard = addBox(group, carbon, 'Widebody front canard ' + side, [0.29, 0.045, 0.18], [side * 0.91, 0.31, -1.83])
      canard.rotation.y = side * 0.14
    }
  }

  group.traverse(object => {
    if (object instanceof T.Mesh) {
      object.layers.enable(1)"""
)

replace_once("index.html", "OPEN ROAD SERIES", "NEON TOUGE SERIES")
replace_once(
    "index.html",
    "Four ways to read the mountain. One road, different challenges.",
    "Eight ways to attack the mountain. Choose your line, then chase the cleanest run."
)
replace_once(
    "index.html",
    """                <button class="event-card" type="button" data-circuit="village-drift"><span class="event-index">04</span><span class="event-copy"><b>Village Drift</b><small>TECHNICAL ATTACK · COMPACT</small></span><strong>0.76 <small>KM</small></strong></button>
              </div>""",
    """                <button class="event-card" type="button" data-circuit="village-drift"><span class="event-index">04</span><span class="event-copy"><b>Village Drift</b><small>TECHNICAL ATTACK · COMPACT</small></span><strong>0.76 <small>KM</small></strong></button>
                <button class="event-card" type="button" data-circuit="shrine-descent"><span class="event-index">05</span><span class="event-copy"><b>Shrine Descent</b><small>DOWNHILL TOUGE · TECHNICAL</small></span><strong>1.34 <small>KM</small></strong></button>
                <button class="event-card" type="button" data-circuit="fuji-crest-run"><span class="event-index">06</span><span class="event-copy"><b>Fuji Crest Run</b><small>MOUNTAIN ATTACK · EXPERT</small></span><strong>1.08 <small>KM</small></strong></button>
                <button class="event-card" type="button" data-circuit="cherry-lane-sprint"><span class="event-index">07</span><span class="event-copy"><b>Cherry Lane Sprint</b><small>LAKESIDE TOUGE · FAST</small></span><strong>1.21 <small>KM</small></strong></button>
                <button class="event-card" type="button" data-circuit="upper-cedar-pass"><span class="event-index">08</span><span class="event-copy"><b>Upper Cedar Pass</b><small>FOREST SPRINT · AGILITY</small></span><strong>0.99 <small>KM</small></strong></button>
              </div>"""
)
replace_once(
    "index.html",
    "Four original setups for the same detailed Skyline GT-R base.",
    "Seven tuned R34 builds, each with its own paint, aero package and handling balance."
)
replace_once(
    "index.html",
    """                <button class="build-card" type="button" data-build="touge"><span class="paint-chip" style="--paint:#d7e2ee"></span><span><b>Touge Club</b><small>Precision · Pearl White</small></span><span class="build-arrow">↗</span></button>
              </div>""",
    """                <button class="build-card" type="button" data-build="touge"><span class="paint-chip" style="--paint:#d7e2ee"></span><span><b>Touge Club</b><small>Precision · Pearl White</small></span><span class="build-arrow">↗</span></button>
                <button class="build-card" type="button" data-build="rally"><span class="paint-chip" style="--paint:#879b55"></span><span><b>Rally Spec</b><small>Gravel · Forest Green</small></span><span class="build-arrow">↗</span></button>
                <button class="build-card" type="button" data-build="night-run"><span class="paint-chip" style="--paint:#35264f"></span><span><b>Midnight Runner</b><small>Drift · Violet Neon</small></span><span class="build-arrow">↗</span></button>
                <button class="build-card" type="button" data-build="widebody"><span class="paint-chip" style="--paint:#d18a3d"></span><span><b>Widebody GT</b><small>Wide track · Sunset Amber</small></span><span class="build-arrow">↗</span></button>
              </div>"""
)

css_addition = """

/* Night touge menu pass: new interface language, original Fuji scene untouched. */
#menu-shell {
  --night-cyan: #50e8f1;
  --night-violet: #9c71ff;
  --night-pink: #e85cc3;
  background:
    linear-gradient(90deg, rgba(3, 8, 18, .94), rgba(5, 14, 27, .88) 47%, rgba(3, 8, 18, .93)),
    linear-gradient(0deg, rgba(4, 10, 22, .96), transparent 44%, rgba(4, 10, 22, .62));
  border: 1px solid rgba(80, 232, 241, .14);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.025);
  backdrop-filter: blur(7px) saturate(118%);
}
.menu-logo .mark {
  border-color: rgba(80,232,241,.62);
  color: var(--night-cyan);
  box-shadow: 0 0 20px rgba(80,232,241,.12), inset 0 0 15px rgba(80,232,241,.08);
}
.menu-logo b { color: var(--night-cyan); }
.menu-season { color: #b4c5d5; }
.menu-season .live-dot { background: var(--night-cyan); box-shadow: 0 0 12px rgba(80,232,241,.85); }
.menu-divider { color: #60728a; }
.menu-tabs { border-bottom-color: rgba(148,177,212,.18); margin-top: clamp(14px, 2.4vh, 27px); }
.menu-tab { min-width: 116px; height: 49px; color: #91a5bd; transition: color .16s ease, background .16s ease; }
.menu-tab small { color: #667f98; }
.menu-tab.active { color: #f5fbff; }
.menu-tab.active small { color: var(--night-cyan); }
.menu-tab.active::after {
  height: 3px;
  background: linear-gradient(90deg, var(--night-cyan), var(--night-violet), var(--night-pink));
  box-shadow: 0 0 15px rgba(80,232,241,.42);
}
.menu-tab:hover { background: rgba(80,232,241,.055); color: #fff; }
.menu-main { grid-template-columns: minmax(0, 1.08fr) minmax(290px, .92fr); gap: clamp(18px, 2.8vw, 42px); padding-top: clamp(17px, 3vh, 30px); }
.menu-kicker { color: var(--night-cyan); }
.menu-page h2 em { color: var(--night-cyan); text-shadow: 0 0 22px rgba(80,232,241,.22); }
.menu-lead { color: #a9bacd; }
.event-list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; align-content: start; }
.event-card {
  grid-template-columns: 24px minmax(0, 1fr);
  min-height: 67px;
  padding: 8px 10px;
  gap: 7px;
  border: 1px solid rgba(140,167,202,.2);
  border-radius: 6px;
  background: linear-gradient(135deg, rgba(13,27,46,.92), rgba(5,13,25,.9));
}
.event-card:hover {
  border-color: rgba(80,232,241,.55);
  background: linear-gradient(120deg, rgba(27,56,77,.96), rgba(8,19,34,.95));
  transform: translateY(-2px);
}
.event-card.selected {
  border-color: rgba(80,232,241,.9);
  background: linear-gradient(105deg, rgba(30,124,145,.24), rgba(36,24,75,.34) 76%, rgba(6,16,30,.96));
  box-shadow: inset 3px 0 var(--night-cyan), 0 0 19px rgba(80,232,241,.08);
}
.event-index { color: var(--night-cyan); }
.event-copy { gap: 4px; }
.event-copy b { font-size: 12px; }
.event-copy small { color: #8ca3bb; font-size: 7px; letter-spacing: .12em; }
.event-card > strong { grid-column: 2; justify-self: start; color: #bdeff2; font-size: 11px; margin-top: -1px; }
.event-card > strong small { color: #8fa7be; }
.event-foot { color: #a8b8c9; margin-top: 12px; }
.event-foot-icon { color: var(--night-cyan); }
.build-list { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
.build-card { min-height: 68px; border: 1px solid rgba(140,167,202,.2); border-radius: 6px; background: linear-gradient(135deg, rgba(13,27,46,.92), rgba(5,13,25,.92)); padding: 10px; }
.build-card:hover { border-color: rgba(80,232,241,.5); background: linear-gradient(120deg, rgba(27,56,77,.96), rgba(8,19,34,.95)); }
.build-card.selected { border-color: rgba(80,232,241,.86); background: linear-gradient(115deg, rgba(30,124,145,.23), rgba(36,24,75,.27) 72%, rgba(6,16,30,.96)); box-shadow: inset 3px 0 var(--night-cyan); }
.build-card b { font-size: 11px; }
.build-card small { color: #9bb0c8; font-size: 8px; }
.paint-chip { border-color: rgba(235,249,255,.9); box-shadow: inset -4px -4px 7px #0008, 0 0 13px color-mix(in srgb,var(--paint),transparent 45%); }
.build-arrow { color: var(--night-cyan); }
.build-summary { border-left-color: var(--night-cyan); background: linear-gradient(90deg, rgba(80,232,241,.1), rgba(156,113,255,.045)); }
.tune-row, .settings-card { border: 1px solid rgba(140,167,202,.19); border-radius: 5px; background: linear-gradient(110deg, rgba(13,27,46,.92), rgba(5,13,25,.9)); }
.tune-row input { accent-color: var(--night-cyan); }
.tune-row output, .settings-card strong { color: #9cebf0; }
.settings-icon { color: var(--night-cyan); }
.menu-showcase {
  min-height: 345px;
  border: 1px solid rgba(80,232,241,.4);
  border-radius: 8px;
  background: radial-gradient(ellipse at 78% 72%, color-mix(in srgb,var(--build-colour,#1684bd),transparent 65%), transparent 57%), #06101c;
  box-shadow: 0 16px 42px rgba(0,0,0,.4), 0 0 28px rgba(80,232,241,.07);
}
.menu-showcase::after {
  background: linear-gradient(180deg, rgba(4,10,19,.32), rgba(4,10,19,.04) 34%, rgba(4,10,19,.94) 100%), linear-gradient(90deg, rgba(4,10,19,.42), transparent 76%);
}
.showcase-image { filter: saturate(.98) brightness(.88) contrast(1.04); }
.showcase-top { color: #b5c8dc; }
.showcase-status { color: #b2f3dd; }
.showcase-status i { background: var(--night-cyan); box-shadow: 0 0 11px var(--night-cyan); }
.showcase-car-title small { color: var(--night-cyan); }
.showcase-stats { background: rgba(3,10,20,.88); border-top-color: rgba(80,232,241,.22); }
.showcase-stats small { color: #8fa8c3; }
.menu-bottom { border-top-color: rgba(80,232,241,.2); }
.track-pill { color: #d7f7fa; }
#actions #play { border: 1px solid rgba(80,232,241,.88); background: linear-gradient(105deg, #50e8f1, #8b70ff); color: #07111d; box-shadow: 0 5px 22px rgba(80,232,241,.18); }
#actions #play:hover { background: linear-gradient(105deg, #8cf7f4, #b08dff); box-shadow: 0 6px 26px rgba(80,232,241,.3); }
#actions #scores { border-color: rgba(147,171,202,.35); background: rgba(9,22,39,.9); color: #dceaf8; }
#actions #scores:hover { border-color: rgba(80,232,241,.6); background: rgba(20,43,65,.96); }
@media (max-width: 850px) {
  .menu-main { grid-template-columns: minmax(0,1fr) minmax(215px,.75fr); gap: 13px; }
  .event-list, .build-list { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .event-card { min-height: 60px; padding: 7px; }
  .menu-showcase { min-height: 290px; }
}
@media (max-width: 620px) {
  #menu-shell { padding: 11px; }
  .menu-main { display: flex; flex-direction: column-reverse; gap: 10px; padding: 10px 0; }
  .menu-showcase { min-height: 142px; flex: 0 0 142px; }
  .menu-tabs { margin-top: 9px; }
  .menu-tab { height: 39px; min-width: 0; padding: 0 4px; font-size: 8px; }
  .menu-tab small { font-size: 7px; }
  .menu-page h2 { font-size: 25px; margin: 6px 0; }
  .menu-lead { margin-bottom: 9px; font-size: 10px; }
  .event-list { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 5px; }
  .event-card { min-height: 57px; padding: 6px; grid-template-columns: 18px minmax(0,1fr); gap: 4px; }
  .event-copy b { font-size: 9px; }
  .event-copy small { font-size: 6px; }
  .event-index { font-size: 7px; }
  .event-card > strong { font-size: 10px; }
  .build-list { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 5px; }
  .build-card { min-height: 50px; padding: 6px; gap: 7px; }
  .build-card b { font-size: 9px; }
  .build-card small { font-size: 7px; }
  .paint-chip { width: 18px; height: 18px; flex-basis: 18px; }
  .build-summary { margin-top: 7px; padding: 7px; }
  .menu-bottom { min-height: 48px; gap: 6px; padding-top: 7px; }
  .menu-bottom-left { gap: 5px; font-size: 6px; }
  #actions { gap: 4px; }
  #actions button { height: 38px; min-width: 0; padding: 0 8px; font-size: 7px; }
  #actions #play { min-width: 112px; }
  #actions #scores { min-width: 76px; font-size: 7px; }
}
@media (max-width: 390px) {
  .menu-season { display: none; }
  .menu-logo { font-size: 11px; }
  .menu-logo .mark { width: 30px; height: 30px; }
  .menu-tab { letter-spacing: .04em; }
  .menu-bottom-left > span:last-child { display: none; }
}
"""
path = ROOT / "src/style.css"
path.write_text(path.read_text(encoding="utf-8") + css_addition, encoding="utf-8")
print("Night Touge menu and body packages applied.")
