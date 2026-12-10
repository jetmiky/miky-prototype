export const PROTOTYPE_TOAST_TITLE = 'Tersedia di versi berikutnya';

export interface AppNavLink {
  href: '/' | '/tagihan' | '/dokumen-revisi' | '/konsep-mcp';
  label: string;
  isPrototype: boolean;
}

export const APP_NAV_LINKS: ReadonlyArray<AppNavLink> = [
  { href: '/', label: 'Dashboard', isPrototype: false },
  { href: '/tagihan', label: 'Tagihan', isPrototype: true },
  { href: '/dokumen-revisi', label: 'Dokumen Revisi', isPrototype: true },
  { href: '/konsep-mcp', label: 'Integrasi MCP', isPrototype: true },
];

export interface PrototypeTagihanRow {
  tagihanNo: string;
  unitCode: string;
  accountCode: string;
  activityName: string;
  picName: string;
  stNo: string;
  spbyNo: string;
  amount: number;
  stageLabel: string;
}

export const PROTOTYPE_TAGIHAN_ROWS: ReadonlyArray<PrototypeTagihanRow> = [
  {
    tagihanNo: 'TAG-2026-0001',
    unitCode: 'SUB-PWK',
    accountCode: '524114',
    activityName: 'Rapat Koordinasi Operasional Wilayah (Demo)',
    picName: 'Bima Jatmiko Abadi',
    stNo: 'ST-901/DEMO/2026',
    spbyNo: 'SPBy-DEMO-001',
    amount: 5_000_000,
    stageLabel: 'Verifikasi SPBy',
  },
  {
    tagihanNo: 'TAG-2026-0002',
    unitCode: 'SUB-PWK',
    accountCode: '524114',
    activityName: 'Rapat Evaluasi Kinerja Triwulan (Demo)',
    picName: 'Bima Jatmiko Abadi',
    stNo: 'ST-902/DEMO/2026',
    spbyNo: 'SPBy-DEMO-002',
    amount: 10_000_000,
    stageLabel: 'Proses Bendahara',
  },
  {
    tagihanNo: 'TAG-2026-0003',
    unitCode: 'SUB-PWK',
    accountCode: '524114',
    activityName: 'Konsinyering Penyusunan Program Kerja (Demo)',
    picName: 'Hilman Fauzi',
    stNo: 'ST-903/DEMO/2026',
    spbyNo: 'SPBy-DEMO-003',
    amount: 20_000_000,
    stageLabel: 'SPM SAKTI',
  },
  {
    tagihanNo: 'TAG-2026-PRZ-01',
    unitCode: 'SUB-PRZ (Prototype)',
    accountCode: '524111',
    activityName: 'Koordinasi Layanan Perizinan (Data Statis)',
    picName: 'Tya Lukita',
    stNo: 'ST-990/DEMO/2026',
    spbyNo: '—',
    amount: 7_500_000,
    stageLabel: 'Draft Prototype',
  },
  {
    tagihanNo: 'TAG-2026-PRZ-02',
    unitCode: 'SUB-PRZ (Prototype)',
    accountCode: '524111',
    activityName: 'Koordinasi Monitoring Layanan (Data Statis)',
    picName: 'Adhysti P.',
    stNo: 'ST-991/DEMO/2026',
    spbyNo: '—',
    amount: 4_500_000,
    stageLabel: 'Draft Prototype',
  },
  {
    tagihanNo: 'TAG-2026-PRZ-03',
    unitCode: 'SUB-PRZ (Prototype)',
    accountCode: '524114',
    activityName: 'Evaluasi Operasional Perizinan (Data Statis)',
    picName: 'Teguh P.',
    stNo: 'ST-992/DEMO/2026',
    spbyNo: '—',
    amount: 6_000_000,
    stageLabel: 'Draft Prototype',
  },
];

export interface PrototypeRevisionDocRow {
  requestCode: string;
  fiscalYear: number;
  unitCode: string;
  shiftLabel: string;
  sourceSemula: number;
  sourceMenjadi: number;
  targetSemula: number;
  targetMenjadi: number;
  statusLabel: string;
  note: string;
}

