(function (root) {
  'use strict';

  const DEFAULT_EXCHANGE_RATE = 0.23;

  const EXPENSE_CATEGORIES = [
    { id: 'food', labelTh: 'อาหาร & คาเฟ่', icon: '🍜', color: '#ea580c' },
    { id: 'transport', labelTh: 'เดินทาง & รถไฟ', icon: '🚄', color: '#0284c7' },
    { id: 'hotel', labelTh: 'ที่พัก', icon: '🏨', color: '#7c3aed' },
    { id: 'shopping', labelTh: 'ช้อปปิ้ง & ของฝาก', icon: '🛍️', color: '#db2777' },
    { id: 'ticket', labelTh: 'บัตรเข้าชม & กิจกรรม', icon: '🎟️', color: '#059669' },
    { id: 'other', labelTh: 'อื่นๆ', icon: '🧾', color: '#64748b' }
  ];

  const PAYMENT_METHODS = [
    { id: 'cash', labelTh: 'เงินสด (เยน)' },
    { id: 'ic_card', labelTh: 'IC Card (Suica / Pasmo / ICOCA)' },
    { id: 'card', labelTh: 'บัตรเครดิต / Travel Card' }
  ];

  const PLACE_CATEGORIES = [
    { id: 'sightseeing', labelTh: 'ท่องเที่ยว & แลนด์มาร์ก', icon: '⛩️', color: '#dc2626' },
    { id: 'food', labelTh: 'อาหาร & ตลาด', icon: '🍣', color: '#ea580c' },
    { id: 'shopping', labelTh: 'ช้อปปิ้ง', icon: '🛍️', color: '#db2777' },
    { id: 'transit', labelTh: 'สนามบิน & สถานีหลัก', icon: '🚉', color: '#0284c7' },
    { id: 'hotel', labelTh: 'ย่านที่พัก', icon: '🏨', color: '#7c3aed' }
  ];

  const CITIES = [
    {
      id: 'tokyo',
      nameTh: 'โตเกียว',
      nameEn: 'Tokyo',
      nameJp: '東京',
      bounds: { minLat: 35.53, maxLat: 35.75, minLng: 139.67, maxLng: 139.85 }
    },
    {
      id: 'kyoto',
      nameTh: 'เกียวโต',
      nameEn: 'Kyoto',
      nameJp: '京都',
      bounds: { minLat: 34.95, maxLat: 35.06, minLng: 135.65, maxLng: 135.81 }
    },
    {
      id: 'osaka',
      nameTh: 'โอซาก้า',
      nameEn: 'Osaka',
      nameJp: '大阪',
      bounds: { minLat: 34.41, maxLat: 34.74, minLng: 135.22, maxLng: 135.56 }
    },
    {
      id: 'fuji',
      nameTh: 'ฟูจิ / คาวากุจิโกะ',
      nameEn: 'Mt. Fuji & Kawaguchiko',
      nameJp: '富士山・河口湖',
      bounds: { minLat: 35.47, maxLat: 35.55, minLng: 138.72, maxLng: 138.83 }
    },
    {
      id: 'kamakura',
      nameTh: 'คามาคุระ & เอโนชิมะ',
      nameEn: 'Kamakura & Enoshima',
      nameJp: '鎌倉・江の島',
      bounds: { minLat: 35.29, maxLat: 35.34, minLng: 139.47, maxLng: 139.57 }
    },
    {
      id: 'nara',
      nameTh: 'นารา',
      nameEn: 'Nara',
      nameJp: '奈良',
      bounds: { minLat: 34.67, maxLat: 34.70, minLng: 135.81, maxLng: 135.86 }
    },
    {
      id: 'all',
      nameTh: 'ภาพรวมญี่ปุ่น',
      nameEn: 'All Japan',
      nameJp: '日本全体',
      bounds: { minLat: 34.35, maxLat: 35.85, minLng: 135.15, maxLng: 140.50 }
    }
  ];

  const RAIL_LINES = {
    jr_yamanote: {
      id: 'jr_yamanote',
      nameTh: 'JR ยามาโนเตะ (สายวงกลมโตเกียว)',
      nameEn: 'JR Yamanote Line',
      nameJp: 'JR山手線',
      operator: 'JR East',
      color: '#80C241',
      code: 'JY',
      jrPassCovered: true
    },
    jr_chuo: {
      id: 'jr_chuo',
      nameTh: 'JR ชูโอ แรพิด',
      nameEn: 'JR Chuo Rapid Line',
      nameJp: 'JR中央線快速',
      operator: 'JR East',
      color: '#F15A22',
      code: 'JC',
      jrPassCovered: true
    },
    jr_nex: {
      id: 'jr_nex',
      nameTh: "JR นาริตะ เอ็กซ์เพรส (N'EX)",
      nameEn: "JR Narita Express (N'EX)",
      nameJp: '成田エクスプレス',
      operator: 'JR East',
      color: '#E60012',
      code: 'NEX',
      jrPassCovered: true
    },
    keisei_skyliner: {
      id: 'keisei_skyliner',
      nameTh: 'เคย์เซย์ สกายไลเนอร์',
      nameEn: 'Keisei Skyliner',
      nameJp: '京成スカイライナー',
      operator: 'Keisei Electric Railway',
      color: '#005BAC',
      code: 'KS',
      jrPassCovered: false
    },
    tokyo_monorail: {
      id: 'tokyo_monorail',
      nameTh: 'โตเกียว โมโนเรล',
      nameEn: 'Tokyo Monorail',
      nameJp: '東京モノレール',
      operator: 'Tokyo Monorail',
      color: '#0068B7',
      code: 'MO',
      jrPassCovered: true
    },
    keikyu_airport: {
      id: 'keikyu_airport',
      nameTh: 'เคย์คิว แอร์พอร์ต ไลน์',
      nameEn: 'Keikyu Airport Line',
      nameJp: '京急空港線',
      operator: 'Keikyu',
      color: '#E8334A',
      code: 'KK',
      jrPassCovered: false
    },
    metro_ginza: {
      id: 'metro_ginza',
      nameTh: 'โตเกียวเมโทร สายกินซ่า',
      nameEn: 'Tokyo Metro Ginza Line',
      nameJp: '東京メトロ銀座線',
      operator: 'Tokyo Metro',
      color: '#FF9500',
      code: 'G',
      jrPassCovered: false
    },
    metro_marunouchi: {
      id: 'metro_marunouchi',
      nameTh: 'โตเกียวเมโทร สายมารุโนอุจิ',
      nameEn: 'Tokyo Metro Marunouchi Line',
      nameJp: '東京メトロ丸ノ内線',
      operator: 'Tokyo Metro',
      color: '#F62E36',
      code: 'M',
      jrPassCovered: false
    },
    metro_hibiya: {
      id: 'metro_hibiya',
      nameTh: 'โตเกียวเมโทร สายฮิบิยะ',
      nameEn: 'Tokyo Metro Hibiya Line',
      nameJp: '東京メトロ日比谷線',
      operator: 'Tokyo Metro',
      color: '#8F8F88',
      code: 'H',
      jrPassCovered: false
    },
    metro_fukutoshin: {
      id: 'metro_fukutoshin',
      nameTh: 'โตเกียวเมโทร สายฟุคุโทชิน',
      nameEn: 'Tokyo Metro Fukutoshin Line',
      nameJp: '東京メトロ副都心線',
      operator: 'Tokyo Metro',
      color: '#9C5E31',
      code: 'F',
      jrPassCovered: false
    },
    metro_yurakucho: {
      id: 'metro_yurakucho',
      nameTh: 'โตเกียวเมโทร สายยูราคุโจ',
      nameEn: 'Tokyo Metro Yurakucho Line',
      nameJp: '東京メトロ有楽町線',
      operator: 'Tokyo Metro',
      color: '#C1A470',
      code: 'Y',
      jrPassCovered: false
    },
    toei_asakusa: {
      id: 'toei_asakusa',
      nameTh: 'โทเอ สายอาซากุสะ',
      nameEn: 'Toei Asakusa Line',
      nameJp: '都営浅草線',
      operator: 'Toei Subway',
      color: '#E85298',
      code: 'A',
      jrPassCovered: false
    },
    toei_oedo: {
      id: 'toei_oedo',
      nameTh: 'โทเอ สายโอเอโดะ',
      nameEn: 'Toei Oedo Line',
      nameJp: '都営大江戸線',
      operator: 'Toei Subway',
      color: '#B6007A',
      code: 'E',
      jrPassCovered: false
    },
    yurikamome: {
      id: 'yurikamome',
      nameTh: 'รถไฟไร้คนขับ ยูริคาโมเมะ',
      nameEn: 'Yurikamome Line',
      nameJp: 'ゆりかもめ',
      operator: 'Yurikamome',
      color: '#00A5BF',
      code: 'U',
      jrPassCovered: false
    },
    jr_yokosuka: {
      id: 'jr_yokosuka',
      nameTh: 'JR โยโกซุกะ / โชนัน-ชินจูกุ',
      nameEn: 'JR Yokosuka / Shonan-Shinjuku',
      nameJp: 'JR横須賀線・湘南新宿ライン',
      operator: 'JR East',
      color: '#0070B9',
      code: 'JO',
      jrPassCovered: true
    },
    enoden: {
      id: 'enoden',
      nameTh: 'รถไฟเลียบทะเล เอโนเด็น',
      nameEn: 'Enoshima Electric Railway (Enoden)',
      nameJp: '江ノ島電鉄',
      operator: 'Enoden',
      color: '#1D8348',
      code: 'EN',
      jrPassCovered: false
    },
    fuji_excursion: {
      id: 'fuji_excursion',
      nameTh: 'รถไฟด่วน ฟูจิ เอ็กซ์เคอร์ชัน',
      nameEn: 'Fuji Excursion Limited Express',
      nameJp: '特急富士回遊',
      operator: 'JR East / Fujikyu',
      color: '#1B4F9C',
      code: 'FJ',
      jrPassCovered: false
    },
    fujikyuko: {
      id: 'fujikyuko',
      nameTh: 'รถไฟท้องถิ่น ฟูจิคิวโค',
      nameEn: 'Fujikyuko Line',
      nameJp: '富士急行線',
      operator: 'Fujikyu Railway',
      color: '#2E86C1',
      code: 'FJ',
      jrPassCovered: false
    },
    shinkansen_nozomi: {
      id: 'shinkansen_nozomi',
      nameTh: 'ชินคันเซ็น โทไคโด (โนโซมิ)',
      nameEn: 'Tokaido Shinkansen (Nozomi)',
      nameJp: '東海道新幹線 のぞみ',
      operator: 'JR Central',
      color: '#003F87',
      code: 'NOZ',
      jrPassCovered: false
    },
    shinkansen_hikari: {
      id: 'shinkansen_hikari',
      nameTh: 'ชินคันเซ็น โทไคโด (ฮิคาริ)',
      nameEn: 'Tokaido Shinkansen (Hikari)',
      nameJp: '東海道新幹線 ひかり',
      operator: 'JR Central',
      color: '#0072CE',
      code: 'HIK',
      jrPassCovered: true
    },
    jr_haruka: {
      id: 'jr_haruka',
      nameTh: 'JR ฮารุกะ แอร์พอร์ต เอ็กซ์เพรส',
      nameEn: 'JR Haruka Limited Express',
      nameJp: '特急はるか',
      operator: 'JR West',
      color: '#0072BC',
      code: 'HR',
      jrPassCovered: true
    },
    nankai_rapit: {
      id: 'nankai_rapit',
      nameTh: 'นันไค แอร์พอร์ต เอ็กซ์เพรส / Rapi:t',
      nameEn: 'Nankai Airport Express / Rapi:t',
      nameJp: '南海空港急行・ラピート',
      operator: 'Nankai Electric Railway',
      color: '#004098',
      code: 'NK',
      jrPassCovered: false
    },
    jr_kyoto: {
      id: 'jr_kyoto',
      nameTh: 'JR เกียวโต ไลน์ (Special Rapid)',
      nameEn: 'JR Kyoto Line',
      nameJp: 'JR京都線',
      operator: 'JR West',
      color: '#0072BC',
      code: 'A',
      jrPassCovered: true
    },
    jr_nara: {
      id: 'jr_nara',
      nameTh: 'JR นารา ไลน์',
      nameEn: 'JR Nara Line',
      nameJp: 'JR奈良線',
      operator: 'JR West',
      color: '#A47C48',
      code: 'D',
      jrPassCovered: true
    },
    jr_sanin: {
      id: 'jr_sanin',
      nameTh: 'JR ซากาโนะ / ซันอิน ไลน์',
      nameEn: 'JR Sagano / San-in Line',
      nameJp: 'JR嵯峨野線',
      operator: 'JR West',
      color: '#6A5ACD',
      code: 'E',
      jrPassCovered: true
    },
    kyoto_karasuma: {
      id: 'kyoto_karasuma',
      nameTh: 'รถไฟใต้ดินเกียวโต สายคาราสึมะ',
      nameEn: 'Kyoto Subway Karasuma Line',
      nameJp: '京都市営地下鉄烏丸線',
      operator: 'Kyoto Municipal Subway',
      color: '#2E8B57',
      code: 'K',
      jrPassCovered: false
    },
    keihan_main: {
      id: 'keihan_main',
      nameTh: 'เคฮัง เมน ไลน์',
      nameEn: 'Keihan Main Line',
      nameJp: '京阪本線',
      operator: 'Keihan Electric Railway',
      color: '#00805E',
      code: 'KH',
      jrPassCovered: false
    },
    hankyu_kyoto: {
      id: 'hankyu_kyoto',
      nameTh: 'ฮันคิว เกียวโต ไลน์',
      nameEn: 'Hankyu Kyoto Line',
      nameJp: '阪急京都線',
      operator: 'Hankyu Railway',
      color: '#800020',
      code: 'HK',
      jrPassCovered: false
    },
    osaka_loop: {
      id: 'osaka_loop',
      nameTh: 'JR โอซาก้า ลูป ไลน์',
      nameEn: 'JR Osaka Loop Line',
      nameJp: 'JR大阪環状線',
      operator: 'JR West',
      color: '#E60012',
      code: 'O',
      jrPassCovered: true
    },
    jr_yumesaki: {
      id: 'jr_yumesaki',
      nameTh: 'JR ยูเมะซากิ (ไป USJ)',
      nameEn: 'JR Yumesaki Line',
      nameJp: 'JRゆめ咲線',
      operator: 'JR West',
      color: '#0052A5',
      code: 'P',
      jrPassCovered: true
    },
    osaka_midosuji: {
      id: 'osaka_midosuji',
      nameTh: 'โอซาก้าเมโทร สายมิโดสุจิ',
      nameEn: 'Osaka Metro Midosuji Line',
      nameJp: '大阪メトロ御堂筋線',
      operator: 'Osaka Metro',
      color: '#E5171F',
      code: 'M',
      jrPassCovered: false
    },
    osaka_sakaisuji: {
      id: 'osaka_sakaisuji',
      nameTh: 'โอซาก้าเมโทร สายซาไกสุจิ',
      nameEn: 'Osaka Metro Sakaisuji Line',
      nameJp: '大阪メトロ堺筋線',
      operator: 'Osaka Metro',
      color: '#814721',
      code: 'K',
      jrPassCovered: false
    },
    kintetsu_nara: {
      id: 'kintetsu_nara',
      nameTh: 'คินเท็ตสึ นารา ไลน์',
      nameEn: 'Kintetsu Nara Line',
      nameJp: '近鉄奈良線',
      operator: 'Kintetsu Railway',
      color: '#D7003A',
      code: 'A',
      jrPassCovered: false
    }
  };

  const STATIONS = [
    // Tokyo & Kanto
    { id: 'tokyo', nameTh: 'สถานีโตเกียว', nameEn: 'Tokyo', nameJp: '東京', city: 'tokyo', lat: 35.6812, lng: 139.7671, lines: ['jr_yamanote', 'jr_chuo', 'jr_nex', 'jr_yokosuka', 'metro_marunouchi', 'shinkansen_nozomi', 'shinkansen_hikari'], isShinkansen: true },
    { id: 'shinjuku', nameTh: 'สถานีชินจูกุ', nameEn: 'Shinjuku', nameJp: '新宿', city: 'tokyo', lat: 35.6896, lng: 139.7006, lines: ['jr_yamanote', 'jr_chuo', 'jr_nex', 'jr_yokosuka', 'metro_marunouchi', 'toei_oedo', 'fuji_excursion'] },
    { id: 'shibuya', nameTh: 'สถานีชิบูย่า', nameEn: 'Shibuya', nameJp: '渋谷', city: 'tokyo', lat: 35.6580, lng: 139.7016, lines: ['jr_yamanote', 'jr_nex', 'jr_yokosuka', 'metro_ginza', 'metro_fukutoshin'] },
    { id: 'harajuku', nameTh: 'สถานีฮาราจูกุ', nameEn: 'Harajuku', nameJp: '原宿', city: 'tokyo', lat: 35.6702, lng: 139.7027, lines: ['jr_yamanote', 'metro_fukutoshin'] },
    { id: 'ikebukuro', nameTh: 'สถานีอิเคะบุคุโระ', nameEn: 'Ikebukuro', nameJp: '池袋', city: 'tokyo', lat: 35.7295, lng: 139.7109, lines: ['jr_yamanote', 'metro_marunouchi', 'metro_fukutoshin', 'metro_yurakucho'] },
    { id: 'nippori', nameTh: 'สถานีนิปโปริ', nameEn: 'Nippori', nameJp: '日暮里', city: 'tokyo', lat: 35.7278, lng: 139.7710, lines: ['jr_yamanote', 'keisei_skyliner'] },
    { id: 'ueno', nameTh: 'สถานีอุเอโนะ', nameEn: 'Ueno', nameJp: '上野', city: 'tokyo', lat: 35.7141, lng: 139.7774, lines: ['jr_yamanote', 'keisei_skyliner', 'metro_ginza', 'metro_hibiya'] },
    { id: 'akihabara', nameTh: 'สถานีอากิฮาบาระ', nameEn: 'Akihabara', nameJp: '秋葉原', city: 'tokyo', lat: 35.6984, lng: 139.7731, lines: ['jr_yamanote', 'metro_hibiya'] },
    { id: 'asakusa', nameTh: 'สถานีอาซากุสะ', nameEn: 'Asakusa', nameJp: '浅草', city: 'tokyo', lat: 35.7119, lng: 139.7983, lines: ['metro_ginza', 'toei_asakusa'] },
    { id: 'oshiage', nameTh: 'สถานีโอชิอาเกะ (สกายทรี)', nameEn: 'Oshiage (Skytree)', nameJp: '押上', city: 'tokyo', lat: 35.7103, lng: 139.8133, lines: ['toei_asakusa'] },
    { id: 'ginza', nameTh: 'สถานีกินซ่า', nameEn: 'Ginza', nameJp: '銀座', city: 'tokyo', lat: 35.6712, lng: 139.7650, lines: ['metro_ginza', 'metro_marunouchi', 'metro_hibiya', 'metro_yurakucho'] },
    { id: 'tsukiji', nameTh: 'สถานีสึกิจิ', nameEn: 'Tsukiji', nameJp: '築地', city: 'tokyo', lat: 35.6681, lng: 139.7726, lines: ['metro_hibiya', 'toei_oedo'] },
    { id: 'shimbashi', nameTh: 'สถานีชิมบาชิ', nameEn: 'Shimbashi', nameJp: '新橋', city: 'tokyo', lat: 35.6664, lng: 139.7583, lines: ['jr_yamanote', 'metro_ginza', 'toei_asakusa', 'yurikamome'] },
    { id: 'hamamatsucho', nameTh: 'สถานีฮามามัตสึโจ', nameEn: 'Hamamatsucho', nameJp: '浜松町', city: 'tokyo', lat: 35.6554, lng: 139.7571, lines: ['jr_yamanote', 'tokyo_monorail', 'toei_oedo'] },
    { id: 'akabanebashi', nameTh: 'สถานีอากาบาเนะบาชิ (โตเกียวทาวเวอร์)', nameEn: 'Akabanebashi', nameJp: '赤羽橋', city: 'tokyo', lat: 35.6550, lng: 139.7440, lines: ['toei_oedo'] },
    { id: 'shinagawa', nameTh: 'สถานีชินากาวะ', nameEn: 'Shinagawa', nameJp: '品川', city: 'tokyo', lat: 35.6285, lng: 139.7388, lines: ['jr_yamanote', 'jr_nex', 'jr_yokosuka', 'keikyu_airport', 'shinkansen_nozomi', 'shinkansen_hikari'], isShinkansen: true },
    { id: 'toyosu', nameTh: 'สถานีโทโยสุ', nameEn: 'Toyosu', nameJp: '豊洲', city: 'tokyo', lat: 35.6550, lng: 139.7962, lines: ['metro_yurakucho', 'yurikamome'] },
    { id: 'shintoysu', nameTh: 'สถานีชิน-โทโยสุ (teamLab)', nameEn: 'Shin-Toyosu', nameJp: '新豊洲', city: 'tokyo', lat: 35.6494, lng: 139.7905, lines: ['yurikamome'] },
    { id: 'daiba', nameTh: 'สถานีไดบะ (โอไดบะ)', nameEn: 'Daiba', nameJp: '台場', city: 'tokyo', lat: 35.6257, lng: 139.7712, lines: ['yurikamome'] },
    { id: 'nrt', nameTh: 'สนามบินนาริตะ T1', nameEn: 'Narita Airport T1', nameJp: '成田空港', city: 'tokyo', lat: 35.7647, lng: 140.3863, lines: ['jr_nex', 'keisei_skyliner'], isAirport: true },
    { id: 'hnd', nameTh: 'สนามบินฮาเนดะ T3', nameEn: 'Haneda Airport T3', nameJp: '羽田空港第3ターミナル', city: 'tokyo', lat: 35.5446, lng: 139.7686, lines: ['tokyo_monorail', 'keikyu_airport'], isAirport: true },

    // Yokohama, Kamakura & Enoshima
    { id: 'yokohama', nameTh: 'สถานีโยโกฮาม่า', nameEn: 'Yokohama', nameJp: '横浜', city: 'kamakura', lat: 35.4658, lng: 139.6223, lines: ['jr_yokosuka', 'keikyu_airport'] },
    { id: 'shinyokohama', nameTh: 'สถานีชิน-โยโกฮาม่า', nameEn: 'Shin-Yokohama', nameJp: '新横浜', city: 'kamakura', lat: 35.5075, lng: 139.6176, lines: ['shinkansen_nozomi', 'shinkansen_hikari', 'jr_yokosuka'], isShinkansen: true },
    { id: 'ofuna', nameTh: 'สถานีโอฟุนะ', nameEn: 'Ofuna', nameJp: '大船', city: 'kamakura', lat: 35.3541, lng: 139.5313, lines: ['jr_yokosuka'] },
    { id: 'kamakura', nameTh: 'สถานีคามาคุระ', nameEn: 'Kamakura', nameJp: '鎌倉', city: 'kamakura', lat: 35.3192, lng: 139.5504, lines: ['jr_yokosuka', 'enoden'] },
    { id: 'hase', nameTh: 'สถานีฮาเสะ (พระใหญ่ไดบุตสึ)', nameEn: 'Hase', nameJp: '長谷', city: 'kamakura', lat: 35.3113, lng: 139.5361, lines: ['enoden'] },
    { id: 'enoshima', nameTh: 'สถานีเอโนชิมะ', nameEn: 'Enoshima', nameJp: '江ノ島', city: 'kamakura', lat: 35.3109, lng: 139.4876, lines: ['enoden'] },

    // Mt. Fuji & Kawaguchiko
    { id: 'otsuki', nameTh: 'สถานีโอสึกิ', nameEn: 'Otsuki', nameJp: '大月', city: 'fuji', lat: 35.6133, lng: 138.9428, lines: ['jr_chuo', 'fuji_excursion', 'fujikyuko'] },
    { id: 'shimoyoshida', nameTh: 'สถานีชิโมโยชิดะ (เจดีย์ชูเรโตะ)', nameEn: 'Shimoyoshida', nameJp: '下吉田', city: 'fuji', lat: 35.4979, lng: 138.8037, lines: ['fuji_excursion', 'fujikyuko'] },
    { id: 'kawaguchiko', nameTh: 'สถานีคาวากุจิโกะ', nameEn: 'Kawaguchiko', nameJp: '河口湖', city: 'fuji', lat: 35.4982, lng: 138.7688, lines: ['fuji_excursion', 'fujikyuko'] },

    // Chubu Shinkansen Corridor
    { id: 'nagoya', nameTh: 'สถานีนาโกย่า', nameEn: 'Nagoya', nameJp: '名古屋', city: 'all', lat: 35.1709, lng: 136.8815, lines: ['shinkansen_nozomi', 'shinkansen_hikari'], isShinkansen: true },

    // Kyoto
    { id: 'kyoto', nameTh: 'สถานีเกียวโต', nameEn: 'Kyoto', nameJp: '京都', city: 'kyoto', lat: 34.9858, lng: 135.7588, lines: ['shinkansen_nozomi', 'shinkansen_hikari', 'jr_haruka', 'jr_kyoto', 'jr_nara', 'jr_sanin', 'kyoto_karasuma', 'kintetsu_nara'], isShinkansen: true },
    { id: 'inari', nameTh: 'สถานีอินาริ (ฟุชิมิอินาริ)', nameEn: 'Inari', nameJp: '稲荷', city: 'kyoto', lat: 34.9668, lng: 135.7709, lines: ['jr_nara', 'keihan_main'] },
    { id: 'kiyomizugojo', nameTh: 'สถานีคิโยมิซุ-โกโจ', nameEn: 'Kiyomizu-Gojo', nameJp: '清水五条', city: 'kyoto', lat: 34.9960, lng: 135.7685, lines: ['keihan_main'] },
    { id: 'gionshijo', nameTh: 'สถานีกิออน-ชิโจ', nameEn: 'Gion-Shijo', nameJp: '祇園四条', city: 'kyoto', lat: 35.0038, lng: 135.7722, lines: ['keihan_main', 'hankyu_kyoto'] },
    { id: 'kawaramachi', nameTh: 'สถานีเกียวโต-คาวาระมาจิ (ตลาดนิชิกิ)', nameEn: 'Kyoto-Kawaramachi', nameJp: '京都河原町', city: 'kyoto', lat: 35.0037, lng: 135.7690, lines: ['hankyu_kyoto'] },
    { id: 'karasuma', nameTh: 'สถานีชิโจ / คาราสึมะ', nameEn: 'Shijo / Karasuma', nameJp: '四条・烏丸', city: 'kyoto', lat: 35.0037, lng: 135.7595, lines: ['kyoto_karasuma', 'hankyu_kyoto'] },
    { id: 'kitaoji', nameTh: 'สถานีคิตะโอจิ (ทางไปวัดทอง)', nameEn: 'Kitaoji', nameJp: '北大路', city: 'kyoto', lat: 35.0445, lng: 135.7586, lines: ['kyoto_karasuma'] },
    { id: 'sagaarashiyama', nameTh: 'สถานีซากะ-อาราชิยาม่า', nameEn: 'Saga-Arashiyama', nameJp: '嵯峨嵐山', city: 'kyoto', lat: 35.0185, lng: 135.6812, lines: ['jr_sanin'] },
    { id: 'uji', nameTh: 'สถานีอุจิ', nameEn: 'Uji', nameJp: '宇治', city: 'kyoto', lat: 34.8904, lng: 135.8007, lines: ['jr_nara'] },

    // Osaka
    { id: 'shinosaka', nameTh: 'สถานีชิน-โอซาก้า', nameEn: 'Shin-Osaka', nameJp: '新大阪', city: 'osaka', lat: 34.7335, lng: 135.5003, lines: ['shinkansen_nozomi', 'shinkansen_hikari', 'jr_haruka', 'jr_kyoto', 'osaka_midosuji'], isShinkansen: true },
    { id: 'osaka', nameTh: 'สถานีโอซาก้า / อุเมดะ', nameEn: 'Osaka / Umeda', nameJp: '大阪・梅田', city: 'osaka', lat: 34.7025, lng: 135.4959, lines: ['jr_kyoto', 'osaka_loop', 'osaka_midosuji', 'hankyu_kyoto'] },
    { id: 'namba', nameTh: 'สถานีนัมบะ', nameEn: 'Namba', nameJp: '難波', city: 'osaka', lat: 34.6660, lng: 135.5002, lines: ['osaka_midosuji', 'nankai_rapit', 'kintetsu_nara'] },
    { id: 'nipponbashi', nameTh: 'สถานีนิปปอนบาชิ (ตลาดคุโรมง)', nameEn: 'Nipponbashi', nameJp: '日本橋', city: 'osaka', lat: 34.6669, lng: 135.5063, lines: ['osaka_sakaisuji', 'kintetsu_nara'] },
    { id: 'tennoji', nameTh: 'สถานีเทนโนจิ', nameEn: 'Tennoji', nameJp: '天王寺', city: 'osaka', lat: 34.6466, lng: 135.5133, lines: ['jr_haruka', 'osaka_loop', 'osaka_midosuji'] },
    { id: 'shinimamiya', nameTh: 'สถานีชิน-อิมามิยะ (ชินเซไก)', nameEn: 'Shin-Imamiya', nameJp: '新今宮', city: 'osaka', lat: 34.6503, lng: 135.5007, lines: ['osaka_loop', 'nankai_rapit', 'osaka_sakaisuji'] },
    { id: 'osakajokoen', nameTh: 'สถานีโอซาก้าโจโคเอ็น (ปราสาทโอซาก้า)', nameEn: 'Osakajokoen', nameJp: '大阪城公園', city: 'osaka', lat: 34.6889, lng: 135.5345, lines: ['osaka_loop'] },
    { id: 'nishikujo', nameTh: 'สถานีนิชิคุโจ', nameEn: 'Nishikujo', nameJp: '西九条', city: 'osaka', lat: 34.6828, lng: 135.4666, lines: ['osaka_loop', 'jr_yumesaki'] },
    { id: 'universalcity', nameTh: 'สถานียูนิเวอร์แซล-ซิตี้ (USJ)', nameEn: 'Universal-City', nameJp: 'ユニバーサルシティ', city: 'osaka', lat: 34.6679, lng: 135.4384, lines: ['jr_yumesaki'] },
    { id: 'kix', nameTh: 'สนามบินคันไซ (KIX)', nameEn: 'Kansai Airport (KIX)', nameJp: '関西空港', city: 'osaka', lat: 34.4352, lng: 135.2442, lines: ['jr_haruka', 'nankai_rapit'], isAirport: true },

    // Nara
    { id: 'kintetsunara', nameTh: 'สถานีคินเท็ตสึ-นารา', nameEn: 'Kintetsu-Nara', nameJp: '近鉄奈良', city: 'nara', lat: 34.6841, lng: 135.8275, lines: ['kintetsu_nara'] },
    { id: 'jrnara', nameTh: 'สถานี JR นารา', nameEn: 'JR Nara', nameJp: 'JR奈良', city: 'nara', lat: 34.6808, lng: 135.8190, lines: ['jr_nara', 'osaka_loop'] }
  ];

  // Connected rail graph (undirected by default; every station & lineId verified)
  const RAIL_EDGES = [
    // JR Yamanote Loop
    { from: 'tokyo', to: 'akihabara', lineId: 'jr_yamanote', minutes: 4, fareYen: 150, stops: 2 },
    { from: 'akihabara', to: 'ueno', lineId: 'jr_yamanote', minutes: 4, fareYen: 150, stops: 2 },
    { from: 'ueno', to: 'nippori', lineId: 'jr_yamanote', minutes: 4, fareYen: 150, stops: 2 },
    { from: 'nippori', to: 'ikebukuro', lineId: 'jr_yamanote', minutes: 12, fareYen: 180, stops: 6 },
    { from: 'ikebukuro', to: 'shinjuku', lineId: 'jr_yamanote', minutes: 9, fareYen: 170, stops: 4 },
    { from: 'shinjuku', to: 'harajuku', lineId: 'jr_yamanote', minutes: 4, fareYen: 150, stops: 2 },
    { from: 'harajuku', to: 'shibuya', lineId: 'jr_yamanote', minutes: 3, fareYen: 150, stops: 1 },
    { from: 'shibuya', to: 'shinagawa', lineId: 'jr_yamanote', minutes: 13, fareYen: 180, stops: 5 },
    { from: 'shinagawa', to: 'hamamatsucho', lineId: 'jr_yamanote', minutes: 6, fareYen: 160, stops: 3 },
    { from: 'hamamatsucho', to: 'shimbashi', lineId: 'jr_yamanote', minutes: 2, fareYen: 150, stops: 1 },
    { from: 'shimbashi', to: 'tokyo', lineId: 'jr_yamanote', minutes: 4, fareYen: 150, stops: 2 },

    // JR Chuo Rapid
    { from: 'tokyo', to: 'shinjuku', lineId: 'jr_chuo', minutes: 14, fareYen: 210, stops: 4, noteTh: 'สายตรงด่วนเข้าชินจูกุ' },
    { from: 'shinjuku', to: 'otsuki', lineId: 'jr_chuo', minutes: 88, fareYen: 1340, stops: 14, noteTh: 'รถไฟด่วนพิเศษหรือ Chuo Rapid ต่อที่ Takao' },

    // Narita Airport connections
    { from: 'nrt', to: 'tokyo', lineId: 'jr_nex', minutes: 53, fareYen: 1340, expressSurchargeYen: 1730, stops: 1, noteTh: 'จองที่นั่งทุกคัน ใช้ JR Pass ได้ฟรี' },
    { from: 'tokyo', to: 'shinagawa', lineId: 'jr_nex', minutes: 9, fareYen: 170, expressSurchargeYen: 0, stops: 1 },
    { from: 'shinagawa', to: 'shibuya', lineId: 'jr_nex', minutes: 13, fareYen: 180, expressSurchargeYen: 0, stops: 1 },
    { from: 'shibuya', to: 'shinjuku', lineId: 'jr_nex', minutes: 6, fareYen: 160, expressSurchargeYen: 0, stops: 1 },
    { from: 'nrt', to: 'nippori', lineId: 'keisei_skyliner', minutes: 36, fareYen: 1270, expressSurchargeYen: 1300, stops: 1, noteTh: 'เร็วที่สุดจากนาริตะเข้าโตเกียว (36 นาที)' },
    { from: 'nippori', to: 'ueno', lineId: 'keisei_skyliner', minutes: 5, fareYen: 150, expressSurchargeYen: 0, stops: 1 },

    // Haneda Airport connections
    { from: 'hnd', to: 'hamamatsucho', lineId: 'tokyo_monorail', minutes: 13, fareYen: 520, stops: 1, noteTh: 'Haneda Express ชมวิวอ่าวโตเกียว ใช้ JR Pass ได้' },
    { from: 'hnd', to: 'shinagawa', lineId: 'keikyu_airport', minutes: 14, fareYen: 330, stops: 1, noteTh: 'สายตรงเร็วและประหยัดที่สุดเข้าชินากาวะ' },
    { from: 'hnd', to: 'yokohama', lineId: 'keikyu_airport', minutes: 24, fareYen: 370, stops: 3 },

    // Tokyo Metro Ginza Line
    { from: 'shibuya', to: 'shimbashi', lineId: 'metro_ginza', minutes: 15, fareYen: 210, stops: 6 },
    { from: 'shimbashi', to: 'ginza', lineId: 'metro_ginza', minutes: 2, fareYen: 180, stops: 1 },
    { from: 'ginza', to: 'ueno', lineId: 'metro_ginza', minutes: 12, fareYen: 180, stops: 6 },
    { from: 'ueno', to: 'asakusa', lineId: 'metro_ginza', minutes: 5, fareYen: 180, stops: 3, noteTh: 'เดินออก Exit 1 ไปประตูคามินาริมงได้ทันที' },

    // Tokyo Metro Marunouchi Line
    { from: 'shinjuku', to: 'ginza', lineId: 'metro_marunouchi', minutes: 16, fareYen: 210, stops: 7 },
    { from: 'ginza', to: 'tokyo', lineId: 'metro_marunouchi', minutes: 3, fareYen: 180, stops: 1 },
    { from: 'tokyo', to: 'ikebukuro', lineId: 'metro_marunouchi', minutes: 16, fareYen: 210, stops: 7 },

    // Tokyo Metro Hibiya Line
    { from: 'ginza', to: 'tsukiji', lineId: 'metro_hibiya', minutes: 4, fareYen: 180, stops: 2 },
    { from: 'tsukiji', to: 'akihabara', lineId: 'metro_hibiya', minutes: 10, fareYen: 180, stops: 5 },
    { from: 'akihabara', to: 'ueno', lineId: 'metro_hibiya', minutes: 4, fareYen: 180, stops: 2 },

    // Tokyo Metro Fukutoshin Line
    { from: 'ikebukuro', to: 'harajuku', lineId: 'metro_fukutoshin', minutes: 11, fareYen: 210, stops: 4 },
    { from: 'harajuku', to: 'shibuya', lineId: 'metro_fukutoshin', minutes: 2, fareYen: 180, stops: 1 },

    // Tokyo Metro Yurakucho Line
    { from: 'ikebukuro', to: 'ginza', lineId: 'metro_yurakucho', minutes: 19, fareYen: 210, stops: 8 },
    { from: 'ginza', to: 'toyosu', lineId: 'metro_yurakucho', minutes: 7, fareYen: 180, stops: 3 },

    // Toei Asakusa Line
    { from: 'shimbashi', to: 'asakusa', lineId: 'toei_asakusa', minutes: 14, fareYen: 220, stops: 7 },
    { from: 'asakusa', to: 'oshiage', lineId: 'toei_asakusa', minutes: 3, fareYen: 180, stops: 2, noteTh: 'ถึงฐานโตเกียวสกายทรีโดยตรง' },

    // Toei Oedo Line
    { from: 'shinjuku', to: 'akabanebashi', lineId: 'toei_oedo', minutes: 15, fareYen: 220, stops: 6, noteTh: 'ใกล้โตเกียวทาวเวอร์ที่สุด (เดิน 5 นาที)' },
    { from: 'akabanebashi', to: 'hamamatsucho', lineId: 'toei_oedo', minutes: 3, fareYen: 180, stops: 1 },
    { from: 'hamamatsucho', to: 'tsukiji', lineId: 'toei_oedo', minutes: 6, fareYen: 180, stops: 2 },

    // Yurikamome Line (Odaiba & Toyosu)
    { from: 'shimbashi', to: 'daiba', lineId: 'yurikamome', minutes: 15, fareYen: 330, stops: 6, noteTh: 'นั่งข้ามสะพาน Rainbow Bridge ชมวิวอ่าวโตเกียว' },
    { from: 'daiba', to: 'shintoysu', lineId: 'yurikamome', minutes: 14, fareYen: 330, stops: 8 },
    { from: 'shintoysu', to: 'toyosu', lineId: 'yurikamome', minutes: 2, fareYen: 190, stops: 1 },

    // Yokohama, Kamakura & Enoshima
    { from: 'tokyo', to: 'shinagawa', lineId: 'jr_yokosuka', minutes: 8, fareYen: 170, stops: 2 },
    { from: 'shinjuku', to: 'shibuya', lineId: 'jr_yokosuka', minutes: 6, fareYen: 160, stops: 1 },
    { from: 'shibuya', to: 'yokohama', lineId: 'jr_yokosuka', minutes: 27, fareYen: 410, stops: 3 },
    { from: 'shinagawa', to: 'yokohama', lineId: 'jr_yokosuka', minutes: 17, fareYen: 300, stops: 2 },
    { from: 'yokohama', to: 'shinyokohama', lineId: 'jr_yokosuka', minutes: 12, fareYen: 180, stops: 3 },
    { from: 'yokohama', to: 'ofuna', lineId: 'jr_yokosuka', minutes: 16, fareYen: 320, stops: 3 },
    { from: 'ofuna', to: 'kamakura', lineId: 'jr_yokosuka', minutes: 7, fareYen: 170, stops: 2 },
    { from: 'kamakura', to: 'hase', lineId: 'enoden', minutes: 5, fareYen: 200, stops: 3, noteTh: 'ลงสถานี Hase เดินไปพระใหญ่ไดบุตสึ 7 นาที' },
    { from: 'hase', to: 'enoshima', lineId: 'enoden', minutes: 19, fareYen: 260, stops: 7, noteTh: 'รถไฟเลียบทะเลชิลล์มาก ผ่านจุดถ่ายรูป Slam Dunk' },

    // Mt. Fuji & Kawaguchiko
    { from: 'shinjuku', to: 'otsuki', lineId: 'fuji_excursion', minutes: 58, fareYen: 1340, expressSurchargeYen: 1020, stops: 3, noteTh: 'ขบวนตรงไม่ต้องเปลี่ยนรถ ควรจองล่วงหน้า' },
    { from: 'otsuki', to: 'shimoyoshida', lineId: 'fuji_excursion', minutes: 44, fareYen: 980, expressSurchargeYen: 600, stops: 2 },
    { from: 'shimoyoshida', to: 'kawaguchiko', lineId: 'fuji_excursion', minutes: 13, fareYen: 310, expressSurchargeYen: 0, stops: 2 },
    { from: 'otsuki', to: 'shimoyoshida', lineId: 'fujikyuko', minutes: 46, fareYen: 980, stops: 14, noteTh: 'รถไฟท้องถิ่นไม่ต้องจ่ายค่าด่วน ชมวิวฟูจิใกล้ชิด' },
    { from: 'shimoyoshida', to: 'kawaguchiko', lineId: 'fujikyuko', minutes: 14, fareYen: 310, stops: 3 },

    // Tokaido Shinkansen (Nozomi — fastest, non-JR Pass)
    { from: 'tokyo', to: 'shinagawa', lineId: 'shinkansen_nozomi', minutes: 7, fareYen: 170, expressSurchargeYen: 870, stops: 1 },
    { from: 'shinagawa', to: 'shinyokohama', lineId: 'shinkansen_nozomi', minutes: 11, fareYen: 410, expressSurchargeYen: 870, stops: 1 },
    { from: 'shinyokohama', to: 'nagoya', lineId: 'shinkansen_nozomi', minutes: 79, fareYen: 5940, expressSurchargeYen: 4180, stops: 1, noteTh: 'นั่งฝั่งขวา (ที่นั่ง E) เห็นภูเขาไฟฟูจิชัดเจน' },
    { from: 'nagoya', to: 'kyoto', lineId: 'shinkansen_nozomi', minutes: 34, fareYen: 2640, expressSurchargeYen: 2530, stops: 1 },
    { from: 'kyoto', to: 'shinosaka', lineId: 'shinkansen_nozomi', minutes: 14, fareYen: 580, expressSurchargeYen: 870, stops: 1 },

    // Tokaido Shinkansen (Hikari — JR Pass covered!)
    { from: 'tokyo', to: 'shinagawa', lineId: 'shinkansen_hikari', minutes: 7, fareYen: 170, expressSurchargeYen: 870, stops: 1, noteTh: 'ใช้ JR Pass ขึ้นได้โดยไม่ต้องจ่ายเพิ่ม' },
    { from: 'shinagawa', to: 'shinyokohama', lineId: 'shinkansen_hikari', minutes: 11, fareYen: 410, expressSurchargeYen: 870, stops: 1 },
    { from: 'shinyokohama', to: 'nagoya', lineId: 'shinkansen_hikari', minutes: 88, fareYen: 5940, expressSurchargeYen: 3960, stops: 3, noteTh: 'ใช้ JR Pass ได้ แนะนำจองที่นั่งฝั่ง E ชมวิวฟูจิ' },
    { from: 'nagoya', to: 'kyoto', lineId: 'shinkansen_hikari', minutes: 48, fareYen: 2640, expressSurchargeYen: 2530, stops: 3 },
    { from: 'kyoto', to: 'shinosaka', lineId: 'shinkansen_hikari', minutes: 15, fareYen: 580, expressSurchargeYen: 870, stops: 1 },

    // Kyoto Local & Intercity
    { from: 'kyoto', to: 'shinosaka', lineId: 'jr_kyoto', minutes: 24, fareYen: 580, stops: 2, noteTh: 'Special Rapid ประหยัดและเร็ว ใช้ JR Pass ได้' },
    { from: 'shinosaka', to: 'osaka', lineId: 'jr_kyoto', minutes: 4, fareYen: 170, stops: 1 },
    { from: 'kyoto', to: 'sagaarashiyama', lineId: 'jr_sanin', minutes: 17, fareYen: 240, stops: 5, noteTh: 'ลงสถานีแล้วเดินไปป่าไผ่อาราชิยาม่าประมาณ 10 นาที' },
    { from: 'kyoto', to: 'inari', lineId: 'jr_nara', minutes: 5, fareYen: 150, stops: 2, noteTh: 'หน้าศาลเจ้าฟุชิมิอินาริเลย สะดวกที่สุด' },
    { from: 'inari', to: 'uji', lineId: 'jr_nara', minutes: 18, fareYen: 240, stops: 5 },
    { from: 'uji', to: 'jrnara', lineId: 'jr_nara', minutes: 25, fareYen: 510, stops: 6 },
    { from: 'kyoto', to: 'karasuma', lineId: 'kyoto_karasuma', minutes: 4, fareYen: 220, stops: 2 },
    { from: 'karasuma', to: 'kitaoji', lineId: 'kyoto_karasuma', minutes: 10, fareYen: 260, stops: 5, noteTh: 'ต่อรถบัสสาย 205 ไปวัดคินคะคุจิ 10 นาที' },
    { from: 'inari', to: 'kiyomizugojo', lineId: 'keihan_main', minutes: 7, fareYen: 220, stops: 3 },
    { from: 'kiyomizugojo', to: 'gionshijo', lineId: 'keihan_main', minutes: 2, fareYen: 160, stops: 1 },
    { from: 'gionshijo', to: 'kawaramachi', lineId: 'hankyu_kyoto', minutes: 3, fareYen: 170, stops: 1, noteTh: 'เดินข้ามสะพานแม่น้ำคาโมะเชื่อมต่อกันได้' },
    { from: 'kawaramachi', to: 'karasuma', lineId: 'hankyu_kyoto', minutes: 2, fareYen: 170, stops: 1 },
    { from: 'karasuma', to: 'osaka', lineId: 'hankyu_kyoto', minutes: 41, fareYen: 410, stops: 6, noteTh: 'ประหยัดมากจากใจกลางเกียวโตเข้าอุเมดะ' },

    // Osaka Metro, Loop, USJ & KIX
    { from: 'shinosaka', to: 'osaka', lineId: 'osaka_midosuji', minutes: 6, fareYen: 240, stops: 3 },
    { from: 'osaka', to: 'namba', lineId: 'osaka_midosuji', minutes: 8, fareYen: 240, stops: 4, noteTh: 'ลง Namba Exit 14 เดินไปป้ายกูลิโกะโดทงโบริ 5 นาที' },
    { from: 'namba', to: 'tennoji', lineId: 'osaka_midosuji', minutes: 7, fareYen: 240, stops: 3 },
    { from: 'nipponbashi', to: 'shinimamiya', lineId: 'osaka_sakaisuji', minutes: 4, fareYen: 190, stops: 2 },
    { from: 'osaka', to: 'osakajokoen', lineId: 'osaka_loop', minutes: 10, fareYen: 180, stops: 4 },
    { from: 'osakajokoen', to: 'tennoji', lineId: 'osaka_loop', minutes: 12, fareYen: 180, stops: 5 },
    { from: 'tennoji', to: 'shinimamiya', lineId: 'osaka_loop', minutes: 2, fareYen: 140, stops: 1 },
    { from: 'shinimamiya', to: 'nishikujo', lineId: 'osaka_loop', minutes: 10, fareYen: 180, stops: 4 },
    { from: 'nishikujo', to: 'osaka', lineId: 'osaka_loop', minutes: 6, fareYen: 180, stops: 2 },
    { from: 'nishikujo', to: 'universalcity', lineId: 'jr_yumesaki', minutes: 5, fareYen: 170, stops: 2, noteTh: 'ถึงหน้าทางเข้า USJ ทันที' },
    { from: 'tennoji', to: 'jrnara', lineId: 'osaka_loop', minutes: 34, fareYen: 480, stops: 6, noteTh: 'ขบวน Yamatoji Rapid สายตรงไปนารา ใช้ JR Pass ได้' },

    // Kansai Airport (KIX)
    { from: 'kix', to: 'tennoji', lineId: 'jr_haruka', minutes: 35, fareYen: 1080, expressSurchargeYen: 1200, stops: 1, noteTh: 'JR Haruka Express ใช้ JR Pass ได้ฟรี' },
    { from: 'tennoji', to: 'shinosaka', lineId: 'jr_haruka', minutes: 17, fareYen: 240, expressSurchargeYen: 0, stops: 1 },
    { from: 'shinosaka', to: 'kyoto', lineId: 'jr_haruka', minutes: 26, fareYen: 580, expressSurchargeYen: 0, stops: 1 },
    { from: 'kix', to: 'shinimamiya', lineId: 'nankai_rapit', minutes: 38, fareYen: 970, expressSurchargeYen: 520, stops: 4, noteTh: 'ขบวน Rapi:t (หรือเลือก Airport Express ไม่เสียค่าด่วน)' },
    { from: 'shinimamiya', to: 'namba', lineId: 'nankai_rapit', minutes: 3, fareYen: 180, expressSurchargeYen: 0, stops: 1 },

    // Kintetsu Nara (Osaka/Kyoto <-> Nara)
    { from: 'namba', to: 'nipponbashi', lineId: 'kintetsu_nara', minutes: 2, fareYen: 180, stops: 1 },
    { from: 'nipponbashi', to: 'kintetsunara', lineId: 'kintetsu_nara', minutes: 36, fareYen: 680, stops: 6, noteTh: 'ลง Kintetsu-Nara เดินเข้าสวนกวางนาราใกล้กว่า JR' },
    { from: 'kyoto', to: 'kintetsunara', lineId: 'kintetsu_nara', minutes: 44, fareYen: 760, stops: 8, noteTh: 'Kintetsu Express สายตรงจากเกียวโตถึงสวนกวางนารา' },
    { from: 'kintetsunara', to: 'jrnara', lineId: 'jr_nara', minutes: 12, fareYen: 0, stops: 1, noteTh: 'เดินเชื่อมต่อระหว่าง 2 สถานีประมาณ 12 นาที (900 ม.)' }
  ];

  const POPULAR_ROUTES = [
    { labelTh: 'นาริตะ → ชินจูกุ', fromId: 'nrt', toId: 'shinjuku' },
    { labelTh: 'ชิบูย่า → อาซากุสะ', fromId: 'shibuya', toId: 'asakusa' },
    { labelTh: 'โตเกียว → เกียวโต (ชินคันเซ็น)', fromId: 'tokyo', toId: 'kyoto' },
    { labelTh: 'สนามบินคันไซ → นัมบะ', fromId: 'kix', toId: 'namba' },
    { labelTh: 'เกียวโต → สวนกวางนารา', fromId: 'kyoto', toId: 'kintetsunara' },
    { labelTh: 'ชินจูกุ → คาวากุจิโกะ (ฟูจิ)', fromId: 'shinjuku', toId: 'kawaguchiko' },
    { labelTh: 'นัมบะ → USJ โอซาก้า', fromId: 'namba', toId: 'universalcity' },
    { labelTh: 'ชินจูกุ → คามาคุระ', fromId: 'shinjuku', toId: 'kamakura' }
  ];

  const PLACES = [
    // TOKYO (16 places)
    {
      id: 'shinjuku',
      nameTh: 'ย่านชินจูกุ & คาบูกิโจ',
      nameEn: 'Shinjuku & Kabukicho',
      nameJp: '新宿・歌舞伎町',
      city: 'tokyo',
      category: 'shopping',
      lat: 35.6938,
      lng: 139.7034,
      addressJp: '東京都新宿区歌舞伎町1丁目',
      nearestStationId: 'shinjuku',
      stationExitTh: 'East Exit (ทางออกตะวันออก) เดินไปป้ายแมว 3D และคาบูกิโจ',
      walkMinutes: 4,
      hours: 'เปิดตลอด 24 ชม. (ห้าง 10:00–21:00)',
      defaultCostYen: 2500,
      descriptionTh: 'ศูนย์กลางช้อปปิ้ง ร้านอาหารยามค่ำคืน และจุดชมวิวตึกศาลาว่าการโตเกียวฟรี',
      tipsTh: 'แวะชมป้ายแมว 3D Cross Shinjuku และเดินตรอก Omoide Yokocho ช่วงค่ำบรรยากาศดีมาก'
    },
    {
      id: 'shibuya_crossing',
      nameTh: 'ห้าแยกชิบูย่า & ชิบูย่าสกาย',
      nameEn: 'Shibuya Crossing & Shibuya Sky',
      nameJp: '渋谷スクランブル交差点・渋谷スカイ',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.6595,
      lng: 139.7004,
      addressJp: '東京都渋谷区道玄坂2-2-1',
      nearestStationId: 'shibuya',
      stationExitTh: 'Hachiko Exit (ทางออกรูปปั้นสุนัขฮาจิโกะ)',
      walkMinutes: 2,
      hours: 'ทางม้าลาย 24 ชม. / Shibuya Sky 10:00–22:30',
      defaultCostYen: 2500,
      descriptionTh: 'ห้าแยกที่มีคนข้ามมากที่สุดในโลก พร้อมจุดชมวิว 360 องศาบนยอดตึก Shibuya Scramble Square',
      tipsTh: 'จองตั๋ว Shibuya Sky รอบพระอาทิตย์ตกล่วงหน้า 2–4 สัปดาห์ เต็มเร็วมาก'
    },
    {
      id: 'sensoji',
      nameTh: 'วัดเซ็นโซจิ อาซากุสะ',
      nameEn: 'Senso-ji Temple, Asakusa',
      nameJp: '浅草寺',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.7148,
      lng: 139.7967,
      addressJp: '東京都台東区浅草2-3-1',
      nearestStationId: 'asakusa',
      stationExitTh: 'Exit 1 (สาย Ginza) หรือ Exit A4 (สาย Toei Asakusa)',
      walkMinutes: 5,
      hours: 'บริเวณวัด 24 ชม. / อุโบสถ 06:00–17:00',
      defaultCostYen: 1000,
      descriptionTh: 'วัดพุทธที่เก่าแก่ที่สุดในโตเกียว โดดเด่นด้วยโคมแดงยักษ์ประตูคามินาริมงและถนนนากามิเสะ',
      tipsTh: 'ไปก่อน 08:30 น. จะถ่ายรูปโคมแดงโล่งสวย แล้วลองเมลอนปังและไอศกรีมมัทฉะ 7 ระดับ'
    },
    {
      id: 'meiji_jingu',
      nameTh: 'ศาลเจ้าเมจิ',
      nameEn: 'Meiji Jingu Shrine',
      nameJp: '明治神宮',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.6764,
      lng: 139.6993,
      addressJp: '東京都渋谷区代々木神園町1-1',
      nearestStationId: 'harajuku',
      stationExitTh: 'West Exit (ทางออกตะวันตก สะพานจินกูบาชิ)',
      walkMinutes: 8,
      hours: 'ประมาณ 05:30–18:00 (ตามเวลาพระอาทิตย์ขึ้น-ตก)',
      defaultCostYen: 0,
      descriptionTh: 'ศาลเจ้าชินโตกลางป่าใหญ่ใจกลางโตเกียว บรรยากาศร่มรื่นเงียบสงบติดย่านฮาราจูกุ',
      tipsTh: 'เข้าฟรี! เดินถ่ายรูปกับถังสาเกเรียงรายแล้วทะลุออกถนนทาเคชิตะได้เลย'
    },
    {
      id: 'tokyo_skytree',
      nameTh: 'โตเกียวสกายทรี',
      nameEn: 'Tokyo Skytree',
      nameJp: '東京スカイツリー',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.7101,
      lng: 139.8107,
      addressJp: '東京都墨田区押上1-1-2',
      nearestStationId: 'oshiage',
      stationExitTh: 'Exit B3 / ทางเชื่อมตรงเข้าห้าง Tokyo Solamachi',
      walkMinutes: 3,
      hours: '10:00–21:00',
      defaultCostYen: 2400,
      descriptionTh: 'หอคอยชมวิวที่สูงที่สุดในญี่ปุ่น (634 เมตร) ด้านล่างมีห้าง Solamachi และ Pokemon Center',
      tipsTh: 'ซื้อตั๋วล่วงหน้าออนไลน์ถูกกว่าหน้างาน และอย่าลืมเดินไปถ่ายรูปสะพาน Jukkenbashi'
    },
    {
      id: 'tsukiji_market',
      nameTh: 'ตลาดปลาสึกิจิ (โซนด้านนอก)',
      nameEn: 'Tsukiji Outer Market',
      nameJp: '築地場外市場',
      city: 'tokyo',
      category: 'food',
      lat: 35.6655,
      lng: 139.7707,
      addressJp: '東京都中央区築地4-16-2',
      nearestStationId: 'tsukiji',
      stationExitTh: 'Exit 1 (สาย Hibiya) หรือ Exit A1 (สาย Oedo)',
      walkMinutes: 5,
      hours: '06:00–14:00 (หลายร้านปิดวันพุธและอาทิตย์)',
      defaultCostYen: 3000,
      descriptionTh: 'สวรรค์ของคนรักปลาดิบ ซูชิ อูนิ ไข่หวานย่าง และสตรอว์เบอร์รีไดฟุกุสดใหม่',
      tipsTh: 'ควรไปช่วง 07:30–10:30 น. พกเงินสดติดตัวและยืนทานในจุดที่ร้านกำหนด (ห้ามเดินกิน)'
    },
    {
      id: 'akihabara',
      nameTh: 'ย่านอากิฮาบาระ',
      nameEn: 'Akihabara Electric Town',
      nameJp: '秋葉原電気街',
      city: 'tokyo',
      category: 'shopping',
      lat: 35.6984,
      lng: 139.7731,
      addressJp: '東京都千代田区外神田1丁目',
      nearestStationId: 'akihabara',
      stationExitTh: 'Electric Town Exit (ทางออกย่านเครื่องใช้ไฟฟ้า)',
      walkMinutes: 2,
      hours: '10:00–21:00 (ร้านส่วนใหญ่)',
      defaultCostYen: 3500,
      descriptionTh: 'แหล่งรวมฟิกเกอร์ อนิเมะ เกม การ์ดสะสม กาชาปอง และห้าง Yodobashi Camera ขนาดยักษ์',
      tipsTh: 'พกพาสปอร์ตสำหรับ Tax-Free เมื่อซื้อเกิน 5,500 เยน และวันอาทิตย์บ่ายจะปิดถนนเป็นถนนคนเดิน'
    },
    {
      id: 'tokyo_tower',
      nameTh: 'โตเกียวทาวเวอร์',
      nameEn: 'Tokyo Tower',
      nameJp: '東京タワー',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.6586,
      lng: 139.7454,
      addressJp: '東京都港区芝公園4-2-8',
      nearestStationId: 'akabanebashi',
      stationExitTh: 'Akabanebashi Exit (เห็นหอคอยทันทีที่ขึ้นบันได)',
      walkMinutes: 5,
      hours: '09:00–22:30',
      defaultCostYen: 1500,
      descriptionTh: 'หอคอยสีแดง-ขาวสุดคลาสสิกที่เป็นสัญลักษณ์ของโตเกียว สวยงามเป็นพิเศษช่วงเปิดไฟยามค่ำ',
      tipsTh: 'จุดถ่ายรูปยอดฮิตอยู่ตรงบันไดลานจอดรถใต้ดินใกล้สวนชิบะ และสวนวัด Zojo-ji'
    },
    {
      id: 'teamlab_planets',
      nameTh: 'ทีมแล็บ แพลนเน็ตส์ โทโยสุ',
      nameEn: 'teamLab Planets TOKYO',
      nameJp: 'チームラボプラネッツ TOKYO',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.6491,
      lng: 139.7898,
      addressJp: '東京都江東区豊洲6-1-16',
      nearestStationId: 'shintoysu',
      stationExitTh: 'North Exit (สาย Yurikamome) เดินถึงหน้างานทันที',
      walkMinutes: 2,
      hours: '09:00–22:00',
      defaultCostYen: 4200,
      descriptionTh: 'พิพิธภัณฑ์ศิลปะดิจิทัลแบบเดินเท้าเปล่าลุยน้ำและห้องดอกไม้ลอยฟ้าสุดตระการตา',
      tipsTh: 'ใส่กางเกงที่พับขาได้ถึงเข่าและไม่แนะนำกระโปรงสั้นเพราะพื้นบางห้องเป็นกระจกเงา'
    },
    {
      id: 'ginza',
      nameTh: 'ย่านช้อปปิ้งกินซ่า',
      nameEn: 'Ginza Shopping District',
      nameJp: '銀座',
      city: 'tokyo',
      category: 'shopping',
      lat: 35.6717,
      lng: 139.7649,
      addressJp: '東京都中央区銀座4-6-16',
      nearestStationId: 'ginza',
      stationExitTh: 'Exit A2 / A7 (ห้าง Ginza Six และ Uniqlo Flagship 12 ชั้น)',
      walkMinutes: 3,
      hours: '10:30–20:30',
      defaultCostYen: 5000,
      descriptionTh: 'ย่านช้อปปิ้งหรูหรา Uniqlo 12 ชั้น, GU, Itoya เครื่องเขียน และคาเฟ่ขนมหวานชื่อดัง',
      tipsTh: 'วันเสาร์-อาทิตย์ 12:00–17:00 น. ปิดถนนสายหลัก Chuo-dori เป็นถนนคนเดินสุดชิลล์'
    },
    {
      id: 'harajuku',
      nameTh: 'ถนนทาเคชิตะ ฮาราจูกุ',
      nameEn: 'Takeshita Street, Harajuku',
      nameJp: '原宿・竹下通り',
      city: 'tokyo',
      category: 'shopping',
      lat: 35.6715,
      lng: 139.7058,
      addressJp: '東京都渋谷区神宮前1-17',
      nearestStationId: 'harajuku',
      stationExitTh: 'Takeshita Exit (ทางออกฝั่งตรงข้ามซอยทาเคชิตะเลย)',
      walkMinutes: 1,
      hours: '10:00–20:00',
      defaultCostYen: 1500,
      descriptionTh: 'ถนนแฟชั่นวัยรุ่นสุดคึกคัก เครปฮาราจูกุ ร้านของน่ารัก และต่อเดินย่านโอโมเตะซันโดได้',
      tipsTh: 'เดินทะลุซอยเข้าไปย่าน Cat Street จะเจอร้านกาแฟ Specialty และสตรีทแฟชั่นเท่ๆ'
    },
    {
      id: 'ueno_park',
      nameTh: 'สวนอุเอโนะ & ตลาดอะเมโยโกะ',
      nameEn: 'Ueno Park & Ameyoko Market',
      nameJp: '上野恩賜公園・アメ横',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.7148,
      lng: 139.7731,
      addressJp: '東京都台東区上野公園5-20',
      nearestStationId: 'ueno',
      stationExitTh: 'Park Exit (ไปสวน) หรือ Shinobazu Exit (ไปตลาดอะเมโยโกะ)',
      walkMinutes: 3,
      hours: 'สวน 05:00–23:00 / ตลาด 10:00–20:00',
      defaultCostYen: 1500,
      descriptionTh: 'จุดชมซากุระและพิพิธภัณฑ์ระดับโลก พร้อมตลาดอะเมโยโกะแหล่งซื้อขนมและของฝากราคาดี',
      tipsTh: 'ซื้อขนมของฝากที่ตึกม่วง Takeya หรือร้าน Niki no Kashi ในอะเมโยโกะ คุ้มมาก!'
    },
    {
      id: 'odaiba',
      nameTh: 'โอไดบะ & กันดั้มยูนิคอร์น',
      nameEn: 'Odaiba & Unicorn Gundam',
      nameJp: 'お台場・ダイバーシティ東京',
      city: 'tokyo',
      category: 'sightseeing',
      lat: 35.6251,
      lng: 139.7755,
      addressJp: '東京都江東区青海1-1-10',
      nearestStationId: 'daiba',
      stationExitTh: 'South Exit เดินผ่านสะพานลอยเข้าห้าง DiverCity Tokyo',
      walkMinutes: 5,
      hours: '10:00–21:00 (โชว์ไฟกันดั้มช่วงค่ำ)',
      defaultCostYen: 1500,
      descriptionTh: 'เกาะริมอ่าวโตเกียว ถ่ายรูปกับหุ่นกันดั้มยูนิคอร์นขนาดเท่าจริง เทพีเสรีภาพ และวิวสะพานเรนโบว์',
      tipsTh: 'ช่วง 19:00–21:30 น. หุ่นกันดั้มจะมีโชว์แปลงร่างพร้อมแสงสีทุก 30 นาที'
    },
    {
      id: 'narita_airport',
      nameTh: 'สนามบินนานาชาตินาริตะ (NRT)',
      nameEn: 'Narita International Airport',
      nameJp: '成田国際空港',
      city: 'tokyo',
      category: 'transit',
      lat: 35.7720,
      lng: 140.3929,
      addressJp: '千葉県成田市古込1-1',
      nearestStationId: 'nrt',
      stationExitTh: 'ชั้น B1F สถานี JR และ Keisei',
      walkMinutes: 5,
      hours: 'เปิดตลอด 24 ชม.',
      defaultCostYen: 0,
      descriptionTh: 'ประตูหลักสู่โตเกียว เชื่อมต่อเข้าเมืองด้วย N\'EX (53 นาที) หรือ Keisei Skyliner (36 นาที)',
      tipsTh: 'กรอก Visit Japan Web ล่วงหน้าเพื่อสแกน QR ผ่านตม. และศุลกากรได้รวดเร็ว'
    },
    {
      id: 'haneda_airport',
      nameTh: 'สนามบินฮาเนดะ (HND T3)',
      nameEn: 'Haneda Airport Terminal 3',
      nameJp: '羽田空港第3ターミナル',
      city: 'tokyo',
      category: 'transit',
      lat: 35.5446,
      lng: 139.7686,
      addressJp: '東京都大田区羽田空港2-6-5',
      nearestStationId: 'hnd',
      stationExitTh: 'ชั้น 2F เชื่อมต่อ Tokyo Monorail และ Keikyu Line',
      walkMinutes: 4,
      hours: 'เปิดตลอด 24 ชม.',
      defaultCostYen: 0,
      descriptionTh: 'สนามบินใกล้ใจกลางโตเกียวที่สุด นั่งรถไฟเข้าเมืองใช้เวลาเพียง 13–20 นาที',
      tipsTh: 'ชั้น 4F มีโซนร้านอาหารญี่ปุ่นโบราณ Edo Koji และจุดชมวิวเครื่องบินบนดาดฟ้าฟรี'
    },
    {
      id: 'shinjuku_hotel',
      nameTh: 'ที่พักโซนชินจูกุ (โตเกียว)',
      nameEn: 'Shinjuku Base Hotel',
      nameJp: '新宿エリアホテル',
      city: 'tokyo',
      category: 'hotel',
      lat: 35.6952,
      lng: 139.7010,
      addressJp: '東京都新宿区歌舞伎町1-30-1',
      nearestStationId: 'shinjuku',
      stationExitTh: 'East Exit เดินตรง 5 นาที',
      walkMinutes: 5,
      hours: 'เช็กอิน 15:00 / เช็กเอาต์ 11:00',
      defaultCostYen: 16000,
      descriptionTh: 'จุดพักหลักในโตเกียว เดินทางสะดวกทั้งรถไฟเข้าสนามบิน ฟูจิ และรถไฟสายวงกลม Yamanote',
      tipsTh: 'สามารถฝากกระเป๋าเดินทางไว้ที่ล็อบบี้ก่อนเวลาเช็กอินหรือใช้บริการส่งกระเป๋า Yamato ไปโอซาก้าได้'
    },

    // MT. FUJI & KAWAGUCHIKO (3 places)
    {
      id: 'chureito_pagoda',
      nameTh: 'เจดีย์ชูเรโตะ (สวนอาราคุระยามะ)',
      nameEn: 'Chureito Pagoda',
      nameJp: '忠霊塔（新倉山浅間公園）',
      city: 'fuji',
      category: 'sightseeing',
      lat: 35.5011,
      lng: 138.8014,
      addressJp: '山梨県富士吉田市浅間2-4-1',
      nearestStationId: 'shimoyoshida',
      stationExitTh: 'ทางออกหลัก เดินตามป้ายสีฟ้า Arakurayama Sengen Park',
      walkMinutes: 15,
      hours: 'เปิดตลอด 24 ชม.',
      defaultCostYen: 0,
      descriptionTh: 'จุดชมวิวมหาชน เจดีย์แดง 5 ชั้นคู่กับภูเขาไฟฟูจิแบบเต็มตา',
      tipsTh: 'ต้องเดินขึ้นบันได 398 ขั้น ควรไปช่วงเช้าก่อน 09:30 น. แสงส่องหน้าฟูจิสวยและเมฆน้อย'
    },
    {
      id: 'lake_kawaguchiko',
      nameTh: 'ทะเลสาบคาวากุจิโกะ & กระเช้าพาโนรามา',
      nameEn: 'Lake Kawaguchiko & Panoramic Ropeway',
      nameJp: '河口湖・富士山パノラマロープウェイ',
      city: 'fuji',
      category: 'sightseeing',
      lat: 35.5044,
      lng: 138.7725,
      addressJp: '山梨県南都留郡富士河口湖町浅川1163-1',
      nearestStationId: 'kawaguchiko',
      stationExitTh: 'นั่งรถบัส Red Line ลงป้าย 9 (Sightseeing Boat/Ropeway) หรือเดิน 15 นาที',
      walkMinutes: 15,
      hours: 'กระเช้า 09:00–17:00',
      defaultCostYen: 1000,
      descriptionTh: 'ทะเลสาบสวยรอบฟูจิ นั่งกระเช้าขึ้นยอดเขาเทนโจชมวิวฟูจิคู่ทะเลสาบแบบ 360 องศา',
      tipsTh: 'ลองชิมเส้นอูด้งโฮโต (Hoto) อาหารขึ้นชื่อของจังหวัดยามานาชิใกล้สถานีคาวากุจิโกะ'
    },
    {
      id: 'oishi_park',
      nameTh: 'สวนโออิชิ คาวากุจิโกะ',
      nameEn: 'Oishi Park',
      nameJp: '大石公園',
      city: 'fuji',
      category: 'sightseeing',
      lat: 35.5227,
      lng: 138.7460,
      addressJp: '山梨県南都留郡富士河口湖町大石2585',
      nearestStationId: 'kawaguchiko',
      stationExitTh: 'นั่งรถบัส Red Line จากหน้าสถานี ลงป้ายสุดท้าย (ป้าย 20 Oishi Park)',
      walkMinutes: 25,
      hours: 'เปิดตลอด 24 ชม. (ร้านค้า 09:00–17:30)',
      defaultCostYen: 600,
      descriptionTh: 'สวนดอกไม้ริมฝั่งเหนือของทะเลสาบคาวากุจิโกะ ชมฟูจิแบบไร้สิ่งบดบังพร้อมซอฟต์ครีมบลูเบอร์รี',
      tipsTh: 'เช็กพยากรณ์อากาศและกล้อง Live Cam ฟูจิก่อนออกเดินทางในตอนเช้า'
    },

    // KAMAKURA & ENOSHIMA (3 places)
    {
      id: 'kamakura_buddha',
      nameTh: 'พระใหญ่ไดบุตสึ วัดโคโตคุอิน',
      nameEn: 'Great Buddha of Kamakura (Kotoku-in)',
      nameJp: '鎌倉大仏（高徳院）',
      city: 'kamakura',
      category: 'sightseeing',
      lat: 35.3167,
      lng: 139.5357,
      addressJp: '神奈川県鎌倉市長谷4-2-28',
      nearestStationId: 'hase',
      stationExitTh: 'เดินตรงขึ้นทิศเหนือจากสถานี Hase',
      walkMinutes: 7,
      hours: '08:00–17:30',
      defaultCostYen: 300,
      descriptionTh: 'องค์พระพุทธรูปสำริดกลางแจ้งสูง 11.3 เมตร สัญลักษณ์คู่เมืองเก่าคามาคุระ',
      tipsTh: 'แวะชมวัดฮาเสะเดระ (Hasedera) ใกล้กัน วิวทะเลและสวนดอกไฮเดรนเยียสวยมาก'
    },
    {
      id: 'enoshima',
      nameTh: 'เกาะเอโนชิมะ',
      nameEn: 'Enoshima Island',
      nameJp: '江の島',
      city: 'kamakura',
      category: 'sightseeing',
      lat: 35.2998,
      lng: 139.4803,
      addressJp: '神奈川県藤沢市江の島2-3-8',
      nearestStationId: 'enoshima',
      stationExitTh: 'เดินตรงผ่านถนน Subana-dori ข้ามสะพานเข้าเกาะ',
      walkMinutes: 12,
      hours: 'เกาะเปิด 24 ชม. / หอคอย Sea Candle 09:00–20:00',
      defaultCostYen: 1200,
      descriptionTh: 'เกาะท่องเที่ยวบรรยากาศดี มีศาลเจ้า ขนมข้าวเกรียบปลาหมึกย่างแบน และวิวฟูจิยามเย็น',
      tipsTh: 'ซื้อบัตร Enoshima Escar ช่วยขึ้นบันไดเลื่อนไปยอดเกาะ ไม่ต้องเดินเหนื่อย!'
    },
    {
      id: 'komachi_dori',
      nameTh: 'ถนนโคมะจิโดริ คามาคุระ',
      nameEn: 'Komachi-dori Street',
      nameJp: '鎌倉小町通り',
      city: 'kamakura',
      category: 'food',
      lat: 35.3212,
      lng: 139.5522,
      addressJp: '神奈川県鎌倉市小町2丁目',
      nearestStationId: 'kamakura',
      stationExitTh: 'East Exit เลี้ยวซ้ายลอดซุ้มประตูโทริอิสีแดง',
      walkMinutes: 2,
      hours: '10:00–18:00',
      defaultCostYen: 1500,
      descriptionTh: 'ถนนช้อปปิ้งและสตรีทฟู้ดชื่อดังของคามาคุระ เต็มไปด้วยมัทฉะ แกงกะหรี่ และขนมญี่ปุ่น',
      tipsTh: 'เดินสุดถนนจะถึงศาลเจ้าสึรุงะโอกะ ฮาจิมังกุ (Tsurugaoka Hachimangu) พอดี'
    },

    // KYOTO (7 places)
    {
      id: 'fushimi_inari',
      nameTh: 'ศาลเจ้าฟุชิมิอินาริ (เสาโทริอิหมื่นต้น)',
      nameEn: 'Fushimi Inari Taisha',
      nameJp: '伏見稲荷大社',
      city: 'kyoto',
      category: 'sightseeing',
      lat: 34.9671,
      lng: 135.7727,
      addressJp: '京都府京都市伏見区深草薮之内町68',
      nearestStationId: 'inari',
      stationExitTh: 'JR Inari Station ออกประตูหลักถึงซุ้มโทริอิทันที',
      walkMinutes: 2,
      hours: 'เปิดตลอด 24 ชม.',
      defaultCostYen: 0,
      descriptionTh: 'ศาลเจ้าสุนัขจิ้งจอกชื่อก้องโลก โดดเด่นด้วยอุโมงค์เสาโทริอิสีส้มแดงนับหมื่นต้นทอดยาวขึ้นภูเขา',
      tipsTh: 'มาเช้าก่อน 08:00 น. คนน้อยมาก เดินเลยจุดแรกขึ้นไปอีก 15 นาทีจะได้มุมถ่ายรูปไร้คน'
    },
    {
      id: 'kiyomizu_dera',
      nameTh: 'วัดคิโยมิซุเดระ (วัดน้ำใส)',
      nameEn: 'Kiyomizu-dera Temple',
      nameJp: '清水寺',
      city: 'kyoto',
      category: 'sightseeing',
      lat: 34.9949,
      lng: 135.7850,
      addressJp: '京都府京都市東山区清水1-294',
      nearestStationId: 'kiyomizugojo',
      stationExitTh: 'Exit 4 เดินขึ้นเนินผ่านย่านนินเนนซากะและซันเนนซากะ (หรือนั่งแท็กซี่ 8 นาที)',
      walkMinutes: 18,
      hours: '06:00–18:00',
      defaultCostYen: 500,
      descriptionTh: 'วัดมรดกโลกชื่อดังที่มีระเบียงไม้ยื่นออกหน้าผาโดยไม่ใช้ตะปู มองเห็นวิวเมืองเกียวโตงดงาม',
      tipsTh: 'ขากลับเดินลงทางถนน Sannenzaka และ Ninenzaka บ้านไม้โบราณและร้านขนมเยอะมาก'
    },
    {
      id: 'arashiyama',
      nameTh: 'ป่าไผ่อาราชิยาม่า & สะพานโทเก็ตสึเคียว',
      nameEn: 'Arashiyama Bamboo Grove',
      nameJp: '嵐山竹林の小径',
      city: 'kyoto',
      category: 'sightseeing',
      lat: 35.0170,
      lng: 135.6713,
      addressJp: '京都府京都市右京区嵯峨小倉山田淵山町',
      nearestStationId: 'sagaarashiyama',
      stationExitTh: 'South Exit เดินตรงไปวัดเทนริวจิและทางเข้าป่าไผ่',
      walkMinutes: 10,
      hours: 'ป่าไผ่เปิดตลอด 24 ชม.',
      defaultCostYen: 1000,
      descriptionTh: 'เส้นทางเดินท่ามกลางต้นไผ่สูงเสียดฟ้า คู่กับสะพานไม้โบราณและร้านกาแฟ % Arabica ริมแม่น้ำ',
      tipsTh: 'แวะทานเต้าหู้เกียวโตและเดินเข้าสวนวัด Tenryu-ji (500 เยน) ที่ติดกับป่าไผ่ได้เลย'
    },
    {
      id: 'kinkakuji',
      nameTh: 'วัดคินคะคุจิ (วัดทอง)',
      nameEn: 'Kinkaku-ji (Golden Pavilion)',
      nameJp: '金閣寺（鹿苑寺）',
      city: 'kyoto',
      category: 'sightseeing',
      lat: 35.0394,
      lng: 135.7292,
      addressJp: '京都府京都市北区金閣寺町1',
      nearestStationId: 'kitaoji',
      stationExitTh: 'Kitaoji Bus Terminal ชานชาลา Blue ขึ้นสาย 205 ลงป้าย Kinkakujimichi',
      walkMinutes: 12,
      hours: '09:00–17:00',
      defaultCostYen: 500,
      descriptionTh: 'ศาลาทองคำเปลวอร่ามสะท้อนเงาบนสระน้ำ มรดกโลกที่งดงามทุกฤดูกาล',
      tipsTh: 'แสงช่วงบ่ายจะส่องกระทบทองคำเปลวสวยที่สุด ตั๋วเข้าชมเป็นยันต์กระดาษเก็บเป็นที่ระลึกได้'
    },
    {
      id: 'gion',
      nameTh: 'ย่านกิออน & ถนนฮานามิโคจิ',
      nameEn: 'Gion & Hanamikoji Street',
      nameJp: '祇園・花見小路',
      city: 'kyoto',
      category: 'sightseeing',
      lat: 35.0037,
      lng: 135.7751,
      addressJp: '京都府京都市東山区祇園町南側',
      nearestStationId: 'gionshijo',
      stationExitTh: 'Exit 6 เดินตรงเข้าถนนชิโจแล้วเลี้ยวขวาเข้าฮานามิโคจิ',
      walkMinutes: 5,
      hours: 'เปิดตลอด 24 ชม. (ช่วง 17:00–20:00 โคมไฟสวยที่สุด)',
      defaultCostYen: 2000,
      descriptionTh: 'ย่านเกอิชาและโรงน้ำชาไม้โบราณสุดคลาสสิกของเกียวโต เดินเชื่อมไปศาลเจ้ายาซากะได้',
      tipsTh: 'งดถ่ายรูปตามตรอกส่วนบุคคลที่มีป้ายห้าม และให้เกียรติไมโกะ/เกอิชาที่เดินผ่าน'
    },
    {
      id: 'nishiki_market',
      nameTh: 'ตลาดนิชิกิ (ครัวแห่งเกียวโต)',
      nameEn: 'Nishiki Market',
      nameJp: '錦市場',
      city: 'kyoto',
      category: 'food',
      lat: 35.0050,
      lng: 135.7649,
      addressJp: '京都府京都市中京区錦小路通',
      nearestStationId: 'kawaramachi',
      stationExitTh: 'Exit 9 (Kyoto-Kawaramachi) หรือ Shijo Exit 16',
      walkMinutes: 4,
      hours: '09:30–17:30',
      defaultCostYen: 2000,
      descriptionTh: 'ตลาดอาหารเก่าแก่กว่า 400 ปี รวมของกินขึ้นชื่อ ปลาหมึกยัดไส้ไข่นกกระทา มัทฉะ และผักดองเกียวโต',
      tipsTh: 'ตลาดมีหลังคาคลุมเดินสบายแม้ฝนตก แวะขอพรที่ศาลเจ้า Nishiki Tenmangu ท้ายตลาด'
    },
    {
      id: 'kyoto_station',
      nameTh: 'สถานีเกียวโต & เกียวโตทาวเวอร์',
      nameEn: 'Kyoto Station & Kyoto Tower',
      nameJp: '京都駅・京都タワー',
      city: 'kyoto',
      category: 'transit',
      lat: 34.9858,
      lng: 135.7588,
      addressJp: '京都府京都市下京区烏丸通塩小路下ル',
      nearestStationId: 'kyoto',
      stationExitTh: 'Central Gate (หันหน้าออกเห็น Kyoto Tower ชัดเจน)',
      walkMinutes: 1,
      hours: '05:00–24:00 (โซนราเมงชั้น 10 เปิด 11:00–22:00)',
      defaultCostYen: 1200,
      descriptionTh: 'ศูนย์กลางรถไฟชินคันเซ็นและรถบัสเกียวโต พร้อมทางเดินลอยฟ้า Skyway ฟรีและโซนราเมง Koji',
      tipsTh: 'มี Coin Locker เยอะมากที่ชั้น B1F สำหรับฝากกระเป๋าเที่ยวระหว่างเดินทางไปโอซาก้า'
    },

    // OSAKA (8 places)
    {
      id: 'dotonbori',
      nameTh: 'ย่านโดทงโบริ & ป้ายกูลิโกะ',
      nameEn: 'Dotonbori & Glico Running Man',
      nameJp: '道頓堀・グリコサイン',
      city: 'osaka',
      category: 'food',
      lat: 34.6687,
      lng: 135.5013,
      addressJp: '大阪府大阪市中央区道頓堀1-9',
      nearestStationId: 'namba',
      stationExitTh: 'Exit 14 (Osaka Metro Namba) เดินตรงสู่สะพานเอบิสุ',
      walkMinutes: 5,
      hours: 'เปิดตลอด 24 ชม. (ร้านอาหารคึกคัก 11:00–23:00)',
      defaultCostYen: 3000,
      descriptionTh: 'แลนด์มาร์กอันดับหนึ่งของโอซาก้า ป้ายไฟกูลิโกะ ทาโกะยากิ โอโคโนมิยากิ และแหล่งช้อปชินไซบาชิ',
      tipsTh: 'ถ่ายรูปป้ายกูลิโกะมุมล่างริมทางเดินริมคลองจะโล่งกว่าบนสะพาน และแวะ Don Quijote ชิงช้าสวรรค์'
    },
    {
      id: 'osaka_castle',
      nameTh: 'ปราสาทโอซาก้า',
      nameEn: 'Osaka Castle',
      nameJp: '大阪城',
      city: 'osaka',
      category: 'sightseeing',
      lat: 34.6873,
      lng: 135.5262,
      addressJp: '大阪府大阪市中央区大阪城1-1',
      nearestStationId: 'osakajokoen',
      stationExitTh: 'เดินผ่านสวนปราสาทและคูน้ำเข้าประตูหลัก',
      walkMinutes: 12,
      hours: '09:00–17:00 (สวนเปิด 24 ชม.)',
      defaultCostYen: 600,
      descriptionTh: 'ปราสาทประวัติศาสตร์อันยิ่งใหญ่หลังคาสีเขียวมรกต-ทองคำ ล้อมรอบด้วยสวนซากุระและต้นแปะก๊วย',
      tipsTh: 'ขึ้นไปชั้น 8 ชมวิวเมืองโอซาก้า หรือเดินถ่ายรูปสะพาน Gokurakubashi ที่สะท้อนเงาปราสาทสวยมาก'
    },
    {
      id: 'usj',
      nameTh: 'ยูนิเวอร์แซล สตูดิโอส์ เจแปน (USJ)',
      nameEn: 'Universal Studios Japan',
      nameJp: 'ユニバーサル・スタジオ・ジャパン',
      city: 'osaka',
      category: 'sightseeing',
      lat: 34.6654,
      lng: 135.4323,
      addressJp: '大阪府大阪市此花区桜島2-1-33',
      nearestStationId: 'universalcity',
      stationExitTh: 'ออกสถานีเดินผ่านโซน Universal CityWalk ตรงเข้าประตูสวนสนุก',
      walkMinutes: 5,
      hours: '08:30–21:00 (เปลี่ยนตามวัน)',
      defaultCostYen: 9400,
      descriptionTh: 'สวนสนุกระดับโลก โซน Super Nintendo World, Harry Potter, Minion Park และเครื่องเล่นสุดมันส์',
      tipsTh: 'โหลดแอป USJ ผูกตั๋วล่วงหน้าเพื่อกดบัตรคิวเข้าโซน Super Nintendo World ทันทีที่เข้าประตู'
    },
    {
      id: 'shinsekai',
      nameTh: 'ย่านชินเซไก & หอคอยซือเทนคาคุ',
      nameEn: 'Shinsekai & Tsutenkaku Tower',
      nameJp: '新世界・通天閣',
      city: 'osaka',
      category: 'food',
      lat: 34.6525,
      lng: 135.5063,
      addressJp: '大阪府大阪市浪速区恵美須東1-18-6',
      nearestStationId: 'shinimamiya',
      stationExitTh: 'East Exit (JR) เดินเข้าถนน Janjan Yokocho',
      walkMinutes: 6,
      hours: '10:00–22:00',
      defaultCostYen: 2000,
      descriptionTh: 'ย่านวินเทจยุคโชวะสีสันจัดจ้าน ขึ้นชื่อเรื่องของทอดเสียบไม้คุชิคัตสึ (ห้ามจุ่มซอสซ้ำ!)',
      tipsTh: 'ลองชิมคุชิคัตสึร้าน Daruma แล้วถ่ายรูปมุมถนนย้อนยุคหน้าหอคอยซือเทนคาคุช่วงเย็น'
    },
    {
      id: 'kuromon_market',
      nameTh: 'ตลาดปลาคุโรมง',
      nameEn: 'Kuromon Ichiba Market',
      nameJp: '黒門市場',
      city: 'osaka',
      category: 'food',
      lat: 34.6656,
      lng: 135.5065,
      addressJp: '大阪府大阪市中央区日本橋2-4-1',
      nearestStationId: 'nipponbashi',
      stationExitTh: 'Exit 10 (Osaka Metro / Kintetsu Nipponbashi)',
      walkMinutes: 2,
      hours: '09:00–17:00',
      defaultCostYen: 3000,
      descriptionTh: 'ครัวของโอซาก้า รวมซีฟู้ดย่างสดๆ เนื้อวากิวเสียบไม้ หอยเชลล์ย่างเนย และผลไม้ญี่ปุ่นเกรดพรีเมียม',
      tipsTh: 'เดินต่อจากโดทงโบริมาได้ใน 8 นาที เหมาะสำหรับมื้อเช้า-เที่ยง'
    },
    {
      id: 'umeda_sky',
      nameTh: 'ตึกอุเมดะสกาย (จุดชมวิวลอยฟ้า)',
      nameEn: 'Umeda Sky Building',
      nameJp: '梅田スカイビル 空中庭園展望台',
      city: 'osaka',
      category: 'sightseeing',
      lat: 34.7052,
      lng: 135.4897,
      addressJp: '大阪府大阪市北区大淀中1-1-88',
      nearestStationId: 'osaka',
      stationExitTh: 'Central North Exit เดินผ่านสวน Grand Green Osaka',
      walkMinutes: 9,
      hours: '09:30–22:30',
      defaultCostYen: 2000,
      descriptionTh: 'ตึกแฝดสถาปัตยกรรมสุดล้ำพร้อมบันไดเลื่อนลอยฟ้าและดาดฟ้าชมวิวโอซาก้า 360 องศาแบบเปิดโล่ง',
      tipsTh: 'ชั้น B1F มีศูนย์อาหารจำลองเมืองโอซาก้าโบราณ Takimi Koji ถ่ายรูปและกินโอโคโนมิยากิอร่อยมาก'
    },
    {
      id: 'kansai_airport',
      nameTh: 'สนามบินนานาชาติคันไซ (KIX)',
      nameEn: 'Kansai International Airport',
      nameJp: '関西国際空港',
      city: 'osaka',
      category: 'transit',
      lat: 34.4347,
      lng: 135.2440,
      addressJp: '大阪府泉佐野市泉州空港北1',
      nearestStationId: 'kix',
      stationExitTh: 'เชื่อมตรงจาก Terminal 1 ชั้น 2F ข้ามสะพานไปสถานี JR & Nankai',
      walkMinutes: 3,
      hours: 'เปิดตลอด 24 ชม.',
      defaultCostYen: 0,
      descriptionTh: 'สนามบินหลักภูมิภาคคันไซ นั่ง Nankai เข้านัมบะ 38 นาที หรือ JR Haruka ไปเกียวโต 75 นาที',
      tipsTh: 'เผื่อเวลาเช็กอินขากลับ 3 ชั่วโมง และช้อปขนม Royce / Shiroi Koibito ใน Duty Free ได้'
    },
    {
      id: 'namba_hotel',
      nameTh: 'ที่พักโซนนัมบะ (โอซาก้า)',
      nameEn: 'Namba Base Hotel',
      nameJp: '難波エリアホテル',
      city: 'osaka',
      category: 'hotel',
      lat: 34.6648,
      lng: 135.5030,
      addressJp: '大阪府大阪市中央区千日前2-8-17',
      nearestStationId: 'namba',
      stationExitTh: 'Exit B21 (Namba Walk) เดิน 3 นาที',
      walkMinutes: 3,
      hours: 'เช็กอิน 15:00 / เช็กเอาต์ 11:00',
      defaultCostYen: 14000,
      descriptionTh: 'ทำเลทองใจกลางนัมบะ ใกล้โดทงโบริ ตลาดคุโรมง รถไฟไปนารา และรถไฟด่วนไปสนามบินคันไซ',
      tipsTh: 'ขากลับสนามบิน KIX นั่ง Nankai จากสถานีนัมบะตรงไปสนามบินได้แบบไม่ต้องต่อรถ'
    },

    // NARA (2 places)
    {
      id: 'nara_park',
      nameTh: 'สวนกวางนารา & วัดโทไดจิ',
      nameEn: 'Nara Park & Todai-ji Temple',
      nameJp: '奈良公園・東大寺',
      city: 'nara',
      category: 'sightseeing',
      lat: 34.6851,
      lng: 135.8430,
      addressJp: '奈良県奈良市雑司町406-1',
      nearestStationId: 'kintetsunara',
      stationExitTh: 'Exit 2 เดินตรงตามถนน Noborioji เข้าสวนกวาง',
      walkMinutes: 8,
      hours: 'สวน 24 ชม. / วัดโทไดจิ 07:30–17:30',
      defaultCostYen: 800,
      descriptionTh: 'สวนสาธารณะกว้างใหญ่ที่มีน้องกวางแสนรู้โค้งคำนับ และวิหารไม้หลวงพ่อโตวัดโทไดจิที่ใหญ่ที่สุดในโลก',
      tipsTh: 'ซื้อเซมเบ้ให้น้องกวางชุดละ 200 เยน เก็บกระดาษหรือแผนที่ให้มิดชิด และแวะชิมโมจิทุบสด Nakatanidou!'
    },
    {
      id: 'kasuga_taisha',
      nameTh: 'ศาลเจ้าคาซุงะไทฉะ',
      nameEn: 'Kasuga Taisha Shrine',
      nameJp: '春日大社',
      city: 'nara',
      category: 'sightseeing',
      lat: 34.6814,
      lng: 135.8484,
      addressJp: '奈良県奈良市春日野町160',
      nearestStationId: 'kintetsunara',
      stationExitTh: 'เดินต่อจากสวนกวางนาราผ่านทางเดินโคมหินโบราณ',
      walkMinutes: 18,
      hours: '06:30–17:30',
      defaultCostYen: 500,
      descriptionTh: 'ศาลเจ้ามรดกโลกท่ามกลางป่าโบราณ โดดเด่นด้วยโคมหินและโคมสำริดกว่า 3,000 ดวง',
      tipsTh: 'บรรยากาศร่มรื่นเงียบสงบ เหมาะเดินต่อจากวัดโทไดจิเป็นครึ่งวันเต็มอิ่ม'
    }
  ];

  const DEFAULT_TRIP = {
    id: 'trip-default',
    title: 'ทริปญี่ปุ่นของฉัน',
    startDate: '',
    budgetYen: 0,
    exchangeRate: DEFAULT_EXCHANGE_RATE,
    days: [
      {
        id: 'day-1',
        dayNumber: 1,
        title: 'วันที่ 1',
        city: 'tokyo',
        date: '',
        stops: []
      }
    ]
  };

  const SAMPLE_TRIP = DEFAULT_TRIP;

  const SAMPLE_EXPENSES = [];

  const TabiData = {
    DEFAULT_EXCHANGE_RATE,
    EXPENSE_CATEGORIES,
    PAYMENT_METHODS,
    PLACE_CATEGORIES,
    CITIES,
    PLACES,
    STATIONS,
    RAIL_LINES,
    RAIL_EDGES,
    POPULAR_ROUTES,
    DEFAULT_TRIP,
    SAMPLE_TRIP,
    SAMPLE_EXPENSES
  };

  if (typeof window !== 'undefined') {
    window.TabiData = TabiData;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiData;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
