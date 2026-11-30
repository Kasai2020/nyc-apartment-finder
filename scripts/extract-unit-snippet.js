/** Paste into StreetEasy unit page via CDP Runtime.evaluate */
(() => {
  const slide = document.querySelector('[class*="MediaCarousel_mediaCarouselSlide"]');
  const wrap = slide && slide.closest('.swiper-wrapper');
  const ids = [];
  const labels = [];
  if (wrap) {
    for (const s of wrap.children) {
      const m = s.outerHTML.match(/zillowstatic\.com\/fp\/([0-9a-f]{32})/);
      const alt = ((s.querySelector('img') || {}).alt || '').toLowerCase();
      if (m && !ids.includes(m[1])) {
        ids.push(m[1]);
        labels.push(/floor/.test(alt) ? alt : alt || 'photo');
      }
    }
  }
  for (const img of document.querySelectorAll('img')) {
    if (!/floor\s*plan/i.test(img.alt || '')) continue;
    const src = img.currentSrc || img.src || '';
    const m = src.match(/fp\/([0-9a-f]{32})/);
    if (m && !ids.includes(m[1])) {
      ids.push(m[1]);
      labels.push('floor plan 1');
    }
  }
  const priceTxt = (document.body.innerText.match(/\$([0-9,]+)/) || [])[1];
  const price = priceTxt ? Number(priceTxt.replace(/,/g, '')) : null;
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => {
      try {
        return JSON.parse(s.textContent);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  let lat = null,
    lng = null,
    street = null,
    zip = null;
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.geo && o.geo.latitude) {
      lat = +o.geo.latitude;
      lng = +o.geo.longitude;
    }
    if (o.address) {
      street = o.address.streetAddress || street;
      zip = o.address.postalCode || zip;
    }
    for (const v of Object.values(o)) walk(v);
  };
  ld.forEach(walk);
  const title = document.title;
  const bname = (title.match(/^(.+?)\s+#/) || [])[1] || title.split('|')[0].trim();
  const bedsM = document.body.innerText.match(/(\d+(?:\.\d+)?)\s*bed/i);
  const bathsM = document.body.innerText.match(/(\d+(?:\.\d+)?)\s*bath/i);
  const rec = {
    url: location.href.split('?')[0],
    title,
    bname,
    price,
    netEff: null,
    sqft: null,
    beds: bedsM ? Number(bedsM[1]) : 1,
    baths: bathsM ? Number(bathsM[1]) : 1,
    lat,
    lng,
    street,
    locality: /manhattan|new york/i.test(title) ? 'NEW YORK' : 'BROOKLYN',
    zip,
    avail: null,
    features: [],
    amenities: [],
    ids,
    labels,
  };
  window.__LAST_REC = rec;
  return JSON.stringify({
    path: new URL(rec.url).pathname,
    price,
    beds: rec.beds,
    n: ids.length,
    fp: labels.filter((l) => /floor/.test(l)).length,
    lat,
  });
})();
