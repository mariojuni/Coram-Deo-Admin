/**
 * Migration & Deduplication Script: Single Source of Truth (ministryMembers)
 *
 * 1. Backfills any legacy `ministries.members` / `ministries.memberIds` into `ministryMembers`.
 * 2. Deduplicates redundant `ministryMembers` docs per ministry (matching by
 *    memberId, userId, and normalized user name).
 * 3. Removes legacy `members` and `memberIds` fields from `ministries` docs.
 *
 * Usage:
 *   node scripts/migrate_and_dedupe_ministry_members.cjs           # dry-run (default)
 *   node scripts/migrate_and_dedupe_ministry_members.cjs --apply   # apply changes
 */

const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const APPLY = process.argv.includes('--apply');

initializeApp();
const db = getFirestore();

function normalizeName(userDoc, fallbackName) {
  if (userDoc) {
    const first = (userDoc.firstName || userDoc.first_name || '').trim();
    const last = (userDoc.lastName || userDoc.last_name || '').trim();
    const combined = [first, last].filter(Boolean).join(' ').trim();
    if (combined) return combined.toLowerCase();
    const display = (userDoc.displayName || userDoc.name || '').trim();
    if (display) return display.toLowerCase();
  }
  const clean = (fallbackName || '').trim();
  if (!clean || clean === 'Member' || clean === 'Unnamed Member') return '';
  return clean.toLowerCase();
}

