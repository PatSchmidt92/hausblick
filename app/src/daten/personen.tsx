// Die Namen der Personen kommen aus den Einstellungen und werden überall gebraucht.
// Statt sie durch jede Komponente durchzureichen, stellt sie ein "Context" bereit:
// App legt sie oben hinein, und jede Komponente holt sie sich mit usePersonen().
import React from "react";
import { PERSONEN, type Person } from "../typen";

export type PersonEintrag = { key: Person; name: string };

const PersonenContext = React.createContext<PersonEintrag[]>(PERSONEN);

export function PersonenAnbieter(props: { namen: Record<Person, string> | null; children: React.ReactNode }) {
  const liste = PERSONEN.map((p) => ({ key: p.key, name: props.namen?.[p.key]?.trim() || p.name }));
  return <PersonenContext.Provider value={liste}>{props.children}</PersonenContext.Provider>;
}

export const usePersonen = () => React.useContext(PersonenContext);
