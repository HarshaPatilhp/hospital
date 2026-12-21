# K. SUVIDHA HOSPITAL — Database Schema

Prisma ORM + PostgreSQL schema located at `backend/prisma/schema.prisma`.

## Core Model Groups
1. **Identity & RBAC**: `User`, `Role`, `Permission`, `RolePermission`, `UserRoleAssignment`, `UserSession`, `OtpVerification`, `LoginActivity`, `AuditLog`
2. **Hospital Config & Public CMS**: `HospitalSettings`, `Department`, `HospitalService`, `Facility`, `Announcement`, `HealthArticle`, `CareerOpening`, `Testimonial`, `FaqItem`, `ContactEnquiry`
3. **Patients**: `Patient`, `PatientContact`, `PatientDependent`, `ConsentRecord`, `RecordCorrectionRequest`, `PatientFeedback`
4. **Doctors, Staff & Scheduling**: `Doctor`, `Staff`, `StaffShift`, `DoctorSchedule`, `AppointmentSlot`, `Appointment`, `PatientVisit`
5. **Clinical Care**: `ConsultationNote`, `Diagnosis`, `Prescription`, `PrescriptionItem`, `MedicalRecord`, `ClinicalDocument`
6. **IPD, Nursing & Emergency**: `Ward`, `Bed`, `Admission`, `BedAssignment`, `DischargeSummary`, `VitalSign`, `NursingNote`, `MedicationAdministration`, `NursingHandover`, `IncidentEscalation`, `EmergencyCase`
7. **Diagnostics & Pharmacy**: `LaboratoryTest`, `LaboratoryOrder`, `LaboratoryOrderItem`, `LaboratorySample`, `LaboratoryResult`, `LaboratoryVerification`, `Supplier`, `MedicineCatalog`, `MedicineBatch`, `PharmacyInventory`, `PharmacyDispense`, `PharmacyDispenseItem`, `StockMovement`
8. **Finance & Governance**: `Invoice`, `InvoiceItem`, `Payment`, `Refund`, `Notification`, `AiInteractionLog`
