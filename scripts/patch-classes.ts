import { readFileSync, writeFileSync } from 'node:fs';

const p = new URL('./photo-classes.json', import.meta.url);
const c = JSON.parse(readFileSync(p, 'utf8')) as Record<string, Record<string, string>>;

const fixes: Record<string, Record<string, string>> = {
  'atelier-williamsburg': { '3': 'amenity', '4': 'amenity', '6': 'amenity' },
  // Building-page dump: most "unit" CLIP hits are amenity lounges
  'one-blue-slip': {
    '8': 'amenity',
    '11': 'amenity',
    '12': 'amenity',
    '16': 'amenity',
    '18': 'amenity',
    '19': 'amenity',
    '20': 'amenity',
    '21': 'amenity',
    '23': 'amenity',
    '24': 'amenity',
    '26': 'amenity',
    '27': 'amenity',
    '29': 'amenity',
    // keep 34 as unit (actual staged apartment)
  },
};

for (const [id, map] of Object.entries(fixes)) {
  for (const [n, k] of Object.entries(map)) {
    console.log(id, n, c[id]?.[n], '->', k);
    c[id][n] = k;
  }
}

writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
