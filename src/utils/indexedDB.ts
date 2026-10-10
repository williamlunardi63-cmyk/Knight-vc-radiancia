export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('PantheonVideosDB', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains('videos')) {
        db.createObjectStore('videos', { keyPath: 'recordId' });
      }
    };
  });
};

export const saveVideoBlob = async (recordId: string, blobUrl: string): Promise<void> => {
  try {
    // Fetch blob from blobUrl
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    
    const db = await initDB();
    const transaction = db.transaction('videos', 'readwrite');
    const store = transaction.objectStore('videos');
    store.put({ recordId, blob, timestamp: Date.now() });
  } catch (error) {
    console.error('Failed to save video to IndexedDB', error);
  }
};

export const getVideoBlobUrl = async (recordId: string): Promise<string | null> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('videos', 'readonly');
      const store = transaction.objectStore('videos');
      const request = store.get(recordId);
      
      request.onsuccess = () => {
        if (request.result && request.result.blob) {
          const url = URL.createObjectURL(request.result.blob);
          resolve(url);
        } else {
          resolve(null);
        }
      };
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('Failed to get video from IndexedDB', error);
    return null;
  }
};
