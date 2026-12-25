import { getContent, setContent } from './db.js';

const seed = {
  branding: {
    siteName: 'Marée Yachts',
    tagline: 'Find your time at sea.',
    supportEmail: 'hello@mareeyachts.com',
    supportPhone: '+1 (800) 555-0198',
    address: 'Worldwide · Private yacht advisory',
    primaryColor: '#977b50',
    footerNote: '© Marée Yachts. Considered service, unforgettable sea.'
  },
  nav: {
    links: [
      { label: 'Yachts', href: '/yachts' },
      { label: 'For sale', href: '/yachts' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' }
    ],
    ctaPrimary: 'Sign in',
    ctaSecondary: 'Create account'
  },
  hero: {
    eyebrow: 'Your next chapter starts at sea',
    heading: 'Find your time at sea.',
    subheading: 'Exceptional yachts for charter and for sale across the United States and United Kingdom, thoughtfully matched to the way you want to explore.',
    primaryCta: 'Explore yachts',
    secondaryCta: 'Our story',
    statLabels: ['For your next escape', 'Carefully considered', 'Here when you need us'],
    statValues: ['Charter', 'Yachts for sale', 'Personal service']
  },
  security: {
    heading: 'Considered service. Unforgettable sea.',
    intro: 'The best days on the water feel effortless. Our team helps you find the right yacht in the United States or United Kingdom and plan what comes next.',
    items: [
      { title: 'A considered collection', body: 'Yachts chosen for their quality, character, and care.' },
      { title: 'Guidance at every step', body: 'From your first question to the final handover, we help make the details clear.' }
    ]
  },
  features: {
    heading: 'Find the yacht that feels like yours.',
    intro: 'Choose your country, city, pace, destination, and the way you want to be out on the water.',
    items: [
      { title: 'Charter', body: 'An easy way to make the most of a day, a weekend, or a longer escape.' },
      { title: 'Purchase', body: 'A considered selection of yachts available to make your own.' },
      { title: 'Personal service', body: 'A real person to help with the questions and details that matter.' }
    ]
  },
  plans: {
    heading: 'A little more ocean, a lot more life.',
    intro: 'Explore yachts selected for memorable days and longer journeys.',
    cards: [
      { name: 'Day charter', price: 'At sea', period: 'your way', blurb: 'Find a yacht for the time you have.', perks: ['Flexible dates', 'Crew options'], featured: false },
      { name: 'Weekly escape', price: 'Beyond', period: 'the horizon', blurb: 'Make room for a longer journey.', perks: ['Thoughtful planning', 'Personal guidance'], featured: true },
      { name: 'Yacht ownership', price: 'Make it', period: 'your own', blurb: 'Find a yacht that feels right for you.', perks: ['Offers welcome', 'Guided handover'], featured: false }
    ]
  },
  testimonials: {
    heading: 'Little moments, lasting memories.',
    items: [
      { quote: 'A wonderful day on the water, with every detail taken care of.', name: 'Olivia R.', role: 'Charter guest' },
      { quote: 'Clear advice and a thoughtful process from our first call to handover.', name: 'Maya L.', role: 'Yacht owner' },
      { quote: 'The right yacht, the right crew, and a week we will remember for years.', name: 'Jordan P.', role: 'Charter guest' }
    ]
  },
  faq: {
    heading: 'Questions, answered.',
    items: [
      { q: 'How does a yacht rental request work?', a: 'Choose your dates, guest count, and any available crew options. We check confirmed bookings and show the rental estimate and configured deposit before you submit a request. Your dates are confirmed only after payment is manually verified.' },
      { q: 'When is a rental confirmed?', a: 'A rental is confirmed after an administrator manually verifies the required Bitcoin payment. A payment report alone does not confirm a booking.' },
      { q: 'What are the cancellation terms?', a: 'The cancellation terms shown with the booking are the terms to review with your booking specialist before payment. Any refund is arranged manually; this site does not process automatic refunds.' },
      { q: 'Can I make an offer on a yacht?', a: 'Yes. An offer is a request for discussion, not a completed sale or reservation. Our team will follow up about next steps.' },
      { q: 'How does Bitcoin payment work?', a: 'The site shows the configured Bitcoin mainnet address and payment amount. After you report payment, staff manually verify receipt. Confirm the receiving address with our team before sending; Bitcoin transfers are irreversible.' }
    ]
  },
  about: {
    heading: 'A little more ocean, a lot more life.',
    paragraphs: [
      'Marée Yachts brings together an exceptional collection of yachts for charter and for sale across the United States and United Kingdom. We believe finding the right yacht should feel personal, clear, and considered.',
      'Search by country, state or region, and city. Prices are listed in USD for the United States and GBP for the United Kingdom.'
    ],
    values: [
      { title: 'Considered quality', body: 'Yachts selected for their condition, character, and care.' },
      { title: 'A personal approach', body: 'Helpful guidance for charter guests, buyers, and owners.' }
    ]
  },
  contact: {
    heading: 'Your time at sea starts here.',
    intro: 'Questions about a yacht, a charter, or the buying process? Our team would love to help.',
    successMessage: 'Thank you for reaching out. Our team will be in touch soon.'
  }
};

export function seedContent(force = false) {
  const existingBrand = getContent('branding');
  const migratePlaceholder = existingBrand?.siteName === 'Your Company' || existingBrand?.siteName === 'Aurelia Gold';
  const existingNav = getContent('nav');
  const migrateNav = Array.isArray(existingNav?.links) && existingNav.links.some((link) => /type=(rental|sale)/.test(String(link.href)));
  const migrateBrand = existingBrand?.address === 'United States · United Kingdom';
  for (const [key, body] of Object.entries(seed)) {
    if (force || migratePlaceholder || migrateNav && key === 'nav' || migrateBrand && key === 'branding' || !getContent(key)) setContent(key, body);
  }
}
