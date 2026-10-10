# Security Specification - Knight vs Radiance

## Data Invariants
1. A user can only read and write their own data document under `/users/{userId}`.
2. `pantheon_records` are public for reading but should ideally be validated on write.
3. User data must contain a `username` field.

## The Dirty Dozen (Vulnerability Payloads)

1. **Identity Spoofing**: User A attempts to write to `/users/userB`.
   - Result: `PERMISSION_DENIED`
2. **PII Leak**: Guest user attempts to read `/users/userA`.
   - Result: `PERMISSION_DENIED`
3. **Record Hijacking**: User A attempts to delete a record in `pantheon_records` created by User B.
   - Result: `PERMISSION_DENIED` (if record ownership is tracked)
4. **Schema Poisoning**: User attempts to write a 1MB string as a username.
   - Result: `PERMISSION_DENIED`
5. **System Field Injection**: User attempts to set `isAdmin: true` in their profile.
   - Result: `PERMISSION_DENIED`
6. **Update Gap**: User attempts to update `updatedAt` without using server time.
   - Result: `PERMISSION_DENIED`
7. **Orphaned Write**: User attempts to create a record without being signed in.
   - Result: `PERMISSION_DENIED`
8. **Resource Exhaustion**: User attempts to upload 1000 records in a batch.
   - Result: `PERMISSION_DENIED` (if limited)
9. **Path Poisoning**: User attempts to write to `/users/..%2F..%2Fsys`.
   - Result: `PERMISSION_DENIED`
10. **Type Mismatch**: User writes `username: true` instead of string.
    - Result: `PERMISSION_DENIED`
11. **Shadow Update**: User updates a field not in the allowlist.
    - Result: `PERMISSION_DENIED`
12. **Bypass Rules**: Attempting to read `/users` collection without a specific ID.
    - Result: `PERMISSION_DENIED`

## Rules Logic
- `isSignedIn()`: `request.auth != null`
- `isOwner(userId)`: `isSignedIn() && request.auth.uid == userId`
- `isValidUser(data)`: `data.username is string && data.username.size() <= 64`
