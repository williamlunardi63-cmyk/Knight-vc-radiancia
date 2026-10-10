import { db } from '../lib/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { saveVideoBlob, getVideoBlobUrl as getLocalVideoBlobUrl } from './indexedDB';

const CHUNK_SIZE = 800000; // ~800KB chunk size to stay safely under 1MB Firestore limit

export const uploadVideoToCloud = async (recordId: string, blobUrl: string): Promise<boolean> => {
  try {
    // 1. Save locally first so the user themselves can view it instantly
    await saveVideoBlob(recordId, blobUrl);

    // 2. Fetch the blob and convert to base64
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64data = reader.result as string;
        
        const chunks: string[] = [];
        let i = 0;
        while (i < base64data.length) {
          chunks.push(base64data.substring(i, i + CHUNK_SIZE));
          i += CHUNK_SIZE;
        }
        
        try {
          // Upload all chunks
          for (let j = 0; j < chunks.length; j++) {
            const chunkDocRef = doc(db, 'replay_videos', `${recordId}_${j}`);
            await setDoc(chunkDocRef, {
              recordId,
              index: j,
              total: chunks.length,
              data: chunks[j],
              timestamp: Date.now()
            });
          }
          console.log(`Video uploaded to cloud successfully in ${chunks.length} chunks.`);
          resolve(true);
        } catch (e) {
          console.error("Error uploading chunks to Firestore", e);
          resolve(false);
        }
      };
    });
  } catch (error) {
    console.error('Failed to upload video to cloud', error);
    return false;
  }
};

function base64ToBlob(base64: string, mimeType: string = 'video/webm') {
  // Extract data type and raw base64 data
  const parts = base64.split(';base64,');
  const contentType = parts.length > 1 && parts[0].includes(':') ? parts[0].split(':')[1] : mimeType;
  const raw = window.atob(parts.length > 1 ? parts[1] : parts[0]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);

  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }

  return new Blob([uInt8Array], { type: contentType });
}

export const downloadVideoFromCloud = async (recordId: string): Promise<string | null> => {
  try {
    // First, try to see if we have it locally in IndexedDB (faster)
    const localUrl = await getLocalVideoBlobUrl(recordId);
    if (localUrl) {
      console.log('Video found locally in IndexedDB');
      return localUrl;
    }

    // Otherwise, fetch from Cloud (Firestore)
    console.log('Fetching video from Cloud Firestore...');
    const chunk0Ref = doc(db, 'replay_videos', `${recordId}_0`);
    const chunk0Snap = await getDoc(chunk0Ref);
    
    if (!chunk0Snap.exists()) {
      return null; // No video available
    }
    
    const chunk0Data = chunk0Snap.data();
    const total = chunk0Data.total || 1;
    let base64String = chunk0Data.data;
    
    for (let i = 1; i < total; i++) {
      const chunkRef = doc(db, 'replay_videos', `${recordId}_${i}`);
      const chunkSnap = await getDoc(chunkRef);
      if (chunkSnap.exists()) {
        base64String += chunkSnap.data().data;
      } else {
        // Missing a chunk, video is corrupted
        console.error(`Missing video chunk ${i} for record ${recordId}`);
        return null; 
      }
    }
    
    // Convert base64 back to blob URL
    const blob = base64ToBlob(base64String);
    const url = URL.createObjectURL(blob);
    
    // Save locally so we don't have to download it again next time
    await saveVideoBlob(recordId, url);
    
    return url;
  } catch (e) {
    console.error('Failed to download video from cloud', e);
    return null;
  }
};
