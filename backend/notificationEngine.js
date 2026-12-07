const crypto = require('crypto');

/**
 * SETU In-App Notification Engine
 * Stores & queries role-safe notifications across MongoDB Atlas and database.json fallback.
 */
function buildActorReadKey(user) {
  if (!user) return 'guest';
  return String(user.userId || user.id || user.setuId || user.phone || user.role || 'guest');
}

function canActorSeeNotification(n, user) {
  if (!user) return false;
  const role = String(n.targetRole || 'ADMIN').toUpperCase();
  const actorRole = String(user.role || 'CUSTOMER').toUpperCase();
  const actorPhone = user?.phone ? String(user.phone).replace(/\D/g, '').slice(-10) : '';
  const actorIds = new Set(
    [user.userId, user.id, user.setuId, user.contractorId, user.vendorId, user.supplierId]
      .filter(Boolean)
      .map((v) => String(v))
  );

  if (actorRole === 'ADMIN') return true;
  if (role === 'ADMIN') return false; // Never leak Admin-only alerts to normal users

  if (n.targetPhone) {
    return Boolean(actorPhone && String(n.targetPhone).replace(/\D/g, '').slice(-10) === actorPhone);
  }
  if (n.targetUserId) {
    return actorIds.has(String(n.targetUserId));
  }
  if (role === 'ALL') return true;
  if (role === 'KARIGAR') {
    return actorRole === 'CONTRACTOR';
  }
  return role === actorRole;
}

async function emitNotification(deps, params) {
  const { getDbStatus, models, readLocalDb, writeLocalDb } = deps;
  const cleanPhone = String(params.targetPhone || '').replace(/\D/g, '').slice(-10);
  const cleanTargetUserId = String(params.targetUserId || '');
  // Security: if a booking/private alert has no recipient target, keep it scoped to ADMIN instead of broadcasting to ALL!
  const requestedRole = String(params.targetRole || 'ADMIN').toUpperCase();
  const safeTargetRole =
    requestedRole === 'ALL' && !cleanPhone && !cleanTargetUserId && /BOOKING|QUOTE|ORDER|DISPUTE|PAYMENT/i.test(String(params.type || ''))
      ? 'ADMIN'
      : requestedRole;

  const docType = String(params.type || 'INFO').slice(0, 50);
  const docTitle = String(params.title || 'SETU अपडेट').slice(0, 140);
  const docMessage = String(params.message || '').slice(0, 420);
  const explicitKey = String(params.idempotencyKey || '').trim().slice(0, 140);
  // BE-03: Idempotency key + time-window deduplication so repeated retries/events NEVER create 8x duplicate bells/push alerts
  const dedupeWindowBucket = Math.floor(Date.now() / (10 * 60 * 1000));
  const autoHash = crypto
    .createHash('sha1')
    .update(`${docType}|${cleanPhone}|${cleanTargetUserId}|${safeTargetRole}|${docTitle}|${docMessage}`)
    .digest('hex')
    .slice(0, 16);
  const idempotencyKey = explicitKey || `auto_${dedupeWindowBucket}_${autoHash}`;

  const doc = {
    customId: `notif_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    idempotencyKey,
    type: docType,
    title: docTitle,
    message: docMessage,
    targetRole: safeTargetRole,
    targetUserId: cleanTargetUserId,
    targetPhone: cleanPhone,
    readByKeys: [],
    meta: params.meta && typeof params.meta === 'object' ? params.meta : {},
    createdAt: new Date().toISOString(),
  };

  try {
    if (getDbStatus().isMongoConnected && models.Notification) {
      const existing = await models.Notification.findOne({ idempotencyKey }).lean();
      if (existing) return existing;
      await models.Notification.create(doc);
    } else {
      const localData = readLocalDb();
      if (!Array.isArray(localData.notifications)) localData.notifications = [];
      const existing = localData.notifications.find((n) => n.idempotencyKey && n.idempotencyKey === idempotencyKey);
      if (existing) return existing;
      localData.notifications.unshift(doc);
      localData.notifications = localData.notifications.slice(0, 100);
      writeLocalDb(localData);
    }
  } catch (err) {
    console.warn('[Notification] Emit warning:', err.message);
  }
  return doc;
}

async function listNotificationsForActor(deps, user, limit = 30) {
  if (!user) {
    return { notifications: [], unreadCount: 0 };
  }
  const { getDbStatus, models, readLocalDb } = deps;
  const actorKey = buildActorReadKey(user);
  let rows = [];

  if (getDbStatus().isMongoConnected && models.Notification) {
    rows = await models.Notification.find().sort({ createdAt: -1 }).limit(250).lean();
  } else {
    const localData = readLocalDb();
    rows = Array.isArray(localData.notifications) ? localData.notifications : [];
  }

  const seenContent = new Set();
  const visible = rows
    .filter((n) => {
      if (!canActorSeeNotification(n, user)) return false;
      const bucket = `${String(n.type || '')}|${String(n.targetPhone || '')}|${String(n.title || '')}|${String(n.message || '')}`;
      if (seenContent.has(bucket)) return false;
      seenContent.add(bucket);
      return true;
    })
    .slice(0, limit)
    .map((n) => {
      const readBy = Array.isArray(n.readByKeys) ? n.readByKeys : [];
      return {
        id: n.customId || n.id || String(n._id || ''),
        type: n.type || 'INFO',
        title: n.title,
        message: n.message,
        targetRole: n.targetRole || 'ALL',
        createdAt: n.createdAt || new Date().toISOString(),
        read: readBy.includes(actorKey),
        meta: n.meta || {},
      };
    });

  return {
    notifications: visible,
    unreadCount: visible.filter((x) => !x.read).length,
  };
}

async function markActorNotificationsRead(deps, user, notificationId) {
  if (!user) {
    return { success: false, error: 'Authentication required' };
  }
  const { getDbStatus, models, readLocalDb, writeLocalDb } = deps;
  const actorKey = buildActorReadKey(user);

  if (getDbStatus().isMongoConnected && models.Notification) {
    if (notificationId) {
      const doc = await models.Notification.findOne({ customId: notificationId });
      if (doc && canActorSeeNotification(doc, user)) {
        if (!Array.isArray(doc.readByKeys)) doc.readByKeys = [];
        if (!doc.readByKeys.includes(actorKey)) {
          doc.readByKeys.push(actorKey);
          await doc.save();
        }
      }
    } else {
      const all = await models.Notification.find().sort({ createdAt: -1 }).limit(250);
      for (const doc of all) {
        if (canActorSeeNotification(doc, user) && !(doc.readByKeys || []).includes(actorKey)) {
          doc.readByKeys = [...(doc.readByKeys || []), actorKey];
          await doc.save();
        }
      }
    }
    return { success: true };
  }

  const localData = readLocalDb();
  if (!Array.isArray(localData.notifications)) localData.notifications = [];
  for (const n of localData.notifications) {
    const id = n.customId || n.id;
    if (notificationId && id !== notificationId) continue;
    if (!canActorSeeNotification(n, user)) continue;
    if (!Array.isArray(n.readByKeys)) n.readByKeys = [];
    if (!n.readByKeys.includes(actorKey)) n.readByKeys.push(actorKey);
  }
  writeLocalDb(localData);
  return { success: true };
}

module.exports = {
  emitNotification,
  listNotificationsForActor,
  markActorNotificationsRead,
};