export const PROTOTYPE_REVISION_ROWS: ReadonlyArray<PrototypeRevisionDocRow> = [
  {
    requestCode: 'REV-2026-0001',
    fiscalYear: 2026,
    unitCode: 'SUB-PWK',
    shiftLabel: '524114 -> 524111',
    sourceSemula: 100_000_000,
    sourceMenjadi: 90_000_000,
    targetSemula: 50_000_000,
    targetMenjadi: 60_000_000,
    statusLabel: 'Menunggu Tinjauan (Statis)',
    note: 'Untuk uji fungsional unggah & setujui PDF revisi, gunakan dropzone pada Dashboard sebagai KEU-SATKER.',
  },
];

export interface McpContractExample {
  name:
    | 'check_unit_budget'
    | 'track_disbursement'
    | 'create_budget_booking'
    | 'get_satker_ikpa_summary';
  mode: 'READ_ONLY' | 'PROPOSED_ACTION';
  isFutureProposal: boolean;
  requiresHumanConfirmation: boolean;
  summary: string;
  inputExample: string;
  outputExample: string;
  guardrailNote: string;
}

export const MCP_PITCH_MESSAGE =
  'Chatbot informasi internal yang sudah ada membantu mencari informasi; MIKE menjalankan proses di dalam aplikasi, dan LLM eksternal hanya menerima data sintetis.';

export const MCP_CONTRACT_EXAMPLES: ReadonlyArray<McpContractExample> = [
  {
    name: 'check_unit_budget',
    mode: 'READ_ONLY',
    isFutureProposal: false,
    requiresHumanConfirmation: false,
    summary: 'Membaca ringkasan pagu, kewajiban berjalan, dan Sisa Pagu Efektif per akun pada unit kerja.',
    inputExample: '{ "unitCode": "SUB-PWK", "accountCode": "524114", "fiscalYear": 2026 }',
    outputExample:
      '{ "paguRevisi": 100000000, "blocked": 5000000, "sisaPaguEfektif": 65000000 }',
    guardrailNote: 'Contoh kontrak baca-saja (ilustratif, server MCP belum diaktifkan).',
  },
  {
    name: 'track_disbursement',
    mode: 'READ_ONLY',
    isFutureProposal: false,
    requiresHumanConfirmation: false,
    summary: 'Mengambil posisi tahap Tagihan (Booking Subbag hingga Transfer PIC) tanpa memajukan status.',
    inputExample: '{ "query": "TAG-2026-0001" }',
    outputExample: '{ "tagihanNo": "TAG-2026-0001", "stage": "VERIFIKASI_SPBY" }',
    guardrailNote: 'Contoh kontrak baca-saja; tidak menulis transaksi SAKTI atau transfer.',
  },
  {
    name: 'create_budget_booking',
    mode: 'PROPOSED_ACTION',
    isFutureProposal: true,
    requiresHumanConfirmation: true,
    summary:
      'Usulan masa depan untuk menyiapkan draf reservasi internal Pra-SAKTI dari klien eksternal.',
    inputExample:
      '{ "unitCode": "SUB-PWK", "activity": "fullboard_jakarta", "participants": 25, "days": 2 }',
    outputExample:
      '{ "status": "PENDING_HUMAN_CONFIRMATION", "previewUrl": "/?draft=...", "amount": 47500000 }',
    guardrailNote:
      'Usulan masa depan: TIDAK pernah menulis saldo otomatis; tetap wajib konfirmasi eksplisit pegawai di dalam aplikasi MIKE.',
  },
  {
    name: 'get_satker_ikpa_summary',
    mode: 'READ_ONLY',
    isFutureProposal: false,
    requiresHumanConfirmation: false,
    summary: 'Mengambil ringkasan indikator konsistensi RPD/IKPA level satker secara agregat.',
    inputExample: '{ "fiscalYear": 2026, "throughMonth": 11 }',
    outputExample: '{ "skorKonsistensiRpdPercent": 17.9, "isDemoIndicator": true }',
    guardrailNote: 'Contoh kontrak baca-saja untuk pelaporan ringkas; bukan skor IKPA resmi.',
  },
];
