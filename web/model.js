// Every probability refers to regulation time. The last Poisson bucket absorbs the tail.
export function poisson(rate) {
  const p = [Math.exp(-rate)];
  for (let k = 1; k < 12; k++) p.push((p[k - 1] * rate) / k);
  p.push(Math.max(0, 1 - p.reduce((s, v) => s + v, 0)));
  return p;
}
export function predict(a, b, model, home = 0) {
  const edge = (a.elo - b.elo + home * 60) * model.scale;
  const intensity = (v) =>
    Math.exp(Math.max(-1.6, Math.min(1.4, Math.log(model.base) + v)));
  const x = intensity(edge + model.form * (a.attack + b.concede));
  const y = intensity(-edge + model.form * (b.attack + a.concede));
  const px = poisson(x),
    py = poisson(y),
    probabilities = [0, 0, 0];
  const grid = px.map((p, i) =>
    py.map((q, j) => {
      let adjust = 1;
      if (i < 2 && j < 2)
        adjust += model.rho * (i ? (j ? -1 : y) : j ? x : -x * y);
      const mass = p * q * adjust;
      probabilities[1 + Math.sign(j - i)] += mass;
      return mass;
    }),
  );
  return { x, y, grid, probabilities };
}