async function run() {
  console.log(`Running ministryMembers migration & deduplication (${APPLY ? 'APPLY' : 'DRY-RUN'})...`);

  const [usersSnap, ministriesSnap, mmSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('ministries').get(),
    db.collection('ministryMembers').get(),
  ]);

  const usersById = new Map();
  usersSnap.forEach((doc) => {
    const data = doc.data();
    usersById.set(doc.id, { id: doc.id, ...data });
    if (data.uid) usersById.set(data.uid, { id: doc.id, ...data });
    if (data.authUid) usersById.set(data.authUid, { id: doc.id, ...data });
  });

  // Group existing ministryMembers docs by ministryId
  const mmByMinistry = new Map();
  mmSnap.forEach((doc) => {
    const data = doc.data();
    const ministryId = data.ministryId;
    if (!ministryId) return;
    if (!mmByMinistry.has(ministryId)) mmByMinistry.set(ministryId, []);
    mmByMinistry.get(ministryId).push({ docId: doc.id, ref: doc.ref, ...data });
  });

  let backfilledCount = 0;
  let deletedDupCount = 0;
  let cleanedMinistriesCount = 0;

  for (const minDoc of ministriesSnap.docs) {
    const minData = minDoc.data();
    const ministryId = minDoc.id;
    const existingDocs = mmByMinistry.get(ministryId) || [];

    // Collect candidate entries: existing ministryMembers first, then legacy embedded arrays
    const candidates = [...existingDocs.map((d) => ({ ...d, source: 'collection' }))];

    const legacyMembers = Array.isArray(minData.members) ? minData.members : [];
    for (const m of legacyMembers) {
      if (m && typeof m === 'object' && (m.memberId || m.userId)) {
        candidates.push({
          source: 'legacy',
          ministryId,
          churchId: minData.churchId || null,
          memberId: m.memberId || m.userId,
          userId: m.userId || m.memberId,
          memberName: m.memberName || m.name || '',
          ministryRole: m.servingRole || m.role || 'Member',
          status: m.status || 'active',
        });
      } else if (typeof m === 'string' && m.trim()) {
        candidates.push({
          source: 'legacy',
          ministryId,
          churchId: minData.churchId || null,
          memberId: m.trim(),
          userId: m.trim(),
          memberName: '',
          ministryRole: 'Member',
          status: 'active',
        });
      }
    }

    const legacyMemberIds = Array.isArray(minData.memberIds) ? minData.memberIds : [];
    for (const rawId of legacyMemberIds) {
      if (typeof rawId === 'string' && rawId.trim()) {
        candidates.push({
          source: 'legacy',
          ministryId,
          churchId: minData.churchId || null,
          memberId: rawId.trim(),
          userId: rawId.trim(),
          memberName: '',
          ministryRole: 'Member',
          status: 'active',
        });
      }
    }

    // Deduplicate per ministry by memberId, userId, and normalized name
    const canonicalByKey = new Map();
    const seenNames = new Map();
    const docsToDelete = [];

    for (const c of candidates) {
      const mId = (c.memberId || c.userId || c.docId || '').toString().trim();
      const uId = (c.userId || '').toString().trim();
      if (!mId) continue;

      const userDoc = usersById.get(mId) || (uId ? usersById.get(uId) : null);
      const normName = normalizeName(userDoc, c.memberName);

      let matchKey = null;
      if (canonicalByKey.has(mId)) matchKey = mId;
      else if (uId && canonicalByKey.has(uId)) matchKey = uId;
      else if (normName && seenNames.has(normName)) matchKey = seenNames.get(normName);

      if (matchKey) {
        const keeper = canonicalByKey.get(matchKey);
        const cRole = (c.ministryRole || c.role || 'Member').toString().trim();
        if (keeper.ministryRole === 'Member' && cRole && cRole !== 'Member') {
          keeper.ministryRole = cRole;
          keeper.needsUpdate = true;
        }
        if (c.source === 'collection' && c.docId !== keeper.canonicalDocId) {
          docsToDelete.push(c.ref);
        }
      } else {
        const canonicalId = userDoc?.id || mId;
        const canonicalDocId = `${ministryId}_${canonicalId}`;
        const displayName = userDoc
          ? [userDoc.firstName, userDoc.lastName].filter(Boolean).join(' ').trim() ||
            userDoc.displayName ||
            userDoc.name ||
            c.memberName ||
            'Member'
          : c.memberName || 'Member';
        const avatar =
          userDoc?.avatar || userDoc?.photoUrl || userDoc?.avatarUrl || c.avatar || c.photoUrl || null;

        canonicalByKey.set(canonicalId, {
          canonicalDocId,
          memberId: canonicalId,
          userId: userDoc?.uid || userDoc?.authUid || uId || canonicalId,
          memberName: displayName,
          ministryName: minData.name || c.ministryName || '',
          ministryRole: (c.ministryRole || c.role || 'Member').toString().trim() || 'Member',
          avatar,
          status: (c.status || 'active').toString().trim().toLowerCase() || 'active',
          needsCreate: c.source === 'legacy' || c.docId !== canonicalDocId,
          needsUpdate: false,
        });

        if (uId) seenNames.set(`id:${uId}`, canonicalId);
        if (normName) seenNames.set(normName, canonicalId);

        if (c.source === 'collection' && c.docId !== canonicalDocId) {
          docsToDelete.push(c.ref);
        }
      }
    }

    for (const entry of canonicalByKey.values()) {
      if (entry.needsCreate || entry.needsUpdate) {
        backfilledCount++;
        console.log(`  [${minData.name || ministryId}] Upsert ${entry.canonicalDocId} (${entry.memberName})`);
        if (APPLY) {
          await db.collection('ministryMembers').doc(entry.canonicalDocId).set(
            {
              id: entry.canonicalDocId,
              ...(minData.churchId ? { churchId: minData.churchId } : {}),
              ministryId,
              ministryName: entry.ministryName,
              memberId: entry.memberId,
              userId: entry.userId,
              memberName: entry.memberName,
              ministryRole: entry.ministryRole,
              ...(entry.avatar ? { avatar: entry.avatar, photoUrl: entry.avatar } : {}),
              status: entry.status,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      }
    }

    for (const ref of docsToDelete) {
      deletedDupCount++;
      console.log(`  [${minData.name || ministryId}] Delete duplicate doc ${ref.id}`);
      if (APPLY) {
        await ref.delete();
      }
    }

    if ('members' in minData || 'memberIds' in minData) {
      cleanedMinistriesCount++;
      console.log(`  [${minData.name || ministryId}] Remove legacy members/memberIds fields`);
      if (APPLY) {
        await minDoc.ref.update({
          members: FieldValue.delete(),
          memberIds: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }
  }

  console.log('\nSummary:');
  console.log(`  Upserted/backfilled ministryMembers docs: ${backfilledCount}`);
  console.log(`  Deleted redundant duplicate docs:       ${deletedDupCount}`);
  console.log(`  Ministries cleaned of legacy arrays:    ${cleanedMinistriesCount}`);
  if (!APPLY) {
    console.log('\nDry-run complete. Re-run with --apply to commit changes.');
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
