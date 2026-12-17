import { useCallback, useEffect, useState } from "react";
import { Scene } from "@/components/helix/scene";
import {
  M,
  NOTES,
  PARTS,
  VIEWS,
  estimates,
  mm,
  type PanelMode,
  type PartId,
  type ViewId,
} from "@/lib/helix/spec";

type Tab = "machine" | "tree" | "notes";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export function Studio() {
  const [view, setView] = useState<ViewId>("iso");
  const [panelMode, setPanelMode] = useState<PanelMode>("ghost");
  const [section, setSection] = useState(false);
  const [spin, setSpin] = useState(false);
  const [explode, setExplode] = useState(0);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [solo, setSolo] = useState(false);
  const [callouts, setCallouts] = useState(false);
  const [tab, setTab] = useState<Tab>("machine");
  const [indexTick, setIndexTick] = useState(0);
  const reduced = useReducedMotion();
  const spec = estimates();
  const part = PARTS.find((item) => item.id === selected) ?? null;

  const onSelect = useCallback((id: PartId | null) => {
    setSelected(id);
    if (id) setTab("machine");
  }, []);

  return (
    <div className="studio">
      <header className="studio-head">
        <div className="mark" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-mono text-xs tracking-widest text-primary">HELIX</p>
          <h1 className="truncate text-base font-semibold leading-tight">Composting machine</h1>
        </div>
        <p className="ml-auto hidden text-right font-mono text-xs text-muted sm:block">
          Preliminary concept
          <br />
          not for fabrication
        </p>
      </header>

      <div className="studio-main">
        <div className="stage">
          <Scene
            view={view}
            reduced={reduced}
            explode={explode}
            spin={spin}
            indexTick={indexTick}
            section={section}
            panelMode={panelMode}
            selected={selected}
            onSelect={onSelect}
            solo={solo}
            callouts={callouts}
          />
          <div className="stage-bar">
            <div className="bar-scroll">
              {VIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={view === item.id ? "seg on" : "seg"}
                  onClick={() => setView(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="bar-scroll">
              {(
                [
                  ["solid", "Solid"],
                  ["ghost", "Ghost"],
                  ["off", "Open"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={panelMode === id ? "seg on" : "seg"}
                  onClick={() => setPanelMode(id)}
                >
                  {label}
                </button>
              ))}
              <button type="button" className={section ? "seg on" : "seg"} onClick={() => setSection((v) => !v)}>
                Section
              </button>
              <button
                type="button"
                className={spin ? "seg on" : "seg"}
                onClick={() => setSpin((v) => !v)}
              >
                Tumble
              </button>
              <button
                type="button"
                className="seg"
                onClick={() => {
                  setSpin(false);
                  setIndexTick((n) => n + 1);
                }}
              >
                Index
              </button>
              <button
                type="button"
                className={callouts ? "seg on" : "seg"}
                onClick={() => setCallouts((v) => !v)}
              >
                Sizes
              </button>
              <button
                type="button"
                className={solo ? "seg on" : "seg"}
                onClick={() => setSolo((v) => !v)}
                disabled={!selected}
              >
                Solo
              </button>
            </div>
            <label className="explode">
              <span className="font-mono text-xs text-muted">Pull apart {Math.round(explode * 100)}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explode}
                onChange={(event) => setExplode(Number(event.target.value))}
              />
            </label>
          </div>
        </div>

        <aside className="dock">
          <div className="tabs" role="tablist">
            {(
              [
                ["machine", "Spec"],
                ["tree", "Assembly"],
                ["notes", "Notes"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={tab === id ? "tab on" : "tab"}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="dock-body">
            {tab === "machine" && (
              <div className="stack">
                <p className="banner">
                  Assumed dimensions for a first prototype. Nothing here has a calculated safety factor.
                </p>
                <dl className="stats">
                  <div>
                    <dt>Envelope</dt>
                    <dd>
                      {mm(spec.envelope.length)} × {mm(spec.envelope.width)} × {mm(spec.envelope.height)} mm
                    </dd>
                  </div>
                  <div>
                    <dt>Drum</dt>
                    <dd>
                      Ø{mm(M.drumR * 2)} × {mm(M.drumL)} mm SS304
                    </dd>
                  </div>
                  <div>
                    <dt>Working mass</dt>
                    <dd>{Math.round(spec.mass)} kg at {spec.density} kg/m³</dd>
                  </div>
                  <div>
                    <dt>Daily feed</dt>
                    <dd>about {Math.round(spec.perDay)} kg/day over {spec.days} days</dd>
                  </div>
                  <div>
                    <dt>Drum speed</dt>
                    <dd>{spec.drumRpm.toFixed(2)} rpm at 50 Hz</dd>
                  </div>
                  <div>
                    <dt>Feed-end shim</dt>
                    <dd>{Math.round(spec.shimMm)} mm for a 2° slope</dd>
                  </div>
                </dl>
                {part ? (
                  <article className="part">
                    <p className="font-mono text-xs text-primary">
                      {part.item} · {part.material}
                    </p>
                    <h2 className="text-base font-semibold">{part.name}</h2>
                    <p className="text-sm text-muted">{part.process}</p>
                    <p className="text-sm leading-relaxed">{part.note}</p>
                  </article>
                ) : (
                  <p className="text-sm text-muted">
                    Tap a part on the model, or pick it in the assembly list. Ghost panels are see-through so the drum stays visible. Open hides them.
                  </p>
                )}
                <ol className="steps">
                  <li>Index the manway up and load through the gasketed hatch.</li>
                  <li>Tumble under 2 rpm. Air enters the stationary sparge.</li>
                  <li>Index the discharge port down into the tote.</li>
                </ol>
              </div>
            )}
            {tab === "tree" && (
              <ul className="tree">
                {PARTS.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={selected === item.id ? "tree-btn on" : "tree-btn"}
                      onClick={() => onSelect(item.id)}
                    >
                      <span className="font-mono text-xs text-primary">{item.item}</span>
                      <span>
                        <span className="block text-sm font-medium">{item.name}</span>
                        <span className="block text-xs text-muted">{item.material}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {tab === "notes" && (
              <div className="stack">
                {NOTES.map((note) => (
                  <article key={note.title} className="note">
                    <h2 className="text-sm font-semibold">{note.title}</h2>
                    <p className="text-sm leading-relaxed text-muted">{note.body}</p>
                  </article>
                ))}
                <p className="font-mono text-xs text-muted">
                  Drive check: {spec.motorRpm} rpm ÷ {spec.gear} ÷ {spec.chainRatio.toFixed(0)} chain ={" "}
                  {spec.drumRpm.toFixed(2)} rpm. Geometric volume {spec.geometric.toFixed(2)} m³,{" "}
                  {Math.round(spec.fill * 100)}% fill.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
