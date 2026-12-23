import type { Rig } from "./rig";
// Surfaces shared by the scenes that are drawn as meshes.
export type Tools<P> = {
  program: (name: string, vertex: string, fragment: string) => P | undefined;
  use: (p: P) => void;
  uniform: (name: string) => WebGLUniformLocation | null | undefined;
  sampler: (name: string, tex: WebGLTexture, unit: number) => void;
};
/** A scene drawn as a mesh before the field pass, which then finishes the picture. */
export type Solid = {
  prepare: () => boolean;
  weave: (dt: number, rig: Rig, time: number, restart: boolean) => void;
  show: (w: number, h: number, jitter: [number, number], rig: Rig, inputs: () => void) => void;
  hang: () => void;
};
export type Page = { tex: WebGLTexture; fbo: WebGLFramebuffer };
type Film = { w: number; h: number; many: WebGLFramebuffer; parts: WebGLRenderbuffer[]; one: Page };

export function darkroom(gl: WebGL2RenderingContext) {
  // The first film has smooth edges. Others are for reflections.
  const films: (Film | undefined)[] = [];
  function page(w: number, h: number, format: number, filter: number, depth = false): Page {
    const tex = gl.createTexture()!,
      fbo = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depth) {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }
    return { tex, fbo };
  }
  function screen(k: number, w: number, h: number) {
    const film = films[k];
    if (film?.w === w && film.h === h) return film;
    if (film) {
      gl.deleteFramebuffer(film.many);
      gl.deleteFramebuffer(film.one.fbo);
      gl.deleteTexture(film.one.tex);
      film.parts.forEach((r) => gl.deleteRenderbuffer(r));
    }
    const samples = k ? 0 : Math.min(4, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array).slice(0, 1));
    const many = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    const parts = [
      [gl.RGBA16F, gl.COLOR_ATTACHMENT0] as const,
      [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT] as const,
    ].map(([format, to]) => {
      const r = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, r);
      return r;
    });
    return (films[k] = { w, h, many, parts, one: page(w, h, gl.RGBA16F, k ? gl.LINEAR : gl.NEAREST) });
  }

  return { page, screen, films };
}
