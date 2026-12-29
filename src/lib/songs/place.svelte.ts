// Where somebody is among the projects: the view, what is looked for, how far down the list
// and what is chosen. It is as they left it when they come back from one song, or open it again.
import { anything, type Filter, type View } from "./find";

export const place = $state({
  view: "continue" as View,
  filter: anything() as Filter,
  /** One song or one set, in front of the list. */
  song: "",
  set: "",
  chosen: undefined as string[] | undefined,
  top: 0,
  limit: 80,
});
/** Another list. What was looked for in the last one does not follow, and neither does what was chosen. */
export function look(view: View, more: Partial<Filter> = {}) {
  Object.assign(place, { view, song: "", set: "", chosen: undefined, top: 0, limit: 80 });
  place.filter = { ...anything(), order: place.filter.order, ...more };
}
