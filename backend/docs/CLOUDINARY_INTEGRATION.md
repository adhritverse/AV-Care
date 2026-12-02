# Cloudinary Media Integration

## Asset Classes

- **Public Media** (`delivery_type="upload"`): `doctor_profile`, `department_image`, `hospital_gallery`, `package_illustration`.
- **Private Media** (`delivery_type="authenticated"`): `patient_document`, `medical_attachment`.

## Signed Upload & Delivery Flow

1. Client calls `POST /api/v1/media/upload-signature` with `purpose`, `filename`, `content_type`, and `file_size` (max 10 MB).
2. Django validates user role permissions and returns short-lived signed upload params (`signature`, `timestamp`, `api_key`, `folder`, `public_id`) — `CLOUDINARY_API_SECRET` never leaves the backend.
3. Client uploads directly to Cloudinary, then calls `POST /api/v1/media/confirm`.
4. Private medical documents strip any public URL and enforce `delivery_type="authenticated"`. Retrieval via `GET /api/v1/media/{id}` checks ownership/care-team permissions and issues a 300-second signed delivery URL.
