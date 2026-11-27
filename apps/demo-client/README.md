# hubbleID B2B Integration Sample Application

This folder contains a zero-dependency sample client application showing how a B2B partner (e.g. "Apex Hotels") integrates hubbleID's identity verification wrapper.

## Files Included

1. **`index.html`**: A guest registration UI showing the JavaScript implementation pattern:
   - Requesting a secure verifier token session from the backend (`http://localhost:3000/api/v1/session/initialize`).
   - Centering and opening the DigiLocker verification popup (`window.open`).
   - Subscribing to the `message` event for the whitelisted cross-origin payload exchange.
2. **`server.js`**: A lightweight Node.js server that hosts the demo portal on `http://localhost:3005` (to simulate a different origin).

---

## Step-by-Step Testing Directions

### Step 1. Ensure hubbleID Middleware Server is Running
Your main server should be active:
- **Middleware endpoint**: `http://localhost:3000`
- **Developer Console**: `http://localhost:3000/dashboard`

### Step 2. Register B2B Client Tenant
1. Open the Developer Console at `http://localhost:3000/dashboard`.
2. Click **New Tenant** to register a test business:
   - **Company Name**: `Apex Hotels`
   - **Redirect URI Origin Whitelist**: `http://localhost:3005`
3. Click **Create Tenant**.
4. In the **API Credentials** panel, click copy next to the generated **Public API Key** (`hk_live_...`).

### Step 3. Launch the Sample Client Application
In another terminal session, navigate to this folder and start the client page:
```bash
node server.js
```
The terminal will confirm that the demo application is listening at `http://localhost:3005`.

### Step 4. Run the Verification Exchange
1. Navigate to `http://localhost:3005` in your browser.
2. Paste the **Public API Key** (`hk_live_...`) into the config field.
3. Click **Fast Check-in with DigiLocker**.
4. Complete the simulated Aadhaar login flow in the popup window and click **Authorize Access**.
5. The popup will automatically transmit the normalized profile payload back to the client page and shut itself.
6. The client check-in form will immediately transition to the verified state showing the guest demographics.
