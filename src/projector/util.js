// Small timing helpers for the projector's animations (t in seconds)
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1)        // 0 before a, 1 after b
export const io = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
export const inC = (x) => x * x * x
export const outBack = (x) => { const c = 1.9; return x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2) }
export const hump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b))
