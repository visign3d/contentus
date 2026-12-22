// Curated primary images take precedence over synced thumbnails and cutouts.
const IMAGES = [
  ['cnt_item_0938', 'Waterproof Dry-Box for Vehicle Glovebox', '0938-waterproof-dry-box-for-vehicle-glovebox.jpg'],
  ['cnt_item_0947', 'Windproof Travel Rain Hat (Brimmed)', '0947-windproof-travel-rain-hat-brimmed.jpg'],
  ['cnt_city_0088', 'Alexandria', 'alexandria-egypt-city-infographic.jpg'],
  ['cnt_vc_0009', 'New Atlantis', 'new-atlantis-floating-modular-archipelago.jpg'],
  ['cnt_item_0931', 'Reflective Ankle Pant Strap (Cycling)', '0931-reflective-ankle-pant-strap-cycling.jpg'],
  ['cnt_item_0880', 'Ergonomic Dual-Mode Mouse (Bluetooth + Dongle)', '0880-ergonomic-dual-mode-mouse-bluetooth-dongle.jpg'],
  ['cnt_item_0991', 'Fire-Safe Metal Waste Bin for Workshop Rags', '0991-fire-safe-metal-waste-bin-for-workshop-rags.jpg'],
  ['cnt_city_0031', 'Bangkok', 'bangkok-thailand-city-infographic.jpg'],
  ['cnt_item_0813', 'Sand Hourglass Visual Timer (15 & 30 Min)', '0813-sand-hourglass-visual-timer-15-30-min.jpg'],
  ['cnt_city_0024', 'Porto', 'porto-portugal-city-infographic.jpg'],
];
const CPANEL_CONTENT_IMAGES_BASE = 'https://samaversum.com/uploads/contentus/content-images';
const normalize = title => String(title || '').trim().toLowerCase().replace(/\s+/g, ' ');
const byId = new Map(IMAGES.map(([id, , file]) => [id, `${CPANEL_CONTENT_IMAGES_BASE}/${file}`]));
const byTitle = new Map(IMAGES.map(([, title, file]) => [normalize(title), `${CPANEL_CONTENT_IMAGES_BASE}/${file}`]));
export function primaryContentImage(content) {
  return byId.get(content?.id) || byTitle.get(normalize(content?.title)) || '';
}
