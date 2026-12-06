// The Divine General's shape (mahoraga-body.js), sculpted away from the page, which takes a second or two.
import { buildGeometry, handed } from './mahoraga-body.js';

self.onmessage = () => {
  const data = buildGeometry();
  self.postMessage(data, handed(data));
};
