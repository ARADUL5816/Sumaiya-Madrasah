import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import appletFirebaseConfig from '../../firebase-applet-config.json';
import { parseBackupJSON, type MadrasahBackupPayload } from './storage';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;
export const DRIVE_BACKUP_FILENAME = 'sumaiya-madrasah-auto-backup.json';
const SECONDARY_APP_NAME = 'sumaiya-google-drive-auth';

let driveApp: FirebaseApp | null = null;
let driveAuth: Auth | null = null;
let isSigningIn = false;
// Access token is strictly cached in memory (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

function getDriveAuth(): Auth {
  if (driveAuth) return driveAuth;
  driveApp = getApps().some((a) => a.name === SECONDARY_APP_NAME)
    ? getApp(SECONDARY_APP_NAME)
    : initializeApp(appletFirebaseConfig, SECONDARY_APP_NAME);
  driveAuth = getAuth(driveApp);
  return driveAuth;
}

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
): () => void {
  const auth = getDriveAuth();
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  const auth = getDriveAuth();
  const provider = createGoogleProvider();
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('NO_ACCESS_TOKEN');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleDrive(): Promise<void> {
  const auth = getDriveAuth();
  cachedAccessToken = null;
  await signOut(auth);
}

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'UNAUTHORIZED') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError('UNAUTHORIZED');
  }
  if (!res.ok) {
    let detail = '';
    try {
      const text = await res.text();
      detail = text.slice(0, 200);
    } catch {
      // ignore body read error
    }
    throw new Error(`Drive API error (${res.status})${detail ? `: ${detail}` : ''}`);
  }
  return res;
}

export async function listDriveBackupFiles(accessToken: string): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(
    "trashed = false and mimeType = 'application/json' and name contains 'sumaiya-madrasah'",
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,size)');
  const orderBy = encodeURIComponent('modifiedTime desc');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=${orderBy}&pageSize=20`;

  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
  const data = (await res.json()) as { files?: DriveBackupFile[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function findPrimaryDriveBackup(accessToken: string): Promise<DriveBackupFile | null> {
  const q = encodeURIComponent(`trashed = false and name = '${DRIVE_BACKUP_FILENAME}'`);
  const fields = encodeURIComponent('files(id,name,modifiedTime,size)');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=1`;

  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
  const data = (await res.json()) as { files?: DriveBackupFile[] };
  return data.files && data.files.length > 0 ? data.files[0]! : null;
}

export async function saveBackupToDrive(
  accessToken: string,
  payload: MadrasahBackupPayload,
  existingFileId?: string | null,
): Promise<DriveBackupFile> {
  const jsonContent = JSON.stringify(payload, null, 2);

  if (existingFileId) {
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=media&fields=id,name,modifiedTime,size`;
    const res = await handleDriveResponse(
      await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: jsonContent,
      }),
    );
    return (await res.json()) as DriveBackupFile;
  }

  const boundary = 'sumaiya_drive_backup_boundary_' + Date.now();
  const metadata = {
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
    description: 'হযরত সুমাইয়া (রা.) নূরানী মাদরাসা — স্বয়ংক্রিয় ব্যাকআপ ফাইল',
  };
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const createUrl =
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size';
  const res = await handleDriveResponse(
    await fetch(createUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }),
  );
  return (await res.json()) as DriveBackupFile;
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string,
): Promise<MadrasahBackupPayload> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
  const text = await res.text();
  const parsed = parseBackupJSON(text);
  if (!parsed) {
    throw new Error('INVALID_BACKUP_JSON');
  }
  return parsed;
}

export async function deleteDriveBackup(accessToken: string, fileId: string): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
  await handleDriveResponse(
    await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
}
