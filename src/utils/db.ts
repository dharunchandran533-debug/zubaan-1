import {
  AgreementTerms,
  CheckInEntry,
  ConsentShareRecord,
  DocumentCheck,
  LanguageCode,
  LedgerEntry,
  ReadBackState,
  SealedEvidence,
  StepId,
  TranscriptEntry,
  VerificationState,
} from '../types';

export interface StoredAgreementRecord {
  agreementId: string;
  updatedAt: number;
  status: 'confirmed' | 'sealed';
  currentStep: StepId;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  transcript: TranscriptEntry[];
  terms: AgreementTerms;
  readBack: ReadBackState;
  verification: VerificationState;
  documentCheck: DocumentCheck;
  sealed: SealedEvidence | null;
  checkIns: CheckInEntry[];
  ledger?: LedgerEntry[];
  consentLogs?: ConsentShareRecord[];
  caseNotes: string;
}

const DB_NAME = 'zubaan-agreements-db';
const DB_VERSION = 1;
const STORE_NAME = 'agreements';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: 'agreementId',
          });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveAgreementToDb(
  record: StoredAgreementRecord
): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);

      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function getAllAgreementsFromDb(): Promise<
  StoredAgreementRecord[]
> {
  const db = await openDatabase();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        db.close();
        const items = (req.result as StoredAgreementRecord[]) || [];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function deleteAgreementFromDb(
  agreementId: string
): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(agreementId);

      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}
