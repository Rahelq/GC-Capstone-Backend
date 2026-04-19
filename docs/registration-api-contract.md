# Registration and Onboarding API Contract

Last updated: 2026-04-19

This contract reflects the currently implemented backend behavior in routes and controllers.

## Base URL

- Local default: `http://localhost:5000`

## Covered Endpoints

- POST `/api/auth/register`
- POST `/api/auth/login`
- GET `/api/auth/me`
- GET `/api/startup-onboarding/me`
- POST `/api/startup-onboarding/documents`
- POST `/api/startup-onboarding/submit`
- POST `/api/investor-onboarding/documents`
- GET `/api/profile/me`
- PATCH `/api/profile/me`
- GET `/api/admin/pending`
- GET `/api/admin/pending/:userId`
- PUT `/api/admin/approve/:userId`
- PUT `/api/admin/reject/:userId`

## Shared Registration Contract (All Roles)

Required fields:

- `role`: `startup` | `investor` | `mentor`
- `profile.account.fullName`
- `profile.account.workEmail`
- `profile.account.phone`
- `profile.account.preferredLanguage`
- `profile.account.password`
- `profile.account.confirmPassword`
- `profile.acknowledgements.acceptTerms`: `true`
- `profile.acknowledgements.acceptPrivacy`: `true`

Validation rules and common errors:

- Missing account fields -> `400` with account-information message
- Terms/privacy not accepted -> `400`
- Password mismatch -> `400`
- Password policy: at least 8 chars + uppercase + lowercase + number + special char -> `400`
- Existing email -> `400`

## Role-Specific Registration

### Startup

Required in `profile.company`:

- `startupName`
- `sector`
- `startupStage`
- `region`
- `city`
- `yearFounded`
- `teamMembers`
- `founderRole`
- `website`
- `shortDescription`
- `fundingGoal`

Additional constraints:

- `yearFounded >= 1900`
- `teamMembers >= 1`

Success:

- `201 Created`
- `nextStep: "upload_required_documents"`
- user status is `pending`

### Investor

Required in `profile.company`:

- `companyName`
- `investmentRange`
- `interests`
- `preferredStartupStage`
- `location`
- `locationPreference`
- `websiteOrLinkedin`
- `professionalBio`
- `investorType`

Required in `profile.documents`:

- `personalVerificationDocuments`: non-empty array
- At least one of:
  - `institutionalVerificationDocuments` (non-empty array)
  - `investorComplianceDocuments` (non-empty array)

Success:

- `201 Created`
- `nextStep: "pending_review"`
- user status is `pending`

### Mentor

Required in `profile.company`:

- `expertise`
- `experienceYears`
- `specializationTags`
- `availability`

Additional constraints:

- `experienceYears >= 1`

Required in `profile.documents`:

- At least one supporting proof via `mentorCv`, `mentorCertificate`, `mentorPortfolio`, or `mentorSupportingDocuments`

Success:

- `201 Created`
- `nextStep: "pending_review"`
- user status is `pending`

## Startup Onboarding After Registration

### 1) Login while pending

- `POST /api/auth/login`
- Pending startup login returns `200` with `onboardingOnly: true` and a token.

### 2) Upload verification document

- `POST /api/startup-onboarding/documents`
- Auth: startup bearer token
- `multipart/form-data`: `documentType`, `file`

Allowed pre-approval required types:

- `founder_identity`
- `business_registration`
- `affiliation_letter`

Allowed pre-approval optional types:

- `tin_certificate`
- `proof_of_address`
- `startup_logo`

Allowed post-approval only types:

- `pitch_deck`
- `business_plan`
- `demo_video`
- `financial_summary`

Note: upload requires Cloudinary env vars (`CLOUD_NAME`, `CLOUD_API_KEY`, `CLOUD_API_SECRET`).

### 3) Submit for review

- `POST /api/startup-onboarding/submit`
- Body:

```json
{
  "acknowledgements": {
    "acceptTerms": true,
    "acceptPrivacy": true
  }
}
```

Success returns `200` and sets onboarding `verification_status` to `ready_for_review`.

## Investor Document Upload

- `POST /api/investor-onboarding/documents`
- `multipart/form-data`: `documentType`, `file`

Allowed types:

- `personal_identity`
- `passport`
- `business_registration`
- `trade_license`
- `tin_certificate`
- `authorization_letter`
- `proof_of_address`

Note: this endpoint is currently public (no auth middleware on route).

## Profile Endpoints (Investor and Mentor)

- `GET /api/profile/me`
- `PATCH /api/profile/me`
- Roles allowed: `investor`, `mentor`
- Account must be approved and not blocked.

## Login Behavior by Account Status

- `approved` -> `200` token + user
- `pending startup` -> `200` token + `onboardingOnly: true`
- `pending investor/mentor` -> `403` (`Awaiting admin approval`)
- `rejected` -> `403` (`Account rejected`)

## Admin Review Flow

Recommended sequence:

1. `GET /api/admin/pending`
2. `GET /api/admin/pending/:userId`
3. `PUT /api/admin/approve/:userId` or `PUT /api/admin/reject/:userId`

Startup approval requires:

- Onboarding profile exists
- `verification_status = ready_for_review`
- Terms/privacy accepted
- Required startup documents uploaded
