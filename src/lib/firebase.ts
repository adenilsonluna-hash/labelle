import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAPPED_ADMIN_EMAIL = 'adenilsonluna@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

// Run startup connection verification
void testConnection();

export async function signInWithGoogleAdmin(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function isVerifiedAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email === BOOTSTRAPPED_ADMIN_EMAIL;
}

export function serializeTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function fetchPublicCatalogFromFirestore() {
  try {
    const [settingsSnap, catsSnap, prodsSnap] = await Promise.all([
      getDoc(doc(db, 'storeSettings', 'public')),
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(query(collection(db, 'products'), where('active', '==', true), limit(100))),
    ]);

    return {
      settings: settingsSnap.exists() ? settingsSnap.data() : null,
      categories: catsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTimestamp(d.data().createdAt),
        updatedAt: serializeTimestamp(d.data().updatedAt),
      })),
      products: prodsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTimestamp(d.data().createdAt),
        updatedAt: serializeTimestamp(d.data().updatedAt),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAdminCollection<T>(collectionName: string, maxDocs = 100): Promise<T[]> {
  try {
    const snap = await getDocs(
      query(collection(db, collectionName), orderBy('createdAt', 'desc'), limit(maxDocs))
    );
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        id: d.id,
        ...raw,
        createdAt: serializeTimestamp(raw.createdAt),
        updatedAt: raw.updatedAt ? serializeTimestamp(raw.updatedAt) : undefined,
      } as T;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function createFirestoreDoc(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  includeUpdatedAt = true
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const cleanPayload: Record<string, unknown> = {
      ...payload,
      createdAt: serverTimestamp(),
    };
    if (includeUpdatedAt) {
      cleanPayload.updatedAt = serverTimestamp();
    }
    await setDoc(doc(db, collectionName, docId), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreDoc(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertSettingsDoc(
  docId: 'public' | 'private',
  payload: Record<string, unknown>
): Promise<void> {
  const path = `storeSettings/${docId}`;
  try {
    await setDoc(doc(db, 'storeSettings', docId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFirestoreDoc(collectionName: string, docId: string): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSubcollectionDocs<T>(
  parentCollection: string,
  parentId: string,
  subcollection: string,
  maxDocs = 80
): Promise<T[]> {
  const path = `${parentCollection}/${parentId}/${subcollection}`;
  try {
    const snap = await getDocs(
      query(
        collection(db, parentCollection, parentId, subcollection),
        orderBy('createdAt', 'asc'),
        limit(maxDocs)
      )
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
      createdAt: serializeTimestamp(d.data().createdAt),
    })) as T[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubcollectionDoc(
  parentCollection: string,
  parentId: string,
  subcollection: string,
  docId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const path = `${parentCollection}/${parentId}/${subcollection}/${docId}`;
  try {
    await setDoc(doc(db, parentCollection, parentId, subcollection, docId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
