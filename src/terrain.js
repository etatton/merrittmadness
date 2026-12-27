import { first, offsets, sections, spacing } from './terrain-data.js';

const last = sections.length - 1;
const row = (s) => Math.max(0, Math.min(last, (s - first) / spacing));

// Cubic Hermite interpolation through the smoothed deck stations. Adjacent
// spans share their tangent, including the flat runouts beyond the samples.
export function elevation(s) {
  const u = row(s), i = Math.min(last - 1, Math.floor(u)), t = u - i;
  const a = sections[i][0], b = sections[i + 1][0];
  const m = i === 0 ? 0 : (b - sections[i - 1][0]) / 2;
  const n = i + 1 === last ? 0 : (sections[i + 2][0] - a) / 2;
  return (a + t * (m + t * (3 * (b - a) - 2 * m - n + t * (2 * (a - b) + m + n)))) / 100;
}

export const pitch = (s) => Math.atan((elevation(s + 1) - elevation(s - 1)) / 2);

// Height relative to the road, in metres. Interpolate across both the
// station interval and the unevenly spaced lateral sample columns.
export function relief(s, x) {
  const u = row(s), i = Math.min(last - 1, Math.floor(u));
  let j = 1;
  while (j < offsets.length - 1 && offsets[j] < x) j++;
  const t = Math.max(0, Math.min(1, (x - offsets[j - 1]) / (offsets[j] - offsets[j - 1])));
  const a = sections[i], b = sections[i + 1];
  // Column zero holds the deck, so the first offset is column one.
  const near = a[j] + t * (a[j + 1] - a[j]);
  const far = b[j] + t * (b[j + 1] - b[j]);
  return (near + (u - i) * (far - near)) / 10;
}
