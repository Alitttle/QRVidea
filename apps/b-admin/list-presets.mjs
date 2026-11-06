import fs from 'fs';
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
} from './src/pages/custom-page/content-presets.ts';

const allCategories = {
  titlePresets,
  contentPresets,
  imagePresets,
  routePresets,
  bottomNavPresets,
  linePresets,
  videoPresets,
  columnPresets,
  categoryPresets,
};

for (const [catName, presets] of Object.entries(allCategories)) {
  console.log(`\n=== ${catName} ===`);
  presets.forEach((p, idx) => {
    console.log(`[${idx}] ${p.id}: ${p.name} - ${p.previewText || p.previewTitle || ''}`);
  });
}
