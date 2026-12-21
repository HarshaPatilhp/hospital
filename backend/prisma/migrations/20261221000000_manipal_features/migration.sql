-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "branchId" TEXT;

-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "isCentreOfExcellence" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "technologyHighlight" TEXT;

-- AlterTable
ALTER TABLE "Doctor" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "supportsVideoConsult" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "HospitalBranch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "emergencyPhone" TEXT NOT NULL,
    "opdHours" TEXT NOT NULL,
    "isMainCampus" BOOLEAN NOT NULL DEFAULT false,
    "isSampleData" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HospitalBranch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthPackage" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "targetGroup" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "includedTests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "fastingRequired" BOOLEAN NOT NULL DEFAULT true,
    "price" DECIMAL(10,2) NOT NULL,
    "durationHours" INTEGER NOT NULL DEFAULT 3,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isSampleData" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealthPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthPackageBooking" (
    "id" TEXT NOT NULL,
    "bookingCode" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "patientId" TEXT,
    "branchName" TEXT,
    "patientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "preferredDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealthPackageBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeCareRequest" (
    "id" TEXT NOT NULL,
    "requestCode" TEXT NOT NULL,
    "patientId" TEXT,
    "serviceType" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "preferredDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HomeCareRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecondOpinionRequest" (
    "id" TEXT NOT NULL,
    "requestCode" TEXT NOT NULL,
    "patientId" TEXT,
    "patientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "specialty" TEXT NOT NULL,
    "consultationMode" TEXT NOT NULL DEFAULT 'VIDEO',
    "caseSummary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "assignedNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecondOpinionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AmbulanceDispatchRequest" (
    "id" TEXT NOT NULL,
    "dispatchCode" TEXT NOT NULL,
    "callerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "pickupAddress" TEXT NOT NULL,
    "landmark" TEXT,
    "branchName" TEXT,
    "ambulanceType" TEXT NOT NULL DEFAULT 'ALS_CRITICAL_CARE',
    "emergencySummary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DISPATCH_REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AmbulanceDispatchRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InternationalEnquiry" (
    "id" TEXT NOT NULL,
    "enquiryCode" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "preferredSpecialty" TEXT NOT NULL,
    "requiresVisaLetter" BOOLEAN NOT NULL DEFAULT true,
    "requiresPickup" BOOLEAN NOT NULL DEFAULT true,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'English',
    "medicalSummary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InternationalEnquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HospitalBranch_code_key" ON "HospitalBranch"("code");

-- CreateIndex
CREATE UNIQUE INDEX "HealthPackage_code_key" ON "HealthPackage"("code");

-- CreateIndex
CREATE UNIQUE INDEX "HealthPackageBooking_bookingCode_key" ON "HealthPackageBooking"("bookingCode");

-- CreateIndex
CREATE INDEX "HealthPackageBooking_patientId_idx" ON "HealthPackageBooking"("patientId");

-- CreateIndex
CREATE INDEX "HealthPackageBooking_status_idx" ON "HealthPackageBooking"("status");

-- CreateIndex
CREATE UNIQUE INDEX "HomeCareRequest_requestCode_key" ON "HomeCareRequest"("requestCode");

-- CreateIndex
CREATE INDEX "HomeCareRequest_patientId_idx" ON "HomeCareRequest"("patientId");

-- CreateIndex
CREATE UNIQUE INDEX "SecondOpinionRequest_requestCode_key" ON "SecondOpinionRequest"("requestCode");

-- CreateIndex
CREATE INDEX "SecondOpinionRequest_patientId_idx" ON "SecondOpinionRequest"("patientId");

-- CreateIndex
CREATE UNIQUE INDEX "AmbulanceDispatchRequest_dispatchCode_key" ON "AmbulanceDispatchRequest"("dispatchCode");

-- CreateIndex
CREATE UNIQUE INDEX "InternationalEnquiry_enquiryCode_key" ON "InternationalEnquiry"("enquiryCode");

-- AddForeignKey
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HospitalBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HospitalBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthPackageBooking" ADD CONSTRAINT "HealthPackageBooking_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "HealthPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

