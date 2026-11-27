import { addDaysISO, todayISO } from '../engine/dateUtils';
import { roundTo } from '../engine/formatters';
import {
  AppSettings,
  GoodsReceipt,
  PaymentStatus,
  POStatus,
  ProcurementCategory,
  ProcurementDataset,
  PurchaseOrder,
  Requisition,
  Supplier,
} from '../types/procurement';

export const DEFAULT_SETTINGS: AppSettings = {
  companyName: 'Apex Precision Manufacturing (Synthetic Demo)',
  currencyCode: 'USD',
  currencySymbol: '$',
  benchmarkLeadTimeDays: 14,
  otdTargetPct: 88,
  qualityTargetPct: 95,
  fulfilmentTargetPct: 95,
  delayedRateAlertPct: 15,
  referenceDateOverride: null,
};

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SupplierProfile {
  supplier: Supplier;
  otdProbability: number;
  meanLeadTime: number;
  leadSpread: number;
  qualityPassRate: number;
  priceMultiplier: number;
}

interface CatalogTemplate {
  itemCode: string;
  itemDescription: string;
  category: ProcurementCategory;
  unitOfMeasure: string;
  baseUnitPrice: number;
  minQty: number;
  maxQty: number;
  supplierIds: string[];
  hasBaselineProb: number;
}

