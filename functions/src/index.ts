import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';

initializeApp();

const APP_BASE_URL = 'https://blue5j.github.io/tayyib-poultry-farms/';
const CHAT_LINK = `${APP_BASE_URL}#chat`;
const CHAT_PATH = '/tayyib-poultry-farms/#chat';

interface ChatMessageDoc {
  text?: string;
  senderUid?: string;
  senderName?: string;
  attachment?: {
    label?: string;
    type?: string;
  } | null;
}

interface FcmTokenDoc {
  uid?: string;
  token?: string;
}

export const notifyOnNewChatMessage = onDocumentCreated(
  'messages/{messageId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const messageId = event.params.messageId;
    const msg = snap.data() as ChatMessageDoc;
    const senderUid = msg.senderUid || '';
    const senderName = msg.senderName || 'Tayyib Poultry Farms';
    const body =
      (msg.text && msg.text.trim()) ||
      (msg.attachment && msg.attachment.label) ||
      'Shared a farm update';

    const db = getFirestore();
    const tokensSnap = await db.collection('fcmTokens').get();
    if (tokensSnap.empty) return;

    const recipients: Array<{ docId: string; token: string }> = [];
    for (const tokenDoc of tokensSnap.docs) {
      const data = tokenDoc.data() as FcmTokenDoc;
      if (data.token && data.uid !== senderUid) {
        recipients.push({ docId: tokenDoc.id, token: data.token });
      }
    }

    if (recipients.length === 0) return;

    const messaging = getMessaging();
    const staleDocIds: string[] = [];

    // Send in chunks of 500 (FCM multicast limit)
    for (let i = 0; i < recipients.length; i += 500) {
      const chunk = recipients.slice(i, i + 500);
      const response = await messaging.sendEachForMulticast({
        tokens: chunk.map((r) => r.token),
        notification: {
          title: senderName,
          body,
        },
        data: {
          messageId,
          senderName,
          body,
          link: CHAT_PATH,
        },
        webpush: {
          fcmOptions: {
            link: CHAT_LINK,
          },
        },
      });

      response.responses.forEach((res, idx) => {
        if (
          !res.success &&
          res.error &&
          (res.error.code === 'messaging/registration-token-not-registered' ||
            res.error.code === 'messaging/invalid-registration-token')
        ) {
          staleDocIds.push(chunk[idx].docId);
        }
      });
    }

    // Prune invalid / unregistered tokens
    if (staleDocIds.length > 0) {
      const batch = db.batch();
      for (const docId of staleDocIds) {
        batch.delete(db.collection('fcmTokens').doc(docId));
      }
      await batch.commit();
    }
  }
);
