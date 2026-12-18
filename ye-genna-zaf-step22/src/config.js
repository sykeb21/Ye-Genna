import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));

function parseBankAccounts(raw) {
  if (!raw) {
    return [
      {
        bank: 'Commercial Bank of Ethiopia (CBE)',
        account: '1000XXXXXXXXX',
        holder: 'Your Full Name'
      }
    ];
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item) => item && item.bank && item.account)
        .map((item) => ({
          bank: String(item.bank),
          account: String(item.account),
          holder: String(item.holder || '')
        }));
    }
  } catch {
    // Fall back to empty list if malformed JSON
  }
  return [];
}

export function getConfig() {
  const port = Number.parseInt(process.env.PORT || '3080', 10) || 3080;
  const host = process.env.HOST || '0.0.0.0';
  const dbPath = path.resolve(ROOT_DIR, process.env.DB_PATH || './data/genna.db');
  const appUrl = (process.env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, '');

  const telebirrNumber = (process.env.TELEBIRR_NUMBER ?? '+251 9XX XXX XXX').trim();
  const telebirrName = (process.env.TELEBIRR_ACCOUNT_NAME ?? 'Your Full Name').trim();
  const bankAccounts = parseBankAccounts(process.env.BANK_ACCOUNTS);

  return {
    port,
    host,
    dbPath,
    appUrl,
    unlockPresets: {
      genna: '2027-01-07T00:00:00+03:00',
      christmas: '2026-12-25T00:00:00+03:00'
    },
    creatorSupport: {
      creatorName: process.env.CREATOR_NAME || 'Your Name',
      creatorRole: process.env.CREATOR_ROLE || 'Built in Addis Ababa',
      bio:
        process.env.CREATOR_BIO ||
        'Free 3D Genna tree app for the Habesha community. Enjoying it? Buy me a Buna!',
      telegramHandle: (process.env.CREATOR_TELEGRAM || '').replace(/^@/, ''),
      yebunaUrl: (process.env.YEBUNA_URL || '').trim(),
      telebirr: telebirrNumber
        ? {
            number: telebirrNumber,
            holder: telebirrName
          }
        : null,
      banks: bankAccounts,
      tiers: [
        { id: 'buna', amountEtb: 50, labelEn: 'One Buna', labelAm: 'አንድ ሲኒ ቡና', icon: '☕' },
        { id: 'kolo', amountEtb: 150, labelEn: 'Buna & Kolo', labelAm: 'ቡና እና ቆሎ', icon: '🍿' },
        { id: 'jebena', amountEtb: 500, labelEn: 'Full Jebena', labelAm: 'ሙሉ ጀበና', icon: '🫖' }
      ],
      isPlaceholder:
        telebirrNumber.includes('XXX') ||
        bankAccounts.some((b) => String(b.account).includes('XXXX'))
    }
  };
}
