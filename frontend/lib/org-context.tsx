"use client";

import { createContext, useContext, useState, ReactNode } from "react";

export type OrgSlug = "petshop" | "minimarket";

interface OrgContextValue {
  org: OrgSlug;
  setOrg: (o: OrgSlug) => void;
}

const OrgContext = createContext<OrgContextValue>({
  org: "petshop",
  setOrg: () => {},
});

export function OrgProvider({ children }: { children: ReactNode }) {
  const [org, setOrg] = useState<OrgSlug>("petshop");
  return <OrgContext.Provider value={{ org, setOrg }}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  return useContext(OrgContext);
}
