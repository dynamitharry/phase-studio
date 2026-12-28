/**
 * Questions, asked in a window of our own. The browser's own prompt and confirm
 * stop everything on the page while they are open, and the music with it.
 */
export type Question = {
  title: string;
  text?: string;
  /** What the button that goes ahead says. */
  yes: string;
  danger?: boolean;
  /** Something to type, and what it is from the start. */
  name?: string;
  /** Why this name cannot be used. */
  wrong?: (name: string) => string | undefined;
  /** What the button says for this name, where that depends on it. */
  says?: (name: string) => string | undefined;
  /** Another way to go ahead with this name, and the name that gives. */
  other?: (name: string) => { label: string; name: string } | undefined;
  done: (name: string | undefined) => void;
};
let current = $state.raw<Question>();
/** The question that is open. */
export const question = () => current;
export function answer(name?: string) {
  const was = current;
  current = undefined;
  was?.done(name);
}
function ask(q: Omit<Question, "done">) {
  answer();
  return new Promise<string | undefined>((done) => (current = { ...q, done }));
}
/** A name without space around it, or nothing if it was called off. */
export const askName = (title: string, name: string, more: Partial<Omit<Question, "done" | "title" | "name">> = {}) => ask({ yes: "OK", ...more, title, name });
/** Whether to go on with something that takes something else away. */
export const askSure = async (title: string, text: string, yes: string, danger = true) => (await ask({ title, text, yes, danger })) !== undefined;
