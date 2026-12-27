/** Stands in for the keeping of things, since a frame that is shut in has nowhere to keep them. */
const none = async () => undefined;
export const get = none, set = none, del = none, update = none, clear = none, createStore = () => undefined;
export const keys = async () => [], entries = async () => [], values = async () => [], getMany = async () => [], setMany = none, delMany = none;
