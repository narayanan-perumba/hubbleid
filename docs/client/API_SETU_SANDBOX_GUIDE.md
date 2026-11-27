# Government Sandbox Integration Guide: API Setu & DigiLocker

This guide outlines how to configure the **hubbleID** gateway to connect with the official **API Setu / DigiLocker Sandbox** for end-to-end government integration verification.

---

## 1. Sandbox Environment Credentials

The API Setu Sandbox is a simulated environment designed to allow testing of DigiLocker OAuth flows and document retrieval using pre-filled test profiles (Aadhaar, PAN, educational marks, driving licenses).

* **Sandbox API Host:** `https://dev-meripehchaan.dl6.in/public`
* **Sandbox Catalog Portal:** [sandbox.api-setu.in](https://sandbox.api-setu.in)
* **To Register for Keys:** Obtain a developer test Client ID and Client Secret from the [API Setu Partner Portal](https://partners.apisetu.gov.in).

---

## 2. API Endpoint Mapping (Sandbox vs. Production)

When moving from local mock/sandbox testing to the official Government Sandbox, update your endpoint URLs according to this map:

| Action | HTTP Method | Sandbox Path (Host: `dev-meripehchaan.dl6.in/public`) | Live Production Path (Host: `api.digitallocker.gov.in`) |
| :--- | :--- | :--- | :--- |
| **Get Auth Code (Redirect)** | `GET` | `/oauth2/1/authorize` | `/v3/oauth/authorize` |
| **Exchange Code for Token** | `POST` | `/oauth2/1/token` | `/v3/oauth/token` |
| **Fetch e-Aadhaar Data (XML)** | `GET` | `/oauth2/3/xml/eaadhaar` | `/v3/user/details` (JSON profile) |
| **Get Issued Document List** | `GET` | `/oauth2/2/files/issued` | `/v3/files/issued` |
| **Get Document Binary (PDF/Image)**| `GET` | `/oauth2/1/file/{uri}` | `/v3/file/{uri}` |
| **Upload Document to Locker** | `POST` | `/oauth2/1/file/upload` | `/v3/file/upload` |

---

## 3. End-to-End Integration Handshake

### Step 1: Initiate User Consent Redirect
Direct the customer's browser (or HubbleID popup window) to the Sandbox Authorization page:
```http
GET https://dev-meripehchaan.dl6.in/public/oauth2/1/authorize?response_type=code&client_id=YOUR_CLIENT_ID&state=RANDOM_STATE_NONCE&redirect_uri=YOUR_REDIRECT_URI
```

### Step 2: Code-for-Token Exchange
After the user approves consent, the sandbox redirects to your callback URL with a `code`. Perform a backend server-to-server request to exchange it for an access token:

* **Endpoint:** `POST https://dev-meripehchaan.dl6.in/public/oauth2/1/token`
* **Headers:** `Content-Type: application/x-www-form-urlencoded`
* **Payload:**
  ```url
  code=AUTHORIZATION_CODE&grant_type=authorization_code&client_id=YOUR_CLIENT_ID&client_secret=YOUR_CLIENT_SECRET&redirect_uri=YOUR_REDIRECT_URI
  ```
* **Response Output:**
  ```json
  {
    "access_token": "sandbox_access_token_xyz123...",
    "expires_in": 3600,
    "token_type": "Bearer",
    "scope": "read"
  }
  ```

### Step 3: Pull e-Aadhaar Verification Data (KYC)
Use the access token to fetch the user's verified identity profile details:

* **Endpoint:** `GET https://dev-meripehchaan.dl6.in/public/oauth2/3/xml/eaadhaar`
* **Headers:** 
  * `Authorization: Bearer <access_token>`
  * `Accept: application/xml` (for structured Aadhaar XML) or `application/json` (for flat metadata)

---

## 4. Configuring hubbleID for Government Sandbox

To point **hubbleID** to the official government sandbox environment instead of local mockup profiles, update your `.env` configuration file in the project root:

```env
# 1. Database Connection (PostgreSQL isolated schema)
DATABASE_URL="postgresql://postgres:postgres@localhost:54322/postgres?schema=hubbleid"

# 2. Government API Setu Sandbox Host Configuration
DIGILOCKER_API_HOST="https://dev-meripehchaan.dl6.in/public"

# 3. Credentials obtained from partners.apisetu.gov.in
DIGILOCKER_CENTRAL_CLIENT_ID="your_sandbox_client_id_here"
DIGILOCKER_CENTRAL_CLIENT_SECRET="your_sandbox_client_secret_here"

# 4. Redirect Callback matching your API Setu client configuration
LOCKERAUTH_CORE_CALLBACK_URL="http://localhost:3000/api/v1/oauth/callback"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### Next.js Callback Adaption (`src/app/api/v1/oauth/callback/route.ts`)
The server-to-server exchange code in `hubbleID` is already designed to swap host endpoints seamlessly when live `DIGILOCKER_CENTRAL_CLIENT_ID` values are active. To fetch the profile from the Sandbox e-Aadhaar route, handle XML parsing as follows:

```typescript
// Live Government Sandbox Profile Retrieval Example
const userResponse = await fetch(`${process.env.DIGILOCKER_API_HOST}/oauth2/3/xml/eaadhaar`, {
  headers: { 
    'Authorization': `Bearer ${tokenData.access_token}`,
    'Accept': 'application/json' 
  },
});
const rawProfileData = await userResponse.json();
```
