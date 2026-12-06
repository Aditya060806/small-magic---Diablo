// Orvane's shape, sculpted away from the page (king-body.js): it takes a second or two.
import { buildGeometry, handed } from './king-body.js';

self.onmessage = (e) => {
  const data = buildGeometry({ fine: e.data?.fine ?? 0.0105 });
  self.postMessage(data, handed(data));
};
