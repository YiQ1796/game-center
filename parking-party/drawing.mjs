// Shared canvas primitives for vehicles, props and the driving HUD.
export function paint(c, fill, stroke, line = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = line;
    c.stroke();
  }
}
export function rect(c, x, y, w, h, r, fill, stroke, line) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(c, fill, stroke, line);
}
export function dot(c, x, y, r, fill, stroke, line) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  paint(c, fill, stroke, line);
}
export function path(c, d, fill, stroke, width = 2) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}
export function line(c, x, y, u, v, stroke, width = 2) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  paint(c, null, stroke, width);
}
export function grad(c, x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}
