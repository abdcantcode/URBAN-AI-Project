// All words on the site live here, taken from the URBAN AI site map (Draft 3).
// Edit copy here; no other file needs to change.

// Where every "Free AI Roadmap" button goes (the existing walk-through chat).
export const CHAT_URL = '/walk-through'

// Screen 05 shows sample cases until real client results are approved.
// Replace CASES below with real results, then set this to false.
export const PROOF_IS_SAMPLE = true

export const SCREENS = [
  {
    id: 'film', n: '00', label: 'Start',
    title: 'Your business, made intelligent.',
    sub: 'A company you can see through, in a city you can fly over.',
    cta: 'Get my free AI Roadmap',
    deep: {
      h: 'See the whole company.',
      body: [
        'A closed tower is how a company looks from the top chair: the outside, and the results, late.',
        'We make it clear. Every floor, every hand-off, every number, in one view.',
      ],
    },
  },
  {
    id: 'fly', n: '01', label: 'Step inside',
    title: 'Pick a company. Step inside.',
    sub: 'Point at any tower to see through it. Click, or keep scrolling, to go in.',
    subTouch: 'Tap any tower to go in, or keep scrolling.',
    deep: {
      h: 'We walk your floor.',
      body: [
        'We come to you.',
        'Half a day inside your business. We watch the calls, the chats, the paperwork and the hand-offs.',
      ],
    },
  },
  {
    id: 'map', n: '02', label: 'The map',
    title: 'We find what costs you.',
    sub: 'Every warm light is time or money leaving the business.',
    deep: {
      h: 'We map problems and goals.',
      body: ['Where you lose hours and dirhams today. Where you want the business to be in a year.'],
      listTitle: 'What we usually find',
      list: [
        'A quote that takes three days.',
        'An order typed into two systems.',
        'An invoice 38 days late.',
        'A report that takes a week.',
      ],
    },
  },
  {
    id: 'build', n: '03', label: 'The build',
    title: 'AI does the work.',
    sub: 'Drag between today and life with URBAN AI.',
    slider: true,
    deep: {
      h: 'We build the systems.',
      body: ['AI that does the work between the two. Set up on your tools, tested before it goes live.'],
      listTitle: 'How it is built',
      list: ['Your floor', 'Your data', 'The brain', 'The agents'],
    },
  },
  {
    id: 'see', n: '04', label: 'See it all',
    title: 'See every number, live.',
    sub: 'Cost, speed and money in, floor by floor. Figures shown are samples.',
    deep: {
      h: 'The whole company in one view.',
      body: [
        'You saw a closed tower turn clear. This is what you keep: each floor with the numbers you run it by, updated as the work happens.',
      ],
    },
  },
  {
    id: 'proof', n: '05', label: 'Proof',
    title: 'Real companies. Real numbers.',
    sub: '',
    cases: true,
    deep: {
      h: 'How we measure.',
      body: ['Every engagement starts with the numbers as they are today, so the change can be shown, not claimed.'],
    },
  },
  {
    id: 'stay', n: '06', label: 'We stay',
    title: 'We stay.',
    sub: 'We train your team and keep improving it every month.',
    deep: {
      h: 'After launch.',
      body: ['We train your team and keep improving it every month.'],
    },
  },
  {
    id: 'offer', n: '07', label: 'Free AI Roadmap',
    title: 'Your free AI Roadmap.',
    sub: 'We walk your floor. You leave with a plan you can act on tomorrow.',
    offer: true,
    deep: null,
  },
]

export const OFFER = {
  items: [
    'Half a day on your floor with our team',
    'A map of where your business loses time and money',
    'Your goals. The systems that reach them, ranked by payback.',
    'A written roadmap in 48 hours. You keep it.',
  ],
  price: 'Free',
  button: 'Start my free AI Roadmap',
  time: 'Takes about two minutes.',
  closing: 'Build what outlasts you.',
}

// SAMPLE figures. Replace with approved client results before launch.
export const CASES = [
  { who: 'Trading company', metric: 'Quote turnaround', from: '3 days', to: 'Same day' },
  { who: 'Real estate brokerage', metric: 'Reply to a new lead', from: '9 hours', to: '4 minutes' },
  { who: 'Logistics operator', metric: 'Days to get paid', from: '38', to: '21' },
]

// The four department floors inside the hero tower (screens 02 to 04).
// y = floor height in the 3D world. num = sample live number for screen 04.
export const FLOORS = [
  { name: 'Sales', y: 52, cost: 'A quote that takes three days.', fix: 'The quote goes out the same day.', num: { label: 'Quote time', from: 72, to: 6, unit: ' h' } },
  { name: 'Operations', y: 40, cost: 'An order typed into two systems.', fix: 'The order goes in once.', num: { label: 'Orders keyed twice', from: 100, to: 0, unit: '%' } },
  { name: 'Finance', y: 28, cost: 'An invoice 38 days late.', fix: 'The invoice gets paid.', num: { label: 'Days to get paid', from: 38, to: 21, unit: '' } },
  { name: 'Service', y: 16, cost: 'A report that takes a week.', fix: 'The report builds itself.', num: { label: 'Hours on the weekly report', from: 40, to: 1, unit: ' h' } },
]
