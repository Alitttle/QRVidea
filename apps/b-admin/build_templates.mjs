import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { 
  titlePresets,
  contentPresets,
  imagePresets,
  routePresets,
  bottomNavPresets,
  linePresets,
  videoPresets,
  columnPresets,
  categoryPresets,
  profilePresets 
} from './src/pages/custom-page/content-presets.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('Title presets:', titlePresets.length);
console.log('Content presets:', contentPresets.length);
console.log('Image presets:', imagePresets.length);
console.log('Route presets:', routePresets.length);
console.log('Bottom Nav presets:', bottomNavPresets.length);
console.log('Line presets:', linePresets.length);
console.log('Video presets:', videoPresets.length);
console.log('Column presets:', columnPresets.length);
console.log('Category presets:', categoryPresets.length);
console.log('Profile presets:', profilePresets.length);

function getHtml(arr, idx) {
  return arr[idx] ? arr[idx].html : '';
}

// 1. Education Template
const eduHtml = `
  ${getHtml(imagePresets, 0)} <!-- Banner -->
  ${getHtml(titlePresets, 0)} <!-- Title -->
  ${getHtml(contentPresets, 0)} <!-- Content -->
  ${getHtml(videoPresets, 0)} <!-- Video -->
  ${getHtml(columnPresets, 0)} <!-- Column -->
  ${getHtml(categoryPresets, 0)} <!-- Category -->
  ${getHtml(bottomNavPresets, 0)} <!-- Bottom Nav -->
`;

fs.writeFileSync('template-education.html', eduHtml);

console.log('Done!');
