"use client";

import { createContext } from "react";


// The authenticated header registers only the drawer mounted on the current page.
export const ClinicalDrawerContext = createContext(() => () => {});
