export interface OpeningInfo {
  eco: string;
  name: string;
  moves: string[];
  idea: string;
}

/**
 * Curated ECO opening database sorted/matched by longest SAN prefix.
 * Provides opening name, ECO code, and a concise coaching tip in Indonesian.
 */
const OPENINGS: OpeningInfo[] = [
  // C-series: Open Games (1. e4 e5)
  {
    eco: 'C50',
    name: 'Italian Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    idea: 'Mengincar petak lemah f7 dan menyiapkan rokade cepat serta kontrol pusat dengan c3-d4.',
  },
  {
    eco: 'C53',
    name: 'Italian Game: Giuoco Piano',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    idea: 'Pertarungan klasik memperebutkan petak d4 dan tempo pengembangan di pusat.',
  },
  {
    eco: 'C51',
    name: 'Evans Gambit',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
    idea: 'Mengorbankan pion b4 untuk mendapatkan tempo, pusat kuat c3-d4, dan serangan cepat.',
  },
  {
    eco: 'C55',
    name: 'Two Knights Defense',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
    idea: 'Hitam langsung menyerang pion e4 dengan pengembangan aktif, memancing taktik tajam seperti Ng5.',
  },
  {
    eco: 'C60',
    name: 'Ruy Lopez (Spanish Opening)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    idea: 'Menekan Kuda c6 yang menjaga pion e5 untuk memberi tekanan jangka panjang di pusat.',
  },
  {
    eco: 'C65',
    name: 'Ruy Lopez: Berlin Defense',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
    idea: 'Pertahanan sangat solid dari Hitam yang langsung menantang pion e4.',
  },
  {
    eco: 'C70',
    name: 'Ruy Lopez: Morphy Defense',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
    idea: 'Hitam mengusir Gajah Putih untuk memperoleh ruang di sayap menteri.',
  },
  {
    eco: 'C44',
    name: 'Scotch Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    idea: 'Langsung membuka pusat sejak langkah ke-3 untuk permainan terbuka yang aktif.',
  },
  {
    eco: 'C47',
    name: 'Four Knights Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'],
    idea: 'Pengembangan simetris yang solid sebelum menentukan struktur pusat dengan d4 atau Bb5.',
  },
  {
    eco: 'C42',
    name: "Petrov's Defense",
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
    idea: 'Hitam membalas serangan di pusat secara simetris untuk permainan yang seimbang.',
  },
  {
    eco: 'C41',
    name: 'Philidor Defense',
    moves: ['e4', 'e5', 'Nf3', 'd6'],
    idea: 'Struktur kokoh menjaga e5, namun sedikit pasif untuk Gajah petak gelap Hitam.',
  },
  {
    eco: 'C25',
    name: 'Vienna Game',
    moves: ['e4', 'e5', 'Nc3'],
    idea: 'Menjaga e4 terlebih dahulu sebelum memutuskan dorongan f4 atau pengembangan Gajah.',
  },
  {
    eco: 'C30',
    name: "King's Gambit",
    moves: ['e4', 'e5', 'f4'],
    idea: 'Gambit agresif mengorbankan pion f4 demi lajur-f terbuka dan dominasi pusat.',
  },
  {
    eco: 'C23',
    name: "Bishop's Opening",
    moves: ['e4', 'e5', 'Bc4'],
    idea: 'Menempatkan Gajah di diagonal aktif mengincar f7 sambil tetap fleksibel dengan pion f.',
  },
  {
    eco: 'C20',
    name: "King's Pawn Game",
    moves: ['e4', 'e5'],
    idea: 'Pembukaan terbuka klasik dengan perebutan langsung petak pusat e4/e5 dan d4/d5.',
  },

  // B-series: Semi-Open Games
  {
    eco: 'B20',
    name: 'Sicilian Defense',
    moves: ['e4', 'c5'],
    idea: 'Hitam menciptakan posisi asimetris dan berjuang menguasai petak d4 dari sayap.',
  },
  {
    eco: 'B22',
    name: 'Sicilian Defense: Alapin Variation',
    moves: ['e4', 'c5', 'c3'],
    idea: 'Putih menyiapkan d4 dengan dukungan pion c3 untuk menghindari teori Open Sicilian.',
  },
  {
    eco: 'B23',
    name: 'Sicilian Defense: Closed',
    moves: ['e4', 'c5', 'Nc3'],
    idea: 'Putih memilih permainan posisional yang lebih tertutup sebelum menyerang di sayap raja.',
  },
  {
    eco: 'B32',
    name: 'Sicilian Defense: Open',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4'],
    idea: 'Pertarungan tajam: Putih unggul ruang & pengembangan, Hitam mengincar lajur-c terbuka.',
  },
  {
    eco: 'B70',
    name: 'Sicilian Defense: Dragon',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
    idea: 'Gajah Hitam di g7 menekan diagonal panjang a1-h8 dengan sangat tajam.',
  },
  {
    eco: 'B90',
    name: 'Sicilian Defense: Najdorf',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    idea: 'Variasi Sicilian paling dinamis; a6 mencegah Nb5/Bb5 dan menyiapkan ekspansi b5.',
  },
  {
    eco: 'B10',
    name: 'Caro-Kann Defense',
    moves: ['e4', 'c6'],
    idea: 'Hitam menyiapkan d5 yang kokoh sambil tetap membuka jalan bagi Gajah petak terang.',
  },
  {
    eco: 'B12',
    name: 'Caro-Kann: Advance Variation',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5'],
    idea: 'Putih merebut ruang di pusat; Hitam berupaya mengembangkan Gajah c8 lalu menyerang rantai pion.',
  },
  {
    eco: 'B01',
    name: 'Scandinavian Defense',
    moves: ['e4', 'd5'],
    idea: 'Hitam langsung menantang pion e4, sering kali dengan mengorbankan sedikit tempo Menteri.',
  },
  {
    eco: 'B06',
    name: 'Modern Defense',
    moves: ['e4', 'g6'],
    idea: 'Hitam melakukan fianchetto Gajah di g7 untuk menekan pusat dari jarak jauh.',
  },
  {
    eco: 'B07',
    name: 'Pirc Defense',
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3'],
    idea: 'Pertahanan hipermodern yang membiarkan Putih membentuk pusat sebelum diserang balik.',
  },
  {
    eco: 'C00',
    name: 'French Defense',
    moves: ['e4', 'e6'],
    idea: 'Hitam membangun benteng kokoh untuk mendukung d5 dan menyerang rantai pion Putih dengan c5.',
  },
  {
    eco: 'C02',
    name: 'French Defense: Advance',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5'],
    idea: 'Putih mengunci ruang; Hitam menargetkan pangkal rantai pion di d4 lewat c5 dan Nc6.',
  },
  {
    eco: 'C11',
    name: 'French Defense: Classical',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'],
    idea: 'Pertarungan pusat klasik di mana Putih menjaga ketegangan di e4 dan d4.',
  },

  // D-series: Closed & Semi-Closed Games (1. d4 d5)
  {
    eco: 'D06',
    name: "Queen's Gambit",
    moves: ['d4', 'd5', 'c4'],
    idea: 'Putih menawarkan pion sayap c4 untuk mengalihkan pion d5 Hitam dari pusat.',
  },
  {
    eco: 'D20',
    name: "Queen's Gambit Accepted",
    moves: ['d4', 'd5', 'c4', 'dxc4'],
    idea: 'Hitam menerima pion sementara untuk mendapatkan permainan perwira yang bebas.',
  },
  {
    eco: 'D30',
    name: "Queen's Gambit Declined",
    moves: ['d4', 'd5', 'c4', 'e6'],
    idea: 'Hitam mempertahankan titik kuat d5 secara solid dengan e6.',
  },
  {
    eco: 'D10',
    name: 'Slav Defense',
    moves: ['d4', 'd5', 'c4', 'c6'],
    idea: 'Hitam menjaga d5 dengan c6 agar Gajah c8 tidak terkurung.',
  },
  {
    eco: 'D02',
    name: 'London System',
    moves: ['d4', 'd5', 'Bf4'],
    idea: 'Sistem solid dan mudah dipelajari dengan formasi piramida pion c3-d4-e3 serta Gajah f4.',
  },
  {
    eco: 'D00',
    name: "Queen's Pawn Game",
    moves: ['d4', 'd5'],
    idea: 'Pembukaan tertutup klasik yang menekankan kontrol petak c4/e4 dan struktur pion.',
  },

  // E-series & A-series: Indian Defenses & Flank Openings
  {
    eco: 'E60',
    name: "King's Indian Defense",
    moves: ['d4', 'Nf6', 'c4', 'g6'],
    idea: 'Hitam membiarkan Putih menguasai pusat lalu melancarkan serangan balik tajam dengan e5 atau c5.',
  },
  {
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    idea: 'Hitam mengikat Kuda c3 untuk memperebutkan kendali petak e4.',
  },
  {
    eco: 'E12',
    name: "Queen's Indian Defense",
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'],
    idea: 'Hitam melakukan fianchetto di b7 untuk mengontrol petak e4 dan d5.',
  },
  {
    eco: 'A57',
    name: 'Benko Gambit',
    moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'],
    idea: 'Hitam mengorbankan pion di sayap menteri demi tekanan jangka panjang di lajur a dan b.',
  },
  {
    eco: 'A45',
    name: 'Indian Game',
    moves: ['d4', 'Nf6'],
    idea: 'Hitam mencegah 2. e4 dan menjaga fleksibilitas struktur pion.',
  },
  {
    eco: 'A10',
    name: 'English Opening',
    moves: ['c4'],
    idea: 'Pembukaan sayap yang fleksibel untuk mengontrol petak d5 dari sisi c.',
  },
  {
    eco: 'A06',
    name: 'Réti Opening',
    moves: ['Nf3', 'd5'],
    idea: 'Mengontrol pusat dengan perwira terlebih dahulu sebelum mendorong pion.',
  },
  {
    eco: 'A04',
    name: 'Zukertort Opening',
    moves: ['Nf3'],
    idea: 'Langkah pengembangan fleksibel yang bisa bertransposisi ke banyak pembukaan.',
  },
  {
    eco: 'B00',
    name: "King's Pawn Opening",
    moves: ['e4'],
    idea: 'Menguasai pusat dan langsung membuka diagonal bagi Menteri serta Gajah.',
  },
  {
    eco: 'A40',
    name: "Queen's Pawn Opening",
    moves: ['d4'],
    idea: 'Menguasai pusat dengan dukungan langsung dari Menteri.',
  },
];

/**
 * Detect the deepest matching ECO opening from a list of SAN moves played from the standard starting position.
 */
export function detectOpening(sanMoves: string[]): OpeningInfo | null {
  if (sanMoves.length === 0) return null;

  let bestMatch: OpeningInfo | null = null;

  for (const opening of OPENINGS) {
    if (opening.moves.length > sanMoves.length) continue;

    let matches = true;
    for (let i = 0; i < opening.moves.length; i++) {
      if (opening.moves[i] !== sanMoves[i]) {
        matches = false;
        break;
      }
    }

    if (matches && (!bestMatch || opening.moves.length > bestMatch.moves.length)) {
      bestMatch = opening;
    }
  }

  return bestMatch;
}
