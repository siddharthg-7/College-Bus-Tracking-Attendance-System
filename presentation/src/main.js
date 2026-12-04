import { Experience } from './app/Experience.js';

const canvas = document.getElementById('scene-canvas');
const uiRoot = document.getElementById('ui-root');

window.__experience = new Experience(canvas, uiRoot);