const SUPPLIER_PROFILES: SupplierProfile[] = [
  // Raw Materials (5)
  {
    supplier: {
      supplierId: 'SUP-001',
      supplierName: 'Precision Alloys Ltd',
      category: 'Raw Materials',
      contactPerson: 'Marcus Vance',
      contactEmail: 'mvance@precisionalloys.example',
      contactPhone: '+1-412-555-0101',
      location: 'Pittsburgh, PA',
      manualQualityScore: 98,
      contractLeadTimeDays: 9,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.95,
    meanLeadTime: 8,
    leadSpread: 2,
    qualityPassRate: 0.99,
    priceMultiplier: 0.96,
  },
  {
    supplier: {
      supplierId: 'SUP-002',
      supplierName: 'Great Lakes Aluminum',
      category: 'Raw Materials',
      contactPerson: 'Hannah Brooks',
      contactEmail: 'hbrooks@greatlakesal.example',
      contactPhone: '+1-414-555-0118',
      location: 'Milwaukee, WI',
      manualQualityScore: 93,
      contractLeadTimeDays: 12,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.86,
    meanLeadTime: 11,
    leadSpread: 3,
    qualityPassRate: 0.97,
    priceMultiplier: 0.98,
  },
  {
    supplier: {
      supplierId: 'SUP-003',
      supplierName: 'Keystone Copper & Wire',
      category: 'Raw Materials',
      contactPerson: 'David Chen',
      contactEmail: 'dchen@keystonecopper.example',
      contactPhone: '+1-814-555-0124',
      location: 'Erie, PA',
      manualQualityScore: 91,
      contractLeadTimeDays: 13,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.84,
    meanLeadTime: 12,
    leadSpread: 3,
    qualityPassRate: 0.96,
    priceMultiplier: 1.0,
  },
  {
    supplier: {
      supplierId: 'SUP-004',
      supplierName: 'Horizon Metals Corp',
      category: 'Raw Materials',
      contactPerson: 'Victor Alvarez',
      contactEmail: 'valvarez@horizonmetals.example',
      contactPhone: '+1-219-555-0139',
      location: 'Gary, IN',
      manualQualityScore: 81,
      contractLeadTimeDays: 16,
      status: 'On Probation',
      isSyntheticDemo: true,
    },
    otdProbability: 0.45,
    meanLeadTime: 21,
    leadSpread: 5,
    qualityPassRate: 0.89,
    priceMultiplier: 1.16,
  },
  {
    supplier: {
      supplierId: 'SUP-005',
      supplierName: 'Atlas Fasteners & Hardware',
      category: 'Raw Materials',
      contactPerson: 'Rachel Kim',
      contactEmail: 'rkim@atlasfasteners.example',
      contactPhone: '+1-815-555-0142',
      location: 'Rockford, IL',
      manualQualityScore: 95,
      contractLeadTimeDays: 10,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.89,
    meanLeadTime: 9,
    leadSpread: 2,
    qualityPassRate: 0.98,
    priceMultiplier: 0.97,
  },
  // Packaging (4)
  {
    supplier: {
      supplierId: 'SUP-006',
      supplierName: 'Apex Corrugated Packaging',
      category: 'Packaging',
      contactPerson: 'Claire Bennett',
      contactEmail: 'cbennett@apexpack.example',
      contactPhone: '+1-614-555-0155',
      location: 'Columbus, OH',
      manualQualityScore: 97,
      contractLeadTimeDays: 7,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.96,
    meanLeadTime: 6,
    leadSpread: 2,
    qualityPassRate: 0.99,
    priceMultiplier: 0.94,
  },
  {
    supplier: {
      supplierId: 'SUP-007',
      supplierName: 'PolyShield Film & Wrap',
      category: 'Packaging',
      contactPerson: 'Trevor Grant',
      contactEmail: 'tgrant@polyshield.example',
      contactPhone: '+1-973-555-0163',
      location: 'Newark, NJ',
      manualQualityScore: 92,
      contractLeadTimeDays: 10,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.85,
    meanLeadTime: 9,
    leadSpread: 3,
    qualityPassRate: 0.96,
    priceMultiplier: 0.96,
  },
  {
    supplier: {
      supplierId: 'SUP-008',
      supplierName: 'MetroBox Packaging Group',
      category: 'Packaging',
      contactPerson: 'Sandra Ortiz',
      contactEmail: 'sortiz@metrobox.example',
      contactPhone: '+1-410-555-0171',
      location: 'Baltimore, MD',
      manualQualityScore: 79,
      contractLeadTimeDays: 14,
      status: 'On Probation',
      isSyntheticDemo: true,
    },
    otdProbability: 0.48,
    meanLeadTime: 18,
    leadSpread: 4,
    qualityPassRate: 0.88,
    priceMultiplier: 1.21,
  },
  {
    supplier: {
      supplierId: 'SUP-009',
      supplierName: 'Buckeye Timber Pallets',
      category: 'Packaging',
      contactPerson: 'Nathaniel Cole',
      contactEmail: 'ncole@buckeyepallets.example',
      contactPhone: '+1-419-555-0180',
      location: 'Toledo, OH',
      manualQualityScore: 90,
      contractLeadTimeDays: 8,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.87,
    meanLeadTime: 8,
    leadSpread: 2,
    qualityPassRate: 0.95,
    priceMultiplier: 0.99,
  },
  // Machinery (4)
  {
    supplier: {
      supplierId: 'SUP-010',
      supplierName: 'Nordik Precision CNC',
      category: 'Machinery',
      contactPerson: 'Erik Lindqvist',
      contactEmail: 'elindqvist@nordikcnc.example',
      contactPhone: '+1-313-555-0194',
      location: 'Detroit, MI',
      manualQualityScore: 98,
      contractLeadTimeDays: 14,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.93,
    meanLeadTime: 12,
    leadSpread: 2,
    qualityPassRate: 0.99,
    priceMultiplier: 0.99,
  },
  {
    supplier: {
      supplierId: 'SUP-011',
      supplierName: 'Boschler Hydraulics Co',
      category: 'Machinery',
      contactPerson: 'Katrina Weber',
      contactEmail: 'kweber@boschler.example',
      contactPhone: '+1-704-555-0205',
      location: 'Charlotte, NC',
      manualQualityScore: 92,
      contractLeadTimeDays: 15,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.83,
    meanLeadTime: 14,
    leadSpread: 3,
    qualityPassRate: 0.96,
    priceMultiplier: 1.01,
  },
  {
    supplier: {
      supplierId: 'SUP-012',
      supplierName: 'Summit Heavy Drives',
      category: 'Machinery',
      contactPerson: 'Gregory Holt',
      contactEmail: 'gholt@summitdrives.example',
      contactPhone: '+1-330-555-0211',
      location: 'Akron, OH',
      manualQualityScore: 76,
      contractLeadTimeDays: 18,
      status: 'On Probation',
      isSyntheticDemo: true,
    },
    otdProbability: 0.42,
    meanLeadTime: 24,
    leadSpread: 6,
    qualityPassRate: 0.84,
    priceMultiplier: 1.08,
  },
  {
    supplier: {
      supplierId: 'SUP-013',
      supplierName: 'Rockwell Sensors & Controls',
      category: 'Machinery',
      contactPerson: 'Priya Nair',
      contactEmail: 'pnair@rockwellsensors.example',
      contactPhone: '+1-414-555-0226',
      location: 'Milwaukee, WI',
      manualQualityScore: 95,
      contractLeadTimeDays: 11,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.9,
    meanLeadTime: 10,
    leadSpread: 2,
    qualityPassRate: 0.98,
    priceMultiplier: 0.98,
  },
  // Maintenance (4)
  {
    supplier: {
      supplierId: 'SUP-014',
      supplierName: 'Vanguard MRO Supply',
      category: 'Maintenance',
      contactPerson: 'Laura Morales',
      contactEmail: 'lmorales@vanguardmro.example',
      contactPhone: '+1-216-555-0234',
      location: 'Cleveland, OH',
      manualQualityScore: 96,
      contractLeadTimeDays: 6,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.94,
    meanLeadTime: 5,
    leadSpread: 2,
    qualityPassRate: 0.98,
    priceMultiplier: 1.03,
  },
  {
    supplier: {
      supplierId: 'SUP-015',
      supplierName: 'TriState Industrial Lubricants',
      category: 'Maintenance',
      contactPerson: 'Owen Murphy',
      contactEmail: 'omurphy@tristatelube.example',
      contactPhone: '+1-502-555-0248',
      location: 'Louisville, KY',
      manualQualityScore: 93,
      contractLeadTimeDays: 8,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.88,
    meanLeadTime: 7,
    leadSpread: 2,
    qualityPassRate: 0.97,
    priceMultiplier: 0.93,
  },
  {
    supplier: {
      supplierId: 'SUP-016',
      supplierName: 'Crestline Bearings & Seals',
      category: 'Maintenance',
      contactPerson: 'Brandon Foster',
      contactEmail: 'bfoster@crestlinebrg.example',
      contactPhone: '+1-901-555-0259',
      location: 'Memphis, TN',
      manualQualityScore: 82,
      contractLeadTimeDays: 13,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.58,
    meanLeadTime: 16,
    leadSpread: 4,
    qualityPassRate: 0.9,
    priceMultiplier: 1.15,
  },
  {
    supplier: {
      supplierId: 'SUP-017',
      supplierName: 'SafeGuard PPE & Welding',
      category: 'Maintenance',
      contactPerson: 'Angela Price',
      contactEmail: 'aprice@safeguardppe.example',
      contactPhone: '+1-713-555-0261',
      location: 'Houston, TX',
      manualQualityScore: 91,
      contractLeadTimeDays: 9,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.86,
    meanLeadTime: 9,
    leadSpread: 2,
    qualityPassRate: 0.96,
    priceMultiplier: 0.97,
  },
  // Transportation (4)
  {
    supplier: {
      supplierId: 'SUP-018',
      supplierName: 'Heartland Dedicated Logistics',
      category: 'Transportation',
      contactPerson: 'Jason Gallagher',
      contactEmail: 'jgallagher@heartlandlog.example',
      contactPhone: '+1-317-555-0277',
      location: 'Indianapolis, IN',
      manualQualityScore: 96,
      contractLeadTimeDays: 5,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.95,
    meanLeadTime: 4,
    leadSpread: 1,
    qualityPassRate: 0.99,
    priceMultiplier: 0.94,
  },
  {
    supplier: {
      supplierId: 'SUP-019',
      supplierName: 'MidContinent LTL Carriers',
      category: 'Transportation',
      contactPerson: 'Denise Howard',
      contactEmail: 'dhoward@midcontinentltl.example',
      contactPhone: '+1-314-555-0283',
      location: 'St. Louis, MO',
      manualQualityScore: 89,
      contractLeadTimeDays: 7,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.81,
    meanLeadTime: 7,
    leadSpread: 2,
    qualityPassRate: 0.95,
    priceMultiplier: 1.0,
  },
  {
    supplier: {
      supplierId: 'SUP-020',
      supplierName: 'Zenith Express Freight',
      category: 'Transportation',
      contactPerson: 'Carlos Mendez',
      contactEmail: 'cmendez@zenithexpress.example',
      contactPhone: '+1-973-555-0295',
      location: 'Elizabeth, NJ',
      manualQualityScore: 74,
      contractLeadTimeDays: 10,
      status: 'On Probation',
      isSyntheticDemo: true,
    },
    otdProbability: 0.38,
    meanLeadTime: 15,
    leadSpread: 4,
    qualityPassRate: 0.87,
    priceMultiplier: 1.14,
  },
  {
    supplier: {
      supplierId: 'SUP-021',
      supplierName: 'Atlantic Port Drayage',
      category: 'Transportation',
      contactPerson: 'Samuel Ross',
      contactEmail: 'sross@atlanticdrayage.example',
      contactPhone: '+1-912-555-0302',
      location: 'Savannah, GA',
      manualQualityScore: 88,
      contractLeadTimeDays: 8,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.82,
    meanLeadTime: 8,
    leadSpread: 2,
    qualityPassRate: 0.95,
    priceMultiplier: 1.02,
  },
  // Office Supplies (3) + 1 Onboarding/Inactive without receipts to demonstrate manual quality fallback
  {
    supplier: {
      supplierId: 'SUP-022',
      supplierName: 'Metro Print & Barcode Co',
      category: 'Office Supplies',
      contactPerson: 'Megan Foster',
      contactEmail: 'mfoster@metroprint.example',
      contactPhone: '+1-612-555-0315',
      location: 'Minneapolis, MN',
      manualQualityScore: 95,
      contractLeadTimeDays: 6,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.94,
    meanLeadTime: 5,
    leadSpread: 1,
    qualityPassRate: 0.98,
    priceMultiplier: 0.92,
  },
  {
    supplier: {
      supplierId: 'SUP-023',
      supplierName: 'Enterprise Workspace Direct',
      category: 'Office Supplies',
      contactPerson: 'Kevin Zhao',
      contactEmail: 'kzhao@ewdirect.example',
      contactPhone: '+1-617-555-0328',
      location: 'Boston, MA',
      manualQualityScore: 89,
      contractLeadTimeDays: 7,
      status: 'Active',
      isSyntheticDemo: true,
    },
    otdProbability: 0.85,
    meanLeadTime: 7,
    leadSpread: 2,
    qualityPassRate: 0.96,
    priceMultiplier: 1.12,
  },
  {
    supplier: {
      supplierId: 'SUP-024',
      supplierName: 'ErgoWork Workplace Solutions',
      category: 'Office Supplies',
      contactPerson: 'Olivia Harper',
      contactEmail: 'oharper@ergowork.example',
      contactPhone: '+1-616-555-0339',
      location: 'Grand Rapids, MI',
      manualQualityScore: 86,
      contractLeadTimeDays: 10,
      status: 'Inactive',
      isSyntheticDemo: true,
    },
    otdProbability: 0.82,
    meanLeadTime: 9,
    leadSpread: 2,
    qualityPassRate: 0.95,
    priceMultiplier: 1.0,
  },
];

const CATALOG_ITEMS: CatalogTemplate[] = [
  // Raw Materials (includes comparable multi-supplier SKUs)
  {
    itemCode: 'RM-SS304',
    itemDescription: '304 Stainless Steel Sheet (4x8 ft)',
    category: 'Raw Materials',
    unitOfMeasure: 'sheet',
    baseUnitPrice: 148,
    minQty: 40,
    maxQty: 140,
    supplierIds: ['SUP-001', 'SUP-004'],
    hasBaselineProb: 0.8,
  },
  {
    itemCode: 'RM-AL6061',
    itemDescription: '6061-T6 Aluminum Plate (10mm)',
    category: 'Raw Materials',
    unitOfMeasure: 'plate',
    baseUnitPrice: 215,
    minQty: 25,
    maxQty: 90,
    supplierIds: ['SUP-002', 'SUP-004'],
    hasBaselineProb: 0.75,
  },
  {
    itemCode: 'RM-CU-WIRE',
    itemDescription: 'Oxygen-Free Copper Busbar Wire',
    category: 'Raw Materials',
    unitOfMeasure: 'spool',
    baseUnitPrice: 310,
    minQty: 15,
    maxQty: 60,
    supplierIds: ['SUP-003', 'SUP-001'],
    hasBaselineProb: 0.7,
  },
  {
    itemCode: 'RM-FAST-M10',
    itemDescription: 'Grade 8.8 Hex Flange Bolt Kit (1000-pk)',
    category: 'Raw Materials',
    unitOfMeasure: 'case',
    baseUnitPrice: 88,
    minQty: 25,
    maxQty: 100,
    supplierIds: ['SUP-005', 'SUP-004'],
    hasBaselineProb: 0.65,
  },
  // Packaging
  {
    itemCode: 'PK-CTN-LG',
    itemDescription: 'Heavy-Duty Corrugated Shipping Cartons',
    category: 'Packaging',
    unitOfMeasure: 'box',
    baseUnitPrice: 2.6,
    minQty: 800,
    maxQty: 3200,
    supplierIds: ['SUP-006', 'SUP-008'],
    hasBaselineProb: 0.8,
  },
  {
    itemCode: 'PK-FILM-18',
    itemDescription: 'Industrial Stretch Wrap Film (18 in)',
    category: 'Packaging',
    unitOfMeasure: 'roll',
    baseUnitPrice: 19.5,
    minQty: 80,
    maxQty: 260,
    supplierIds: ['SUP-007', 'SUP-008'],
    hasBaselineProb: 0.75,
  },
  {
    itemCode: 'PK-PLT-EUR',
    itemDescription: 'Heat-Treated Hardwood Pallets (48x40)',
    category: 'Packaging',
    unitOfMeasure: 'pallet',
    baseUnitPrice: 24.0,
    minQty: 120,
    maxQty: 380,
    supplierIds: ['SUP-009', 'SUP-006'],
    hasBaselineProb: 0.6,
  },
  // Machinery
  {
    itemCode: 'MC-SPINDLE-40',
    itemDescription: 'High-Torque CNC Spindle Assembly',
    category: 'Machinery',
    unitOfMeasure: 'unit',
    baseUnitPrice: 4850,
    minQty: 1,
    maxQty: 4,
    supplierIds: ['SUP-010', 'SUP-012'],
    hasBaselineProb: 0.5,
  },
  {
    itemCode: 'MC-HYD-VALVE',
    itemDescription: 'Proportional Hydraulic Press Valve',
    category: 'Machinery',
    unitOfMeasure: 'unit',
    baseUnitPrice: 1240,
    minQty: 3,
    maxQty: 10,
    supplierIds: ['SUP-011', 'SUP-012'],
    hasBaselineProb: 0.55,
  },
  {
    itemCode: 'MC-SENS-OPT',
    itemDescription: 'Optical Line Proximity Sensor Array',
    category: 'Machinery',
    unitOfMeasure: 'kit',
    baseUnitPrice: 690,
    minQty: 4,
    maxQty: 16,
    supplierIds: ['SUP-013', 'SUP-010'],
    hasBaselineProb: 0.65,
  },
  // Maintenance
  {
    itemCode: 'MN-LUBE-55',
    itemDescription: 'ISO VG 46 Hydraulic Oil (55 gal Drum)',
    category: 'Maintenance',
    unitOfMeasure: 'drum',
    baseUnitPrice: 435,
    minQty: 4,
    maxQty: 18,
    supplierIds: ['SUP-015', 'SUP-014'],
    hasBaselineProb: 0.75,
  },
  {
    itemCode: 'MN-BRG-6205',
    itemDescription: 'Deep Groove Precision Bearing Kit',
    category: 'Maintenance',
    unitOfMeasure: 'kit',
    baseUnitPrice: 38,
    minQty: 35,
    maxQty: 150,
    supplierIds: ['SUP-014', 'SUP-016'],
    hasBaselineProb: 0.7,
  },
  {
    itemCode: 'MN-PPE-WLD',
    itemDescription: 'Auto-Darkening Welding Helmets & Gloves Set',
    category: 'Maintenance',
    unitOfMeasure: 'set',
    baseUnitPrice: 165,
    minQty: 10,
    maxQty: 45,
    supplierIds: ['SUP-017', 'SUP-014'],
    hasBaselineProb: 0.6,
  },
  // Transportation
  {
    itemCode: 'TR-LTL-MW',
    itemDescription: 'Midwest Regional LTL Pallet Freight',
    category: 'Transportation',
    unitOfMeasure: 'shipment',
    baseUnitPrice: 410,
    minQty: 4,
    maxQty: 16,
    supplierIds: ['SUP-018', 'SUP-020'],
    hasBaselineProb: 0.75,
  },
  {
    itemCode: 'TR-DRAY-40',
    itemDescription: '40ft Container Port Drayage Service',
    category: 'Transportation',
    unitOfMeasure: 'trip',
    baseUnitPrice: 920,
    minQty: 2,
    maxQty: 8,
    supplierIds: ['SUP-021', 'SUP-019', 'SUP-020'],
    hasBaselineProb: 0.65,
  },
  // Office Supplies
  {
    itemCode: 'OF-LBL-4X6',
    itemDescription: 'Thermal Shipping Labels (Case of 10k)',
    category: 'Office Supplies',
    unitOfMeasure: 'case',
    baseUnitPrice: 98,
    minQty: 10,
    maxQty: 40,
    supplierIds: ['SUP-022', 'SUP-023'],
    hasBaselineProb: 0.75,
  },
  {
    itemCode: 'OF-CHAIR-ERG',
    itemDescription: 'Plant Supervisor Ergonomic Task Chairs',
    category: 'Office Supplies',
    unitOfMeasure: 'unit',
    baseUnitPrice: 285,
    minQty: 3,
    maxQty: 12,
    supplierIds: ['SUP-023', 'SUP-024'],
    hasBaselineProb: 0.5,
  },
];

const DEPARTMENTS = [
  'Production Line A',
  'Production Line B',
  'Assembly & Finishing',
  'Plant Maintenance',
  'Warehouse & Dispatch',
  'Quality Assurance',
  'Operations Admin',
];

const REQUESTERS = [
  'R. Kowalski',
  'M. Patel',
  'L. Ramirez',
  'J. Thompson',
  'A. Deshmukh',
  'S. Nakamura',
  'T. Okafor',
];

export function generateSyntheticDemoDataset(
  anchorDateISO?: string
): ProcurementDataset {
  const rng = createRng(20261125);
  const referenceDate = anchorDateISO ?? todayISO();
  const profileMap = new Map(SUPPLIER_PROFILES.map((p) => [p.supplier.supplierId, p]));

  const purchaseOrders: PurchaseOrder[] = [];
  const goodsReceipts: GoodsReceipt[] = [];
  const requisitions: Requisition[] = [];

  const randInt = (min: number, max: number) =>
    Math.floor(rng() * (max - min + 1)) + min;

  // Generate 186 POs across ~370 days ending near referenceDate
  // First 164 historical POs (-365 to -16 days) + 22 recent/current-cycle POs (-15 to -1 days)
  const totalPosToGenerate = 186;

  for (let i = 1; i <= totalPosToGenerate; i++) {
    const template = CATALOG_ITEMS[(i - 1) % CATALOG_ITEMS.length];
    const supplierId =
      template.supplierIds[Math.floor(rng() * template.supplierIds.length)];
    const profile = profileMap.get(supplierId)!;

    // Spread chronologically from -365 days up to -1 days
    const progress = (i - 1) / (totalPosToGenerate - 1);
    const baseOffsetDays = Math.round(-365 + progress * 363);
    const jitterDays = randInt(-3, 3);
    const orderDate = addDaysISO(
      referenceDate,
      Math.min(-1, Math.max(-368, baseOffsetDays + jitterDays))
    );

    const hasRequisition = rng() < 0.88; // ~12% missing requisition dates to exercise missing-data logic
    const reqNum = hasRequisition
      ? `REQ-${orderDate.slice(0, 4)}-${String(1000 + i).padStart(4, '0')}`
      : '';
    const cycleDays = randInt(1, 7);
    const approvalGap = randInt(0, 2);
    const poApprovalDate = hasRequisition ? addDaysISO(orderDate, -approvalGap) : null;
    const requisitionDate =
      hasRequisition && poApprovalDate ? addDaysISO(poApprovalDate, -cycleDays) : null;

    const poNumber = `PO-${orderDate.slice(0, 4)}-${String(2000 + i).padStart(4, '0')}`;

    const orderQuantity = randInt(template.minQty, template.maxQty);
    const marketNoise = 0.96 + rng() * 0.08;
    const unitPrice = roundTo(
      template.baseUnitPrice * profile.priceMultiplier * marketNoise,
      2
    );

    // Explicit baseline price only when contract baseline exists
    let baselineUnitPrice: number | null = null;
    if (rng() < template.hasBaselineProb) {
      // Good/negotiated suppliers beat baseline by 3-9%; pricey vendors may be near or above baseline
      const baselineFactor =
        profile.priceMultiplier <= 1.0
          ? 1.04 + rng() * 0.07
          : 0.97 + rng() * 0.04;
      baselineUnitPrice = roundTo(unitPrice * baselineFactor, 2);
    }

    const totalOrderValue = roundTo(orderQuantity * unitPrice, 2);
    const promisedLead = Math.max(
      3,
      profile.supplier.contractLeadTimeDays ?? profile.meanLeadTime
    );
    const expectedDeliveryDate = addDaysISO(orderDate, promisedLead);

    // Determine realistic status based on position relative to referenceDate
    let poStatus: POStatus;
    let actualDeliveryDate: string | null = null;
    let quantityReceived: number | null = null;
    let paymentStatus: PaymentStatus;

    const isRecent = i > totalPosToGenerate - 24;

    if (!isRecent) {
      const roll = rng();
      if (roll < 0.045) {
        poStatus = 'Cancelled';
        paymentStatus = 'Unpaid';
      } else if (roll < 0.095 && i > totalPosToGenerate - 55) {
        // Keep a few recent-month Partial or Overdue Ordered POs
        if (rng() < 0.55) {
          poStatus = 'Partially Delivered';
          const partialQty = Math.max(1, Math.round(orderQuantity * (0.4 + rng() * 0.4)));
          quantityReceived = partialQty;
          paymentStatus = 'Partially Paid';
        } else {
          poStatus = 'Ordered';
          quantityReceived = 0;
          paymentStatus = 'Unpaid';
        }
      } else {
        poStatus = 'Delivered';
        const isOnTime = rng() < profile.otdProbability;
        let actualLead: number;
        if (isOnTime) {
          // Delivered 0 to 3 days early or exact
          actualLead = Math.max(2, promisedLead - randInt(0, 3));
        } else {
          // Delivered 2 to 13 days late
          actualLead = promisedLead + randInt(2, 13);
        }
        const candidateActual = addDaysISO(orderDate, actualLead);
        actualDeliveryDate =
          candidateActual > referenceDate ? referenceDate : candidateActual;

        // Occasional slight short-shipment even on closed POs (96-100%)
        const shortShip = rng() < 0.08;
        quantityReceived = shortShip
          ? Math.max(1, Math.round(orderQuantity * (0.93 + rng() * 0.05)))
          : orderQuantity;

        const payRoll = rng();
        if (payRoll < 0.78) paymentStatus = 'Paid';
        else if (payRoll < 0.9) paymentStatus = 'Partially Paid';
        else if (payRoll < 0.96) paymentStatus = 'Unpaid';
        else paymentStatus = 'Overdue';
      }
    } else {
      // Recent 24 POs: realistic active pipeline (Pending, Approved, Ordered on-track, Ordered overdue, Partial, Delivered)
      const slot = i % 6;
      if (slot === 0) {
        poStatus = 'Pending';
        paymentStatus = 'Unpaid';
      } else if (slot === 1) {
        poStatus = 'Approved';
        paymentStatus = 'Unpaid';
      } else if (slot === 2) {
        // Ordered and still on track (expected date strictly in future)
        poStatus = 'Ordered';
        paymentStatus = 'Unpaid';
      } else if (slot === 3) {
        // Ordered or Partial and overdue if expected date already passed
        poStatus = rng() < 0.5 ? 'Ordered' : 'Partially Delivered';
        quantityReceived =
          poStatus === 'Partially Delivered'
            ? Math.max(1, Math.round(orderQuantity * 0.5))
            : 0;
        paymentStatus = poStatus === 'Partially Delivered' ? 'Partially Paid' : 'Unpaid';
      } else if (slot === 4) {
        poStatus = 'Partially Delivered';
        quantityReceived = Math.max(1, Math.round(orderQuantity * 0.6));
        paymentStatus = 'Partially Paid';
      } else {
        poStatus = 'Delivered';
        const candidateActual = addDaysISO(
          orderDate,
          Math.max(2, Math.min(promisedLead, 9))
        );
        actualDeliveryDate =
          candidateActual > referenceDate ? referenceDate : candidateActual;
        quantityReceived = orderQuantity;
        paymentStatus = rng() < 0.6 ? 'Paid' : 'Unpaid';
      }
    }

    // Ensure Pending/Approved/On-Track Ordered recent orders have future expectedDeliveryDate
    let finalExpectedDate = expectedDeliveryDate;
    if (
      isRecent &&
      (poStatus === 'Pending' || poStatus === 'Approved' || (poStatus === 'Ordered' && i % 6 === 2))
    ) {
      if (finalExpectedDate <= referenceDate) {
        finalExpectedDate = addDaysISO(referenceDate, randInt(5, 18));
      }
    }
    // Force slot 3 recent orders to be genuinely overdue from a problem or mid supplier
    if (isRecent && i % 6 === 3 && finalExpectedDate >= referenceDate) {
      finalExpectedDate = addDaysISO(referenceDate, -randInt(3, 12));
    }

    const po: PurchaseOrder = {
      poNumber,
      requisitionNumber: reqNum,
      supplierId: profile.supplier.supplierId,
      supplierName: profile.supplier.supplierName,
      category: template.category,
      itemCode: template.itemCode,
      itemDescription: template.itemDescription,
      unitOfMeasure: template.unitOfMeasure,
      orderQuantity,
      unitPrice,
      baselineUnitPrice,
      totalOrderValue,
      orderDate,
      requisitionDate,
      poApprovalDate,
      expectedDeliveryDate: finalExpectedDate,
      actualDeliveryDate,
      quantityReceived,
      poStatus,
      paymentStatus,
      notes:
        poStatus === 'Partially Delivered'
          ? 'Partial shipment received; balance backordered.'
          : poStatus === 'Cancelled'
            ? 'Cancelled due to specification revision.'
            : undefined,
      isSyntheticDemo: true,
    };

    purchaseOrders.push(po);

    if (hasRequisition && requisitionDate) {
      requisitions.push({
        requisitionNumber: reqNum,
        requisitionDate,
        approvalDate: poApprovalDate,
        department: DEPARTMENTS[i % DEPARTMENTS.length],
        requestedBy: REQUESTERS[i % REQUESTERS.length],
        category: template.category,
        itemDescription: template.itemDescription,
        estimatedBudget: roundTo(totalOrderValue * 1.05, 2),
        status: poStatus === 'Pending' ? 'Approved' : 'Converted to PO',
        linkedPoNumber: poNumber,
        isSyntheticDemo: true,
      });
    }

    // Generate Goods Receipt for Delivered & Partially Delivered orders
    // Skip Goods Receipts for SUP-024 (Inactive) to clearly showcase manual quality vs receipt quality distinction
    if (
      (poStatus === 'Delivered' || poStatus === 'Partially Delivered') &&
      quantityReceived !== null &&
      quantityReceived > 0 &&
      profile.supplier.supplierId !== 'SUP-024'
    ) {
      const grDate =
        actualDeliveryDate ??
        (orderDate < referenceDate ? addDaysISO(orderDate, Math.max(3, Math.round(promisedLead * 0.7))) : referenceDate);
      const safeGrDate = grDate > referenceDate ? referenceDate : grDate;
      const passRatio = Math.min(1, Math.max(0.8, profile.qualityPassRate - rng() * 0.02));
      const accepted =
        rng() < 0.78
          ? quantityReceived
          : Math.max(0, Math.round(quantityReceived * passRatio));
      const rejected = Math.max(0, quantityReceived - accepted);

      goodsReceipts.push({
        receiptId: `GRN-${String(5000 + goodsReceipts.length + 1).padStart(4, '0')}`,
        poNumber,
        supplierId: profile.supplier.supplierId,
        receiptDate: safeGrDate,
        quantityReceived,
        quantityAccepted: accepted,
        quantityRejected: rejected,
        inspectionStatus:
          rejected === 0 ? 'Passed' : accepted > 0 ? 'Partial Pass' : 'Failed',
        qualityNotes:
          rejected > 0
            ? `${rejected} unit(s) failed incoming QA tolerance inspection.`
            : 'Passed incoming QA dimensional & spec verification.',
        isSyntheticDemo: true,
      });
    }
  }

  // Add a few standalone Pending Approval / Open Requisitions
  for (let r = 1; r <= 6; r++) {
    const reqDate = addDaysISO(referenceDate, -randInt(1, 9));
    const cat = CATALOG_ITEMS[(r * 3) % CATALOG_ITEMS.length];
    requisitions.push({
      requisitionNumber: `REQ-${referenceDate.slice(0, 4)}-OPEN-${r}`,
      requisitionDate: reqDate,
      approvalDate: r <= 2 ? null : addDaysISO(reqDate, 2),
      department: DEPARTMENTS[r % DEPARTMENTS.length],
      requestedBy: REQUESTERS[r % REQUESTERS.length],
      category: cat.category,
      itemDescription: cat.itemDescription,
      estimatedBudget: roundTo(cat.baseUnitPrice * cat.minQty * 1.1, 2),
      status: r <= 2 ? 'Pending Approval' : 'Approved',
      linkedPoNumber: null,
      isSyntheticDemo: true,
    });
  }

  return {
    purchaseOrders,
    suppliers: SUPPLIER_PROFILES.map((p) => ({ ...p.supplier })),
    goodsReceipts,
    requisitions,
    settings: { ...DEFAULT_SETTINGS },
    lastUpdatedAt: new Date().toISOString(),
  };
}
