export interface CoachScenario {
  id: string;
  title: string;
  subtitle: string;
  fen: string;
  description: string;
  hint: string;
}

export const COACH_SCENARIOS: CoachScenario[] = [
  {
    id: 'standard',
    title: 'Permainan Baru (Standar)',
    subtitle: 'Mulai dari langkah pertama',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    description:
      'Mainkan partai penuh melawan AI. Setiap langkahmu akan langsung dievaluasi oleh alkoch Coach.',
    hint: 'Coba pembukaan solid seperti 1. e4 atau 1. d4, lalu lihat analisisnya.',
  },
  {
    id: 'hanging-piece',
    title: 'Perwira Tidak Terjaga (Hanging Piece)',
    subtitle: 'Latihan menghindari blunder materi',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    description:
      'Posisi Italian Game. Coba lakukan langkah ceroboh seperti Ng5 atau Nxe5, atau temukan langkah pengembangan terbaik!',
    hint: 'Perhatikan keamanan pion e4 dan peluang rokade / c3 / d3.',
  },
  {
    id: 'fork-trap',
    title: 'Ancaman Garpuan (Knight Fork)',
    subtitle: 'Deteksi ancaman c2 / Raja & Benteng',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4',
    description:
      'Four Knights Game. Uji apa yang terjadi jika kamu memindahkan perwira tanpa memperhatikan petak d4 atau b4.',
    hint: 'Coba mainkan Bb5 atau d4 untuk mengontrol pusat.',
  },
  {
    id: 'back-rank',
    title: 'Kelemahan Baris Belakang',
    subtitle: 'Back Rank Mate Awareness',
    fen: '6k1/5ppp/8/8/8/8/1R3PPP/3r2K1 w - - 0 1',
    description:
      'Raja Putih di g1 sudah dalam bahaya baris belakang. Setiap langkah yang tidak mengatasi skak atau ancaman Benteng akan berakibat fatal.',
    hint: 'Hanya ada sedikit ruang bernapas. Perhatikan apakah Raja bisa melarikan diri.',
  },
  {
    id: 'tactical-win',
    title: 'Peluang Taktik Menang',
    subtitle: 'Jangan lewatkan kombinasi taktis',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 b kq - 0 5',
    description:
      'Giliran Hitam melangkah. Uji apakah kamu bisa menjaga keseimbangan atau justru memicu taktik lawan.',
    hint: 'Fokus pada pengembangan Gajah dan rokade.',
  },
];
