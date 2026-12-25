# CloudOps credential encryption key

OVHcloud credentials are stored encrypted in `CloudProviderCredential`. Delivery payloads continue to use `DELIVERY_ENCRYPTION_KEY`. CloudOps credentials use a separate key after rotation.

## Environment

- `DELIVERY_ENCRYPTION_KEY` — required, at least 32 characters. Still used to decrypt legacy CloudOps blobs.
- `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` — optional until rotation, at least 32 characters when set.

Defaults stay off for live CloudOps flags. This document does not enable provisioning, renewal, or lifecycle actions.

## Ciphertext

- Legacy blob: delivery-key AES-256-GCM, no prefix.
- New blob: prefix `ck1.` plus AES-256-GCM using `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` and salt `keyon-cloudops`.

Reads are dual-read. A `ck1.` blob is decrypted only with the CloudOps key. A legacy blob is decrypted with `DELIVERY_ENCRYPTION_KEY`.

## Fail-safe

- If `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` is unset, KEYON still decrypts legacy blobs and can seal new blobs with the delivery key so current installs keep working.
- If the CloudOps key is set but shorter than 32 characters, seal and `ck1.` decrypt fail closed. KEYON does not invent a key and does not log the secret.
- If a `ck1.` blob cannot be decrypted, stored credentials are ignored and KEYON falls back to process environment credentials when those are present.

## Rotation

1. Keep `DELIVERY_ENCRYPTION_KEY` unchanged.
2. Set `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` to a new random value of at least 32 characters in the runtime environment. Do not commit the value.
3. Restart the web process and the worker. Do not start the worker against a database that has OVHcloud credentials unless live gates are confirmed off.
4. The next successful credential read re-encrypts legacy blobs to `ck1.` when the new key is valid.
5. Confirm Admin CloudOps can still read provider status. Do not print credential fields.
6. Keep `DELIVERY_ENCRYPTION_KEY` until every stored CloudOps blob has the `ck1.` prefix.

## Rollback

If the new key is removed before re-encryption finishes, legacy blobs still decrypt with `DELIVERY_ENCRYPTION_KEY`. Blobs already rewritten to `ck1.` need the CloudOps key restored. Do not delete credential rows to recover.
