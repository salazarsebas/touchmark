import type { ThemeName } from "../../config/schema";
import type { FontBook } from "../fonts";
import { instrument } from "./instrument";
import { specsheet } from "./specsheet";
import { folio } from "./folio";
import type { Theme } from "./types";

export type { Theme } from "./types";

export function getTheme(name: ThemeName, book: FontBook): Theme {
  return name === "specsheet" ? specsheet(book) : name === "folio" ? folio(book) : instrument(book);
}
