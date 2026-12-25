import { db } from './db.js';

const sampleYachts = [
  {
    slug: 'solenne-24',
    name: 'Solenne',
    make: 'Sanlorenzo',
    model: 'SL78',
    year: 2022,
    lengthM: 24,
    capacity: 8,
    countryCode: 'US',
    region: 'Florida',
    city: 'Miami',
    description: 'Sample listing. Confirm this yacht’s specifications, price, and availability with the broker before making a booking or offer.',
    amenities: ['Air conditioning', 'Swim platform', 'Sun deck', 'Wi-Fi'],
    images: ['https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?auto=format&fit=crop&w=1400&q=85'],
    salePrice: 2850000,
    rentalDaily: 8200,
    saleEnabled: true,
    rentalEnabled: true,
    captainAvailable: true,
    captainDaily: 550,
    crewAvailable: true,
    crewDaily: 400,
    featured: true
  },
  {
    slug: 'cala-luna-18',
    name: 'Cala Luna',
    make: 'Riva',
    model: 'Rivamare',
    year: 2021,
    lengthM: 18,
    capacity: 6,
    countryCode: 'GB',
    region: 'England',
    city: 'Southampton',
    description: 'Sample listing. Confirm this yacht’s specifications, price, and availability with the broker before making a booking or offer.',
    amenities: ['Swim platform', 'Sun pad', 'Premium sound system'],
    images: ['https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=1400&q=85'],
    salePrice: 1190000,
    rentalDaily: 4900,
    saleEnabled: true,
    rentalEnabled: true,
    captainAvailable: true,
    captainDaily: 450,
    featured: true
  },
  {
    slug: 'vela-34',
    name: 'Vela',
    make: 'Benetti',
    model: 'Delfino 95',
    year: 2020,
    lengthM: 34,
    capacity: 12,
    countryCode: 'GB',
    region: 'Dorset, England',
    city: 'Poole',
    description: 'Sample listing. Confirm this yacht’s specifications, price, and availability with the broker before making a booking or offer.',
    amenities: ['Five cabins', 'Beach club', 'Onboard chef', 'Water toys'],
    images: ['https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=1400&q=85'],
    salePrice: 8950000,
    rentalDaily: 0,
    saleEnabled: true,
    rentalEnabled: false,
    featured: false
  }
];

