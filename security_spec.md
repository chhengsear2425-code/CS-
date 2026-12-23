# HR Connect Pro — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every user profile (`users/{uid}`), private PII record (`users/{uid}/private/info`), attendance record (`attendance/{id}`), leave request (`leaveRequests/{id}`), KPI goal (`kpiGoals/{id}`), and LMS progress record (`lmsProgress/{id}`) MUST bind its `uid` / `userId` / `ownerId` strictly to `request.auth.uid` on creation and preserve it immutably on update.
2. **PII Isolation**: Email and phone live strictly in `users/{uid}/private/info`. Non-owner, non-admin users cannot read or list any PII document.
3. **Atomicity on Account Registration**: Creating `users/{uid}/private/info` requires `existsAfter(/databases/$(database)/documents/users/$(userId))`, guaranteeing atomic account registration.
4. **No Self-Approval on Leave Requests**: Employees creating a leave request MUST set `status == 'កំពុងរង់ចាំអនុម័ត'`. Only verified HR Admins can transition `status` to `'បានអនុម័ត'` or `'បដិសេធ'`, and once terminal, non-admins cannot mutate the request.
5. **Verified Users & Anti-Spoofing**: All writes and bootstrapped admin checks require `request.auth.token.email_verified == true`.
6. **Temporal Integrity & Anti-Shadow Fields**: `createdAt == request.time` on create, `updatedAt == request.time` on create/update, `createdAt` immutable on update, strict `hasAll` + `hasOnly` on create, and `affectedKeys().hasOnly(...)` on every update action.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Write**: Creating `users/uid1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: Admin read/write with `email == 'chhengsear2425@gmail.com'` and `email_verified == false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Profile Create**: User `uidA` creating `users/uidB` or setting `uid: 'uidB'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (Ghost Field)**: Creating `users/uidA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **PII Cross-User Read**: User `uidA` attempting `get` on `users/uidB/private/info` -> `PERMISSION_DENIED`.
6. **Orphaned PII Write**: User `uidA` creating `users/uidA/private/info` without creating `users/uidA` -> `PERMISSION_DENIED`.
7. **Self-Approved Leave Request**: Employee creating `leaveRequests/req1` with `status: 'បានអនុម័ត'` -> `PERMISSION_DENIED`.
8. **Terminal State Tampering**: Employee updating a leave request whose `status` is already `'បានអនុម័ត'` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `attendance/att1` with client-supplied timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `kpiGoals/g1` while altering `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating `kpiGoals/g1` with `progress: 999` or `progress: "100"` -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: Non-admin user listing `attendance` or `leaveRequests` without filtering `userId == request.auth.uid` -> `PERMISSION_DENIED`.
