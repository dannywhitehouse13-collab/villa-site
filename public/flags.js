// Small flags for the squad list, drawn here so they look the same on every device. Add a country when a new player needs one.
const v = (a, b, c) => `<path fill="${a}" d="M0 0h10v20H0z"/><path fill="${b}" d="M10 0h10v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`, h = (...c) => c.map((x, i) => `<path fill="${x}" d="M0 ${i * 20 / c.length}h30v${20 / c.length}H0z"/>`).join('');
const star = (x, y, r, c) => `<path fill="${c}" d="M${[...Array(10)].map((_, i) => { const a = Math.PI * (i / 5 - .5), q = i % 2 ? r * .4 : r; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); }).join('L')}z"/>`;
const F = {
  England: h('#fff') + '<path fill="#ce1124" d="M13 0h4v8h13v4H17v8h-4v-8H0V8h13z"/>', Scotland: h('#005eb8') + '<path stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/>',
  France: v('#002395', '#fff', '#ed2939'), Italy: v('#009246', '#fff', '#ce2b37'), Belgium: v('#000', '#fdda24', '#ef3340'), Germany: h('#000', '#d00', '#ffce00'), Netherlands: h('#ae1c28', '#fff', '#21468b'), Poland: h('#fff', '#dc143c'),
  Japan: h('#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>', Sweden: h('#006aa7') + '<path fill="#fecc00" d="M9 0h4v8h17v4H13v8H9v-8H0V8h9z"/>', Switzerland: h('#d52b1e') + '<path fill="#fff" d="M13 4h4v4h4v4h-4v4h-4v-4H9V8h4z"/>',
  Spain: '<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/>', Argentina: h('#74acdf', '#fff', '#74acdf') + '<circle cx="15" cy="10" r="2.2" fill="#f6b40e"/>', Senegal: v('#00853f', '#fdef42', '#e31b23') + star(15, 10, 3.6, '#00853f'),
  Brazil: h('#009c3b') + '<path fill="#ffdf00" d="M15 2l12 8-12 8L3 10z"/><circle cx="15" cy="10" r="4.4" fill="#002776"/>', 'DR Congo': h('#007fff') + '<path stroke="#f7d618" stroke-width="7" d="M-2 21L32-1"/><path stroke="#ce1021" stroke-width="4.6" d="M-2 21L32-1"/>' + star(6, 6, 4.4, '#f7d618')
};
export const flag = n => F[n] ? `<svg class="fg" viewBox="0 0 30 20" aria-hidden="true">${F[n]}</svg>` : '';
