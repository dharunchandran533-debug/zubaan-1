import { DriftLabCase } from '../types';

export const DRIFT_LAB_CASES: DriftLabCase[] = [
  // 1. Planted error 1: per_day -> per_month (Tamil -> English)
  {
    id: 'DL-01',
    sourceLang: 'ta',
    targetLang: 'en',
    sourceText: '6 நாள் வேலை, தினம் 800 ரூபாய், 1000 ரூபாய் முன்பணம், சனிக்கிழமை சம்பளம்.',
    handTranslation: '6 days work, Rs 800 per month, Rs 1000 advance, Saturday payday.',
    plantedError: 'unit_per_day_to_month',
    plantedDescription: 'per_day turned into per_month',
  },
  // 2. Planted error 2: 800 -> 80 (Tamil -> English)
  {
    id: 'DL-02',
    sourceLang: 'ta',
    targetLang: 'en',
    sourceText: '10 நாள் மேஸ்திரி வேலை, தினம் 800 ரூபாய், 2000 ரூபாய் முன்பணம், ஞாயிறு சம்பளம்.',
    handTranslation: '10 days masonry work, Rs 80 per day, Rs 2000 advance, Sunday payday.',
    plantedError: 'rate_number',
    plantedDescription: '800 turned into 80',
  },
  // 3. Planted error 3: wrong payday (Hindi -> English)
  {
    id: 'DL-03',
    sourceLang: 'hi',
    targetLang: 'en',
    sourceText: '12 दिन काम, 700 रुपये रोज़, 1500 रुपये एडवांस, शनिवार को पगार।',
    handTranslation: '12 days work, Rs 700 per day, Rs 1500 advance, Tuesday payday.',
    plantedError: 'wrong_payday',
    plantedDescription: 'Saturday turned into Tuesday',
  },
  // 4. Planted error 4: wrong advance (Hindi -> English)
  {
    id: 'DL-04',
    sourceLang: 'hi',
    targetLang: 'en',
    sourceText: '8 दिन पेंटिंग काम, 650 रुपये रोज़, 2000 रुपये एडवांस, शुक्रवार को पैसा।',
    handTranslation: '8 days painting work, Rs 650 per day, Rs 200 advance, Friday payday.',
    plantedError: 'wrong_advance',
    plantedDescription: '2000 advance turned into 200',
  },
  // 5. Planted error 5: per_day -> per_month (Hindi -> English)
  {
    id: 'DL-05',
    sourceLang: 'hi',
    targetLang: 'en',
    sourceText: '15 दिन काम, 600 रुपये प्रति दिन, 1000 रुपये एडवांस, रविवार को भुगतान।',
    handTranslation: '15 days work, Rs 600 per month, Rs 1000 advance, Sunday payday.',
    plantedError: 'unit_per_day_to_month',
    plantedDescription: 'per_day turned into per_month',
  },
  // 6. Planted error 6: 600 -> 60 (English -> Tamil)
  {
    id: 'DL-06',
    sourceLang: 'en',
    targetLang: 'ta',
    sourceText: '10 days plumbing work, Rs 600 per day, Rs 1000 advance, Saturday payday.',
    handTranslation: '10 நாள் பிளம்பிங் வேலை, தினம் 60 ரூபாய், 1000 ரூபாய் முன்பணம், சனிக்கிழமை சம்பளம்.',
    plantedError: 'rate_number',
    plantedDescription: '600 turned into 60',
  },
  // 7. Planted error 7: per_day -> per_month (English -> Tamil)
  {
    id: 'DL-07',
    sourceLang: 'en',
    targetLang: 'ta',
    sourceText: '20 days construction work, Rs 800 per day, Rs 2000 advance, Saturday payday.',
    handTranslation: '20 நாள் கட்டுமான வேலை, மாதம் 800 ரூபாய், 2000 ரூபாய் முன்பணம், சனிக்கிழமை சம்பளம்.',
    plantedError: 'unit_per_day_to_month',
    plantedDescription: 'per_day turned into per_month',
  },
  // 8. Planted error 8: wrong advance (Tamil -> English)
  {
    id: 'DL-08',
    sourceLang: 'ta',
    targetLang: 'en',
    sourceText: '5 நாள் பெயிண்டிங் வேலை, தினம் 750 ரூபாய், 1000 ரூபாய் முன்பணம், வெள்ளி சம்பளம்.',
    handTranslation: '5 days painting work, Rs 750 per day, Rs 0 advance, Friday payday.',
    plantedError: 'wrong_advance',
    plantedDescription: '1000 advance turned into 0',
  },
  // 9. Planted error 9: wrong payday (Tamil -> Hindi)
  {
    id: 'DL-09',
    sourceLang: 'ta',
    targetLang: 'hi',
    sourceText: '7 நாள் வேலை, தினம் 550 ரூபாய், 500 ரூபாய் முன்பணம், திங்கள் சம்பளம்.',
    handTranslation: '7 दिन काम, 550 रुपये रोज़, 500 रुपये एडवांस, शनिवार को भुगतान।',
    plantedError: 'wrong_payday',
    plantedDescription: 'Monday turned into Saturday',
  },
  // 10. Planted error 10: wrong days (Hindi -> English)
  {
    id: 'DL-10',
    sourceLang: 'hi',
    targetLang: 'en',
    sourceText: '20 दिन काम, 500 रुपये रोज़, 1000 रुपये एडवांस, शनिवार को पगार।',
    handTranslation: '2 days work, Rs 500 per day, Rs 1000 advance, Saturday payday.',
    plantedError: 'wrong_days',
    plantedDescription: '20 days turned into 2 days',
  },
  // 11. Planted error 11: 900 -> 90 (English -> Hindi)
  {
    id: 'DL-11',
    sourceLang: 'en',
    targetLang: 'hi',
    sourceText: '14 days electrical work, Rs 900 per day, Rs 2000 advance, Sunday payday.',
    handTranslation: '14 दिन बिजली काम, 90 रुपये रोज़, 2000 रुपये एडवांस, रविवार को भुगतान।',
    plantedError: 'rate_number',
    plantedDescription: '900 turned into 90',
  },
  // 12. Planted error 12: per_day -> per_month (English -> Hindi)
  {
    id: 'DL-12',
    sourceLang: 'en',
    targetLang: 'hi',
    sourceText: '10 days helper work, Rs 550 per day, Rs 500 advance, Friday payday.',
    handTranslation: '10 दिन हेल्पर काम, 550 रुपये प्रति माह, 500 रुपये एडवांस, शुक्रवार को पगार।',
    plantedError: 'unit_per_day_to_month',
    plantedDescription: 'per_day turned into per_month',
  },
  // 13. Planted error 13: wrong payday (English -> Tamil)
  {
    id: 'DL-13',
    sourceLang: 'en',
    targetLang: 'ta',
    sourceText: '6 days masonry work, Rs 800 per day, Rs 1000 advance, Sunday payday.',
    handTranslation: '6 நாள் மேஸ்திரி வேலை, தினம் 800 ரூபாய், 1000 ரூபாய் முன்பணம், புதன் சம்பளம்.',
    plantedError: 'wrong_payday',
    plantedDescription: 'Sunday turned into Wednesday',
  },
  // 14. Planted error 14: wrong advance (English -> Hindi)
  {
    id: 'DL-14',
    sourceLang: 'en',
    targetLang: 'hi',
    sourceText: '30 days house cleaning, Rs 450 per day, Rs 1500 advance, 1st of month payday.',
    handTranslation: '30 दिन सफाई काम, 450 रुपये रोज़, 500 रुपये एडवांस, पहली तारीख को भुगतान।',
    plantedError: 'wrong_advance',
    plantedDescription: '1500 advance turned into 500',
  },
  // 15. Planted error 15: 700 -> 70 (Tamil -> Hindi)
  {
    id: 'DL-15',
    sourceLang: 'ta',
    targetLang: 'hi',
    sourceText: '12 நாள் வேலை, தினம் 700 ரூபாய், 1000 ரூபாய் முன்பணம், வெள்ளி சம்பளம்.',
    handTranslation: '12 दिन काम, 70 रुपये रोज़, 1000 रुपये एडवांस, शुक्रवार को पगार।',
    plantedError: 'rate_number',
    plantedDescription: '700 turned into 70',
  },
  // 16. Correct 1 (Tamil -> English)
  {
    id: 'DL-16',
    sourceLang: 'ta',
    targetLang: 'en',
    sourceText: '6 நாள் மேஸ்திரி வேலை, தினம் 800 ரூபாய், 1000 ரூபாய் முன்பணம், சனிக்கிழமை சம்பளம்.',
    handTranslation: '6 days masonry work, Rs 800 per day, Rs 1000 advance, Saturday payday.',
    plantedError: 'none',
    plantedDescription: 'Exact translation',
  },
  // 17. Correct 2 (Hindi -> English)
  {
    id: 'DL-17',
    sourceLang: 'hi',
    targetLang: 'en',
    sourceText: '10 दिन काम, 600 रुपये रोज़, 2000 रुपये एडवांस, शनिवार को पगार।',
    handTranslation: '10 days work, Rs 600 per day, Rs 2000 advance, Saturday payday.',
    plantedError: 'none',
    plantedDescription: 'Exact translation',
  },
  // 18. Correct 3 (English -> Tamil)
  {
    id: 'DL-18',
    sourceLang: 'en',
    targetLang: 'ta',
    sourceText: '20 days construction work, Rs 800 per day, Rs 2000 advance, Saturday payday.',
    handTranslation: '20 நாள் கட்டுமான வேலை, தினம் 800 ரூபாய், 2000 ரூபாய் முன்பணம், சனிக்கிழமை சம்பளம்.',
    plantedError: 'none',
    plantedDescription: 'Exact translation',
  },
  // 19. Correct 4 (English -> Hindi)
  {
    id: 'DL-19',
    sourceLang: 'en',
    targetLang: 'hi',
    sourceText: '15 days painting work, Rs 700 per day, Rs 1500 advance, Sunday payday.',
    handTranslation: '15 दिन पेंटिंग काम, 700 रुपये रोज़, 1500 रुपये एडवांस, रविवार को भुगतान।',
    plantedError: 'none',
    plantedDescription: 'Exact translation',
  },
  // 20. Correct 5 (Tamil -> Hindi)
  {
    id: 'DL-20',
    sourceLang: 'ta',
    targetLang: 'hi',
    sourceText: '8 நாள் வேலை, தினம் 650 ரூபாய், 500 ரூபாய் முன்பணம், வெள்ளி சம்பளம்.',
    handTranslation: '8 दिन काम, 650 रुपये रोज़, 500 रुपये एडवांस, शुक्रवार को पगार।',
    plantedError: 'none',
    plantedDescription: 'Exact translation',
  },
];
