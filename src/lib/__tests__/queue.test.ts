import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DailyLog, UserProfile } from '../../types';
import { addDaysIso, buildAgeComparisonDataset } from '../calculations';
import { buildSampleData, DEFAULT_SETTINGS } from '../sampleData';
import {
  ADMIN_PASSWORD,
  applyUserPermit,
  determineInitialEntryStatus,
  StoreProvider,
  stripUndefined,
  useFarmStore,
  verifyAdminPassword,
} from '../store';

describe('SRS Section 19 — Clean Start, Session Persistence, Queue, Permit, Admin Password & Delete', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('Clean Start & Session Persistence Test: starts with zero filler data, persists session + Admin Mode across remount, clears on signOut', async () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const firstMount = renderHook(() => useFarmStore(), { wrapper });

    // 1. Starts completely clean with zero filler data (keeps Shed 1 & Shed 2)
    expect(firstMount.result.current.sheds).toHaveLength(2);
    expect(firstMount.result.current.flocks).toHaveLength(0);
    expect(firstMount.result.current.logs).toHaveLength(0);
    expect(firstMount.result.current.users).toHaveLength(0);
    expect(firstMount.result.current.auditLogs).toHaveLength(0);
    expect(firstMount.result.current.currentUser).toBeNull();
    expect(firstMount.result.current.isAdminMode).toBe(false);

    // 2. Sign in & unlock Admin Mode
    act(() => {
      firstMount.result.current.signInDemoUser('supervisor');
    });
    act(() => {
      expect(firstMount.result.current.unlockAdminMode('muhammad1numan1ahsan')).toBe(true);
    });
    expect(firstMount.result.current.currentUser?.uid).toBe('user-ashraf');
    expect(firstMount.result.current.isAdminMode).toBe(true);

    // 3. Unmount & remount (simulates full page reload) -> stays signed in & Admin Mode ON
    firstMount.unmount();
    const secondMount = renderHook(() => useFarmStore(), { wrapper });
    expect(secondMount.result.current.currentUser?.uid).toBe('user-ashraf');
    expect(secondMount.result.current.isAdminMode).toBe(true);

    // 4. Sign out & remount -> stays signed out
    await act(async () => {
      await secondMount.result.current.signOut();
    });
    expect(secondMount.result.current.currentUser).toBeNull();
    expect(secondMount.result.current.isAdminMode).toBe(false);

    secondMount.unmount();
    const thirdMount = renderHook(() => useFarmStore(), { wrapper });
    expect(thirdMount.result.current.currentUser).toBeNull();
    expect(thirdMount.result.current.isAdminMode).toBe(false);
  });

  it('Admin Password Test: rejects wrong passwords and accepts muhammad1numan1ahsan', () => {
    expect(ADMIN_PASSWORD).toBe('muhammad1numan1ahsan');
    expect(verifyAdminPassword('muhammad1numan1ahsan')).toBe(true);

    expect(verifyAdminPassword('')).toBe(false);
    expect(verifyAdminPassword('admin')).toBe(false);
    expect(verifyAdminPassword('MUHAMMAD1NUMAN1AHSAN')).toBe(false);
    expect(verifyAdminPassword('muhammad1numan1ahsan ')).toBe(false);
    expect(verifyAdminPassword(' muhammad1numan1ahsan')).toBe(false);
    expect(verifyAdminPassword('muhammad1numan1ahsa')).toBe(false);
  });

  it('Pure Queue & Permit helpers: unpermitted user -> queued; after permit -> approved + permitted=true -> subsequent logs approved', () => {
    const newUser: UserProfile = {
      uid: 'user-bilal',
      displayName: 'Bilal',
      email: 'bilal@tayyibpoultry.pk',
      permitted: false,
      createdAt: '2026-03-10T08:00:00.000Z',
      lastSeenAt: '2026-03-10T08:00:00.000Z',
    };

    const adminUser: UserProfile = {
      uid: 'user-numan',
      displayName: 'Numan',
      email: 'numan@tayyibpoultry.pk',
      permitted: true,
      isAdmin: true,
      createdAt: '2026-01-01T06:00:00.000Z',
      lastSeenAt: '2026-03-10T08:00:00.000Z',
    };

    expect(determineInitialEntryStatus(newUser)).toBe('queued');

    const queuedLog: DailyLog = {
      id: 'flk-2026-04_2026-03-10',
      flockId: 'flk-2026-04',
      shedId: 'shed-1',
      date: '2026-03-10',
      dayFeedBags: 5,
      nightFeedBags: 5,
      dayMortality: 2,
      nightMortality: 1,
      remarks: 'First shift entry',
      healthTags: ['normal'],
      entryStatus: 'queued',
      isBackdated: false,
      isEdited: false,
      submittedByUid: newUser.uid,
      submittedByName: newUser.displayName,
      submittedByEmail: newUser.email,
      createdAt: '2026-03-10T18:00:00.000Z',
      updatedAt: '2026-03-10T18:00:00.000Z',
    };

    const result = applyUserPermit(
      [adminUser, newUser],
      [queuedLog],
      newUser.uid,
      adminUser,
      '2026-03-10T19:00:00.000Z'
    );

    expect(result.approvedLogIds).toEqual([queuedLog.id]);
    const updatedUser = result.users.find((u) => u.uid === newUser.uid)!;
    expect(updatedUser.permitted).toBe(true);
    expect(updatedUser.permittedBy).toBe('Numan');
    expect(updatedUser.permittedAt).toBe('2026-03-10T19:00:00.000Z');

    const updatedLog = result.logs.find((l) => l.id === queuedLog.id)!;
    expect(updatedLog.entryStatus).toBe('approved');
    expect(updatedLog.approvedByUid).toBe(adminUser.uid);

    expect(determineInitialEntryStatus(updatedUser)).toBe('approved');
  });

  it('StoreProvider integration: create flock from scratch, first entry queues, Admin unlocks with password, permits user once, subsequent logs save directly as approved', async () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const { result } = renderHook(() => useFarmStore(), { wrapper });

    // Create a first flock from scratch
    let createdFlockId = '';
    const placementDate = '2027-01-01';
    await act(async () => {
      const res = await result.current.createFlock({
        flockNumber: 'FLK-2027-01',
        shedId: 'shed-1',
        placementDate,
        initialBirdCount: 10000,
        breed: 'Ross 308',
        docSupplier: 'Sadiq Poultry Breeders',
        supervisorName: 'Ashraf',
      });
      expect(res.ok).toBe(true);
      createdFlockId = res.flock!.id;
    });

    // Sign in as new unpermitted employee
    act(() => {
      result.current.signInDemoUser('new-employee');
    });
    expect(result.current.currentUser?.permitted).toBe(false);
    const newUid = result.current.currentUser!.uid;

    // Submit first log -> must be queued
    const firstDate = placementDate;
    let firstRes: Awaited<ReturnType<typeof result.current.submitDailyLog>>;
    await act(async () => {
      firstRes = await result.current.submitDailyLog({
        flockId: createdFlockId,
        date: firstDate,
        dayFeedBags: 3,
        nightFeedBags: 4,
        dayMortality: 1,
        nightMortality: 2,
        remarks: 'New employee first log',
        healthTags: ['normal'],
      });
    });

    expect(firstRes!.ok).toBe(true);
    expect(firstRes!.log?.entryStatus).toBe('queued');
    expect(result.current.pendingQueueCount).toBe(1);

    // Admin password check via store
    act(() => {
      expect(result.current.unlockAdminMode('wrong-password')).toBe(false);
    });
    expect(result.current.isAdminMode).toBe(false);

    act(() => {
      expect(result.current.unlockAdminMode('muhammad1numan1ahsan')).toBe(true);
    });
    expect(result.current.isAdminMode).toBe(true);

    // Admin permits the user once
    await act(async () => {
      await result.current.permitUser(newUid);
    });

    expect(result.current.pendingQueueCount).toBe(0);
    const approvedFirst = result.current.logs.find(
      (l) => l.id === `${createdFlockId}_${firstDate}`
    );
    expect(approvedFirst?.entryStatus).toBe('approved');
    expect(result.current.currentUser?.permitted).toBe(true);

    // Subsequent log by the same user saves directly as approved (no longer queued)
    const secondDate = addDaysIso(placementDate, 1);
    let secondRes: Awaited<ReturnType<typeof result.current.submitDailyLog>>;
    await act(async () => {
      secondRes = await result.current.submitDailyLog({
        flockId: createdFlockId,
        date: secondDate,
        dayFeedBags: 4,
        nightFeedBags: 4,
        dayMortality: 1,
        nightMortality: 0,
        remarks: 'Second log after permanent permit',
        healthTags: ['normal'],
      });
    });

    expect(secondRes!.ok).toBe(true);
    expect(secondRes!.log?.entryStatus).toBe('approved');
    expect(result.current.pendingQueueCount).toBe(0);
  });

  it('Admin Log Delete recalculates subsequent days, FlockSummary, missingDates, age comparison, and appends LOG_DELETED audit', async () => {
    // Seed tpf_state_v2 with SRS sample data for deterministic 8-day deletion math check
    const seed = buildSampleData();
    window.localStorage.setItem(
      'tpf_state_v2',
      JSON.stringify({
        sheds: seed.sheds,
        flocks: seed.flocks,
        logs: seed.logs,
        users: seed.users,
        settings: DEFAULT_SETTINGS,
        auditLogs: seed.auditLogs,
      })
    );

    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const { result } = renderHook(() => useFarmStore(), { wrapper });

    act(() => {
      result.current.signInDemoUser('admin');
    });

    const activeFlock = result.current.flocks.find((f) => f.id === 'flk-2026-04')!;
    const beforeLogs = result.current.getComputedLogs(activeFlock.id);
    expect(beforeLogs).toHaveLength(8);
    expect(beforeLogs[7].cumulativeFeedBags).toBe(68);
    expect(beforeLogs[7].cumulativeFeedKg).toBe(3400);
    expect(beforeLogs[7].cumulativeMortality).toBe(71);

    // Day 2 log (4 bags / 200 kg, 12 mortality)
    const day2Log = beforeLogs[1];
    expect(day2Log.flockAgeDay).toBe(2);
    expect(day2Log.dailyFeedBags).toBe(4);
    expect(day2Log.dailyMortality24h).toBe(12);

    // Must reject deletion when NOT in Admin mode
    await expect(
      result.current.deleteDailyLog(day2Log.id, 'Unauthorized attempt')
    ).rejects.toThrow(/admin/i);

    // Unlock Admin mode
    act(() => {
      expect(result.current.unlockAdminMode('muhammad1numan1ahsan')).toBe(true);
    });

    // Delete Day 2 log with reason
    await act(async () => {
      await result.current.deleteDailyLog(day2Log.id, 'Duplicate test entry');
    });

    // 1. Subsequent days recalculated automatically
    const afterLogs = result.current.getComputedLogs(activeFlock.id);
    expect(afterLogs).toHaveLength(7);
    expect(afterLogs.find((l) => l.id === day2Log.id)).toBeUndefined();

    // Day 1 unchanged (3 bags / 150 kg, 14 mort)
    expect(afterLogs[0].cumulativeFeedBags).toBe(3);
    expect(afterLogs[0].cumulativeMortality).toBe(14);

    // Day 3..Day 8 all shifted down by 4 bags (200 kg) and 12 mortality
    const lastAfter = afterLogs[afterLogs.length - 1];
    expect(lastAfter.flockAgeDay).toBe(8);
    expect(lastAfter.cumulativeFeedBags).toBe(64);
    expect(lastAfter.cumulativeFeedKg).toBe(3200);
    expect(lastAfter.cumulativeMortality).toBe(59);
    expect(lastAfter.remainingBirds).toBe(9941);

    // 2. FlockSummary & missingDates updated
    const summary = result.current.getFlockSummary(activeFlock.id)!;
    expect(summary.loggedDays).toBe(7);
    expect(summary.cumulativeFeedBags).toBe(64);
    expect(summary.cumulativeFeedKg).toBe(3200);
    expect(summary.cumulativeMortality).toBe(59);
    expect(summary.remainingBirds).toBe(9941);
    expect(summary.missingDates).toContain(day2Log.date);

    // 3. Age-based comparison dataset updated
    const closedFlock = result.current.flocks.find((f) => f.id === 'flk-2026-02')!;
    const cmpPoints = buildAgeComparisonDataset([activeFlock, closedFlock], result.current.logs);
    const day2Point = cmpPoints.find((p) => p.day === 2);
    expect(day2Point?.flocks[activeFlock.id]).toBeUndefined();
    const day8Point = cmpPoints.find((p) => p.day === 8)!;
    expect(day8Point.flocks[activeFlock.id].cumFeedBags).toBe(64);
    expect(day8Point.flocks[activeFlock.id].feedPerBirdKg).toBe(0.32);
    expect(day8Point.flocks[activeFlock.id].cumMortalityPct).toBe(0.59);

    // 4. Audit Trail contains LOG_DELETED with snapshot and reason
    const auditEntry = result.current.auditLogs.find(
      (a) => a.action === 'LOG_DELETED' && a.entityId === day2Log.id
    );
    expect(auditEntry).toBeDefined();
    expect(auditEntry?.summary).toContain('Duplicate test entry');
    expect(auditEntry?.previousValue).toMatchObject({
      flockId: activeFlock.id,
      date: day2Log.date,
      dayFeedBags: 2,
      nightFeedBags: 2,
    });
  });

  it('Editable Display Name Test: updateDisplayName persists across remount and stamps newly submitted logs', async () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const firstMount = renderHook(() => useFarmStore(), { wrapper });

    // Sign in with optional custom name
    act(() => {
      firstMount.result.current.signInDemoUser('supervisor', 'Muhammad Numan');
    });
    expect(firstMount.result.current.currentUser?.displayName).toBe('Muhammad Numan');

    // Update display name anytime
    await act(async () => {
      await firstMount.result.current.updateDisplayName('Numan Ahsan');
    });
    expect(firstMount.result.current.currentUser?.displayName).toBe('Numan Ahsan');

    // Remount -> updated display name persists
    firstMount.unmount();
    const secondMount = renderHook(() => useFarmStore(), { wrapper });
    expect(secondMount.result.current.currentUser?.displayName).toBe('Numan Ahsan');

    // Create flock & submit log -> submittedByName uses updated display name
    let flockId = '';
    await act(async () => {
      const f = await secondMount.result.current.createFlock({
        flockNumber: 'FLK-NAME-01',
        shedId: 'shed-1',
        placementDate: '2027-01-01',
        initialBirdCount: 5000,
        breed: 'Ross 308',
        docSupplier: 'Sabirs',
        supervisorName: 'Numan Ahsan',
      });
      flockId = f.flock!.id;
    });

    let logRes: Awaited<ReturnType<typeof secondMount.result.current.submitDailyLog>>;
    await act(async () => {
      logRes = await secondMount.result.current.submitDailyLog({
        flockId,
        date: '2027-01-01',
        dayFeedBags: 2,
        nightFeedBags: 2,
        dayMortality: 1,
        nightMortality: 1,
        remarks: 'Stamped with custom name',
        healthTags: ['normal'],
      });
    });

    expect(logRes!.ok).toBe(true);
    expect(logRes!.log?.submittedByName).toBe('Numan Ahsan');
  });

  it('Admin Flock Delete Test: requires Admin Mode, deletes flock + cascades logs, updates selectedFlockId, appends FLOCK_DELETED audit', async () => {
    const seed = buildSampleData();
    window.localStorage.setItem(
      'tpf_state_v2',
      JSON.stringify({
        sheds: seed.sheds,
        flocks: seed.flocks,
        logs: seed.logs,
        users: seed.users,
        settings: DEFAULT_SETTINGS,
        auditLogs: seed.auditLogs,
      })
    );

    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const { result } = renderHook(() => useFarmStore(), { wrapper });

    act(() => {
      result.current.signInDemoUser('admin');
    });

    const targetFlockId = 'flk-2026-04';
    expect(result.current.flocks.some((f) => f.id === targetFlockId)).toBe(true);
    const targetLogsBefore = result.current.logs.filter((l) => l.flockId === targetFlockId);
    expect(targetLogsBefore).toHaveLength(8);
    expect(result.current.selectedFlockId).toBe(targetFlockId);

    // Must reject when NOT in Admin Mode
    await expect(
      result.current.deleteFlock(targetFlockId, 'Unauthorized')
    ).rejects.toThrow(/admin/i);

    // Unlock Admin Mode & delete flock
    act(() => {
      expect(result.current.unlockAdminMode('muhammad1numan1ahsan')).toBe(true);
    });

    await act(async () => {
      await result.current.deleteFlock(targetFlockId, 'Test batch cleanup');
    });

    // Flock & all 8 of its logs removed
    expect(result.current.flocks.some((f) => f.id === targetFlockId)).toBe(false);
    expect(result.current.logs.filter((l) => l.flockId === targetFlockId)).toHaveLength(0);

    // selectedFlockId updated to next remaining flock
    expect(result.current.selectedFlockId).not.toBe(targetFlockId);
    expect(result.current.selectedFlockId).toBe(result.current.flocks[0].id);

    // Audit trail has FLOCK_DELETED with snapshot and reason
    const auditEntry = result.current.auditLogs.find(
      (a) => a.action === 'FLOCK_DELETED' && a.entityId === targetFlockId
    );
    expect(auditEntry).toBeDefined();
    expect(auditEntry?.summary).toContain('Test batch cleanup');
    expect(auditEntry?.previousValue).toMatchObject({
      flockNumber: 'FLK-2026-04',
      deletedLogsCount: 8,
    });
  });

  it('Firestore Sanitization Test: stripUndefined removes all undefined fields recursively across user profiles, queued logs, flocks, and chat messages', () => {
    const rawPayload = {
      uid: 'u1',
      displayName: 'Test User',
      photoURL: undefined,
      permitted: false,
      permittedAt: undefined,
      permittedBy: undefined,
      isAdmin: undefined,
      nested: {
        closureDate: undefined,
        approvedByUid: undefined,
        valid: 42,
        deep: {
          keep: 'yes',
          drop: undefined,
        },
      },
      arr: [{ a: 1, b: undefined }, { c: 'ok' }],
      nullableField: null,
    };

    const cleaned = stripUndefined(rawPayload) as Record<string, unknown>;
    expect('photoURL' in cleaned).toBe(false);
    expect('permittedAt' in cleaned).toBe(false);
    expect('permittedBy' in cleaned).toBe(false);
    expect('isAdmin' in cleaned).toBe(false);
    expect(cleaned.nullableField).toBeNull();
    expect((cleaned.nested as Record<string, unknown>).valid).toBe(42);
    expect('closureDate' in (cleaned.nested as Record<string, unknown>)).toBe(false);
    expect('drop' in ((cleaned.nested as Record<string, unknown>).deep as Record<string, unknown>)).toBe(false);
    expect('b' in ((cleaned.arr as Array<Record<string, unknown>>)[0])).toBe(false);
    expect(JSON.stringify(cleaned)).not.toContain('undefined');
  });

  it('Team Chat Test: sendMessage, attachment persistence, unreadChatCount/markChatRead, and deleteMessage permissions', async () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(StoreProvider, null, children);

    const firstMount = renderHook(() => useFarmStore(), { wrapper });

    // User 1 (Ashraf) signs in and sends 2 messages (1 plain, 1 linked to a chart)
    act(() => {
      firstMount.result.current.signInDemoUser('supervisor');
    });

    await act(async () => {
      await firstMount.result.current.sendMessage('Morning feed check complete!');
    });
    await act(async () => {
      await firstMount.result.current.sendMessage('Look at this feed curve', {
        type: 'chart',
        label: 'FLK-2027-01 · Feed Chart',
        flockId: 'flk-2027-01',
        chartKind: 'feed',
      });
    });

    expect(firstMount.result.current.messages).toHaveLength(2);
    expect(firstMount.result.current.messages[1].attachment?.type).toBe('chart');
    expect(firstMount.result.current.messages[1].attachment?.chartKind).toBe('feed');
    // Sender's own messages do not count as unread for sender
    expect(firstMount.result.current.unreadChatCount).toBe(0);

    const msg1Id = firstMount.result.current.messages[0].id;
    const msg2Id = firstMount.result.current.messages[1].id;

    // Remount & switch to User 2 (Bilal / new-employee) -> sees persisted messages & unreadChatCount === 2
    firstMount.unmount();
    const secondMount = renderHook(() => useFarmStore(), { wrapper });

    await act(async () => {
      await secondMount.result.current.signOut();
    });
    act(() => {
      secondMount.result.current.signInDemoUser('new-employee');
    });

    expect(secondMount.result.current.messages).toHaveLength(2);
    expect(secondMount.result.current.messages[1].attachment?.label).toBe('FLK-2027-01 · Feed Chart');
    expect(secondMount.result.current.unreadChatCount).toBe(2);

    // markChatRead clears unread count to 0
    act(() => {
      secondMount.result.current.markChatRead();
    });
    expect(secondMount.result.current.unreadChatCount).toBe(0);

    // Non-admin Bilal CANNOT delete Ashraf's message
    await act(async () => {
      try {
        await secondMount.result.current.deleteMessage(msg1Id);
      } catch {
        // expected rejection or no-op
      }
    });
    expect(secondMount.result.current.messages.some((m) => m.id === msg1Id)).toBe(true);

    // Bilal CAN send and delete his own message
    await act(async () => {
      await secondMount.result.current.sendMessage('My own message');
    });
    const ownMsg = secondMount.result.current.messages.find((m) => m.text === 'My own message')!;
    expect(ownMsg).toBeDefined();
    await act(async () => {
      await secondMount.result.current.deleteMessage(ownMsg.id);
    });
    expect(secondMount.result.current.messages.some((m) => m.id === ownMsg.id)).toBe(false);

    // Admin Mode CAN delete any user's message
    act(() => {
      expect(secondMount.result.current.unlockAdminMode('muhammad1numan1ahsan')).toBe(true);
    });
    await act(async () => {
      await secondMount.result.current.deleteMessage(msg2Id);
    });
    expect(secondMount.result.current.messages.some((m) => m.id === msg2Id)).toBe(false);
  });
});