const additionalYachts = [
  ['maree-azure-elite', 'Azure Elite', 'Azimut', 'Grande 27M', 2024, 27, 12, 'US', 'Florida', 'Miami', 'USD', 4850000, 7000, '/api/yacht-images/maree-collection-8.jpg'],
  ['maree-blue-horizon', 'Blue Horizon', 'Princess', 'X95', 2023, 29, 12, 'US', 'Florida', 'Fort Lauderdale', 'USD', 6250000, 9000, '/api/yacht-images/maree-collection-2.jpg'],
  ['maree-ocean-reverie', 'Ocean Reverie', 'Sunseeker', 'Manhattan 68', 2024, 21, 10, 'US', 'Florida', 'Miami Beach', 'USD', 2980000, 8000, '/api/yacht-images/maree-collection-1.jpg'],
  ['maree-gulf-star', 'Gulf Star', 'Ferretti', '720', 2022, 22, 10, 'US', 'Texas', 'Galveston', 'USD', 3450000, 10000, '/api/yacht-images/maree-collection-4.jpg'],
  ['maree-island-crown', 'Island Crown', 'Riva', 'Rivale 56', 2023, 17, 8, 'BS', 'New Providence', 'Nassau', 'BSD', 2250000, 7000, '/api/yacht-images/maree-collection-3.jpg'],
  ['maree-coastal-elite', 'Coastal Elite', 'Hatteras', 'GT70', 2024, 21, 10, 'US', 'California', 'San Diego', 'USD', 3790000, 11000, '/api/yacht-images/maree-collection-5.jpg'],
  ['maree-riviera-white', 'Riviera White', 'Princess', 'S72', 2023, 22, 10, 'FR', 'Provence-Alpes-Côte d’Azur', 'Nice', 'EUR', 4250000, 12000, '/api/yacht-images/maree-collection-6.jpg'],
  ['maree-atlantic-pearl', 'Atlantic Pearl', 'Azimut', 'Fly 72', 2022, 22, 10, 'PT', 'Lisbon', 'Lisbon', 'EUR', 3980000, 9500, '/api/yacht-images/maree-collection-7.jpg'],
  ['maree-silver-tide', 'Silver Tide', 'Benetti', 'Motopanfilo 38M', 2024, 38, 12, 'IT', 'Liguria', 'La Spezia', 'EUR', 8950000, 20000, '/api/yacht-images/maree-collection-8.jpg'],
  ['maree-ocean-majesty', 'Ocean Majesty', 'Sunseeker', 'Predator 74', 2024, 23, 10, 'US', 'Rhode Island', 'Newport', 'USD', 4690000, 15000, '/api/yacht-images/maree-collection-2.jpg'],
  ['nereid-25', 'Nereid', 'Princess', 'Y72', 2023, 22, 8, 'US', 'California', 'San Diego', 'USD', 2650000, 9800, 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1400&q=85'],
  ['marisol-23', 'Marisol', 'Sunseeker', 'Manhattan 68', 2022, 21, 8, 'US', 'Texas', 'Galveston', 'USD', 2180000, 8700, 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1400&q=85'],
  ['mistral-27', 'Mistral', 'Ferretti', '720', 2024, 22, 8, 'FR', 'Provence-Alpes-Côte d’Azur', 'Antibes', 'EUR', 3450000, 11500, 'https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?auto=format&fit=crop&w=1400&q=85'],
  ['aurora-26', 'Aurora', 'Azimut', 'Fly 72', 2023, 22, 8, 'IT', 'Campania', 'Naples', 'EUR', 3190000, 10800, 'https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=1400&q=85'],
  ['calypso-20', 'Calypso', 'Riva', 'Rivale 56', 2022, 17, 6, 'ES', 'Balearic Islands', 'Palma de Mallorca', 'EUR', 1690000, 6900, 'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=1400&q=85'],
  ['thalassa-24', 'Thalassa', 'Princess', 'F75', 2024, 23, 8, 'GR', 'Attica', 'Athens', 'EUR', 2980000, 10200, 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1400&q=85'],
  ['bluewater-21', 'Bluewater', 'Hatteras', 'GT70', 2021, 21, 8, 'BS', 'New Providence', 'Nassau', 'BSD', 2380000, 9200, 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1400&q=85'],
  ['pearl-lagoon-22', 'Pearl Lagoon', 'Sunseeker', '76 Yacht', 2023, 23, 8, 'AE', 'Dubai', 'Dubai', 'AED', 12400000, 42000, 'https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?auto=format&fit=crop&w=1400&q=85'],
  ['tidal-23', 'Tidal', 'Riviera', '68 Sports Motor Yacht', 2022, 21, 8, 'AU', 'New South Wales', 'Sydney', 'AUD', 3850000, 13200, 'https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=1400&q=85'],
  ['southern-cross-20', 'Southern Cross', 'Fairline', 'Targa 65', 2021, 19, 6, 'NZ', 'Auckland', 'Auckland', 'NZD', 2780000, 9800, 'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=1400&q=85']
].map(([slug, name, make, model, year, lengthM, capacity, countryCode, region, city, currency, salePrice, rentalDaily, image]) => ({
  slug, name, make, model, year, lengthM, capacity, countryCode, region, city,
  description: 'Illustrative sample listing. Confirm the yacht’s specifications, price, location, and availability with the broker before making a booking or offer.',
  amenities: ['Air conditioning', 'Swim platform', 'Sun deck', 'Wi-Fi'],
  images: [image],
  salePrice,
  rentalDaily,
  saleEnabled: true,
  rentalEnabled: true,
  captainAvailable: true,
  captainDaily: 500,
  crewAvailable: true,
  crewDaily: 350,
  featured: ['maree-azure-elite', 'maree-blue-horizon'].includes(slug),
  currency
}));

sampleYachts.push(...additionalYachts);

export function seedYachts() {
  db.prepare(`
    UPDATE yachts
    SET featured = 1, updated_at = datetime('now')
    WHERE slug IN ('maree-azure-elite', 'maree-blue-horizon')
  `).run();

  db.prepare(`
    UPDATE yachts
    SET deleted = 1, published = 0, updated_at = datetime('now')
    WHERE slug IN ('azura-28', 'odyssey-32') AND deleted = 0
  `).run();

  const migrateSampleLocation = db.prepare(`
    UPDATE yachts SET country_code = ?, region = ?, city = ?, currency = ?
    WHERE slug = ? AND city = '' AND location = ?
  `);
  [
    ['US', 'Florida', 'Miami', 'USD', 'solenne-24', 'French Riviera'],
    ['GB', 'England', 'Southampton', 'GBP', 'cala-luna-18', 'Amalfi Coast'],
    ['US', 'Rhode Island', 'Newport', 'USD', 'azura-28', 'Balearic Islands'],
    ['US', 'Florida', 'Fort Lauderdale', 'USD', 'odyssey-32', 'Greek Islands'],
    ['GB', 'Dorset, England', 'Poole', 'GBP', 'vela-34', 'Balearic Islands']
  ].forEach((values) => migrateSampleLocation.run(...values));

  const insert = db.prepare(`
    INSERT OR IGNORE INTO yachts
      (slug, name, make, model, year, length_m, capacity, location, country_code, region, city, currency, description, amenities, images,
       sale_price_cents, rental_daily_cents, sale_enabled, rental_enabled, captain_available,
       crew_available, captain_daily_cents, crew_daily_cents, featured, published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const yacht of sampleYachts) {
    insert.run(
      yacht.slug, yacht.name, yacht.make, yacht.model, yacht.year, yacht.lengthM, yacht.capacity,
      `${yacht.city}, ${yacht.region}, ${yacht.countryCode === 'GB' ? 'United Kingdom' : 'United States'}`,
      yacht.countryCode, yacht.region, yacht.city, yacht.currency || (yacht.countryCode === 'GB' ? 'GBP' : 'USD'),
      yacht.description, JSON.stringify(yacht.amenities), JSON.stringify(yacht.images),
      yacht.salePrice * 100, yacht.rentalDaily * 100, Number(yacht.saleEnabled), Number(yacht.rentalEnabled),
      Number(Boolean(yacht.captainAvailable)), Number(Boolean(yacht.crewAvailable)), (yacht.captainDaily || 0) * 100,
      (yacht.crewDaily || 0) * 100, Number(yacht.featured)
    );
  }
}
