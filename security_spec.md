# Security Specification — Catálogo Digital LA’BELLE

## 1. Data Invariants
1. **Public vs Admin Isolation**: Only `products`, `categories`, and `storeSettings/public` are readable by unauthenticated visitors for the Digital Catalog. All PII (`customers`, `orders`, `whatsappConversations`, `aiChatSessions`, `activityLogs`, `aiUsageLogs`, `storeSettings/private`) is strictly restricted to verified administrators.
2. **Verified Admin Identity**: Administrative privileges require `request.auth != null && request.auth.token.email_verified == true` and either membership in `/admins/{uid}` or the bootstrapped admin email (`adenilsonluna@gmail.com`).
3. **Subcollection Master Gate**: Messages under `/whatsappConversations/{convId}/messages/{msgId}` and `/aiChatSessions/{sessionId}/messages/{msgId}` require the parent document to exist (`exists(...)`) and verified admin identity.
4. **Strict Schema & Bounds**: Every write validates allowed keys (`hasOnly`), required keys (`hasAll`), types, and string/list maximum lengths, plus `isValidId()` on document IDs.
5. **Immutable Creation Timestamps**: `createdAt` cannot be altered on updates (`incoming().createdAt == existing().createdAt`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/customers/cust_1` (PII leak attempt).
2. Unauthenticated write to `/products/prod_1` (catalog defacement).
3. Unverified email spoofing admin (`email: "adenilsonluna@gmail.com", email_verified: false`) reading `/orders`.
4. Shadow field injection (`{ ...validProduct, isAdminOverride: true }`) on `/products/prod_1`.
5. Oversized document ID (`1500` chars) on `/products/{badId}` (ID poisoning).
6. Negative price (`price: -50`) on `/products/prod_1`.
7. Oversized `images` array (`15` items > max 10) on `/products/prod_1`.
8. Invalid order status enum (`status: "hacked"`) on `/orders/ord_1`.
9. Modifying immutable `createdAt` on `/products/prod_1` update.
10. Creating orphaned WhatsApp message under non-existent `/whatsappConversations/missing_conv/messages/m1`.
11. Self-granting admin role by non-admin writing `/admins/{attackerUid}`.
12. Modifying private store settings `/storeSettings/private` as unauthenticated user.
