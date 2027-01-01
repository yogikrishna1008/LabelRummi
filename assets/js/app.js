// Starts the live website. Everything it does is in ui.js.
import { mount, refresh } from './ui.js';
mount(); refresh(); document.addEventListener('lr:change', refresh);
