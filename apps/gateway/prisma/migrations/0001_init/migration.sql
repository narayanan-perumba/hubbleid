-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "hubbleid";

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AuthMode" AS ENUM ('OTP', 'PASSKEY', 'SCANNER', 'PUSH', 'SSO');

-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "contactEmail" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'DEVELOPER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "apiKey" TEXT NOT NULL,
    "apiSecret" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "requirePin" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "codeVerifier" TEXT NOT NULL,
    "stateNonce" TEXT NOT NULL,
    "receiptHash" TEXT,
    "challenge" TEXT,
    "encryptedProfile" TEXT,
    "authMode" "AuthMode",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCredential" (
    "id" TEXT NOT NULL,
    "identityHash" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "transports" TEXT,
    "phoneHash" TEXT,
    "aadhaarHash" TEXT,
    "refreshToken" TEXT,
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "lastSyncAt" TIMESTAMP(3),
    "identityCreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pehchaanId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_apiKey_key" ON "Tenant"("apiKey");

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_apiSecret_key" ON "Tenant"("apiSecret");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_stateNonce_key" ON "Transaction"("stateNonce");

-- CreateIndex
CREATE UNIQUE INDEX "UserCredential_credentialId_key" ON "UserCredential"("credentialId");

-- CreateIndex
CREATE UNIQUE INDEX "UserCredential_pehchaanId_key" ON "UserCredential"("pehchaanId");

-- CreateIndex
CREATE INDEX "UserCredential_identityHash_idx" ON "UserCredential"("identityHash");

-- CreateIndex
CREATE INDEX "UserCredential_phoneHash_idx" ON "UserCredential"("phoneHash");

-- CreateIndex
CREATE INDEX "UserCredential_aadhaarHash_idx" ON "UserCredential"("aadhaarHash");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

