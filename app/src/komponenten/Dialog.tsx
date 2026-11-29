import React from "react";

// Ein einfaches Fenster über der Seite, wie die Stundenansicht im Entwurf.
export function Dialog(props: { titel: string; unterzeile?: string; onSchliessen: () => void; children: React.ReactNode }) {
  const selbst = React.useRef<HTMLDivElement>(null);
  // Escape-Taste schließt das Fenster – bei mehreren übereinander nur das oberste
  React.useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const alle = document.querySelectorAll(".dialog-hintergrund");
      if (e.key === "Escape" && alle[alle.length - 1] === selbst.current) props.onSchliessen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [props.onSchliessen]);

  return (
    <div className="dialog-hintergrund" ref={selbst}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={props.titel}>
        <div className="dialog-kopf">
          <div>
            <h2>{props.titel}</h2>
            {props.unterzeile && <p className="leise">{props.unterzeile}</p>}
          </div>
          <button className="knopf haupt" onClick={props.onSchliessen}>Schließen</button>
        </div>
        {props.children}
      </div>
    </div>
  );
}
