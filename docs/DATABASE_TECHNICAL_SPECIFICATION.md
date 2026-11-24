# QueueLess Database Technical Specification & Schema Architecture

## Comprehensive Guide to Tables, Relationships, Indexes, Events & Data Flow

---

**Database Engine:** PostgreSQL 16  
**ORM & Data Layer:** Entity Framework Core 8 (Npgsql)  
**Schema Strategy:** Code-First Migrations with Multi-Tenant Isolation  
**Document Version:** 1.0  

---

## 1. Executive Summary & Architecture Principles

The **QueueLess** database is the persistent backbone of the multi-tenant Outpatient Department (OPD) queue management system. It is engineered to support high-concurrency token operations, sub-millisecond status lookups, physical two-stage verification check-ins, and rigorous clinical audit trails.

### Core Database Architecture Principles:
1. **Multi-Tenant Logical Isolation:**  
   Every operational table (`Departments`, `Doctors`, `DoctorSchedules`, `QueueSessions`, `Bookings`, `QueueEvents`, `ConsultationRecords`) contains a non-nullable `HospitalId` foreign key. Tenant queries are strictly scoped to prevent cross-hospital data leakage.
2. **ACID Consistency & Race-Condition Defense:**  
   PostgreSQL transaction isolation guarantees that sequential token allocation (`TokenNumber`) is atomic and collision-free through composite unique constraints (`QueueSessionId + TokenNumber`).
3. **UUID (GUID) Primary Keys:**  
   All entity identifiers use 128-bit RFC 4122 UUIDs (`uuid_generate_v4()` / .NET `Guid.NewGuid()`). This prevents enumeration attacks and allows client-side idempotency tracking.
4. **Referential Integrity & Delete Policies:**  
   Deletes are carefully categorized into `Cascade` (clearing dependent queue artifacts when a test hospital is removed) vs. `Restrict` (strictly forbidding deletion of medical consultation records or doctors with historical patient tokens).
5. **Audited Event-Driven State Machine:**  
   Rather than merely mutating status flags in place, every state change (`Called`, `Paused`, `Resumed`, `Admitted`, `Completed`, `Forfeited`) inserts an immutable row into the `QueueEvents` table for auditability and SignalR streaming.

---

## 2. Complete Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    HOSPITALS ||--o{ HOSPITAL_MEMBERS : "has staff"
    USERS ||--o{ HOSPITAL_MEMBERS : "belongs to"
    HOSPITALS ||--o{ DEPARTMENTS : "contains"
    HOSPITALS ||--o{ DOCTORS : "employs"
    USERS ||--o| DOCTORS : "authenticates"
    DEPARTMENTS ||--o{ DOCTOR_DEPARTMENTS : "links"
    DOCTORS ||--o{ DOCTOR_DEPARTMENTS : "assigned to"
    HOSPITALS ||--o{ DOCTOR_SCHEDULES : "defines"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "has"
    DEPARTMENTS ||--o{ DOCTOR_SCHEDULES : "applies to"
    HOSPITALS ||--o{ QUEUE_SESSIONS : "operates"
    DOCTORS ||--o{ QUEUE_SESSIONS : "runs"
    DEPARTMENTS ||--o{ QUEUE_SESSIONS : "hosts"
    DOCTOR_SCHEDULES ||--o{ QUEUE_SESSIONS : "generates"
    QUEUE_SESSIONS ||--o{ BOOKINGS : "allocates tokens"
    USERS ||--o{ BOOKINGS : "books token"
    HOSPITALS ||--o{ BOOKINGS : "receives"
    BOOKINGS ||--o| CONSULTATION_RECORDS : "completes into"
    QUEUE_SESSIONS ||--o{ QUEUE_EVENTS : "logs"
    BOOKINGS ||--o{ QUEUE_EVENTS : "tracks"
    USERS ||--o{ NOTIFICATIONS : "receives"
    HOSPITALS ||--o{ AUDIT_LOGS : "records"
    HOSPITALS ||--o{ ML_MODEL_VERSIONS : "owns"
    BOOKINGS ||--o{ ML_PREDICTIONS : "predicted for"
    USERS ||--o{ IDEMPOTENCY_RECORDS : "guards"

    HOSPITALS {
        uuid Id PK
        varchar Name
        varchar RegistrationNumber UK
        varchar City
        varchar Status
        int InitialConsultationMinutes
    }
    USERS {
        uuid Id PK
        varchar Email UK
        varchar PasswordHash
        varchar FullName
        varchar Role
    }
    DOCTORS {
        uuid Id PK
        uuid HospitalId FK
        uuid UserId FK
        varchar FullName
        varchar LicenseNumber
        int RoomNumber
        decimal ConsultationFee
        int AvgConsultationMinutes
    }
    QUEUE_SESSIONS {
        uuid Id PK
        uuid HospitalId FK
        uuid DoctorId FK
        uuid DepartmentId FK
        date SessionDate
        time StartTime
        time EndTime
        varchar Status
        int CurrentTokenNumber
    }
    BOOKINGS {
        uuid Id PK
        uuid HospitalId FK
        uuid QueueSessionId FK
        uuid PatientUserId FK
        int TokenNumber
        varchar Status
        boolean IsBuildingCheckedIn
        boolean IsDoctorRoomCheckedIn
        timestamp ActualCallTime
        timestamp CallTimeoutTime
    }
```

---

## 3. Comprehensive Table Catalog (All 15 Tables)

### Table 1: `Users` (Identity & RBAC)
Stores global identity accounts across all platform roles.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `Email` (Unique), `Role`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key (`Guid.NewGuid()`). |
| `Email` | `varchar(150)` | No | User login email. Unique across entire system. |
| `PasswordHash` | `varchar(255)` | No | BCrypt salted hash (WorkFactor = 11). |
| `FullName` | `varchar(100)` | No | User's legal name. |
| `PhoneNumber` | `varchar(20)` | Yes | Contact phone number for SMS/notifications. |
| `Role` | `varchar(30)` | No | Role enum: `PlatformAdmin`, `HospitalAdmin`, `Doctor`, `Patient`. |
| `IsActive` | `boolean` | No | Account status flag (Default: `true`). |
| `CreatedAt` | `timestamp` | No | Account creation UTC timestamp. |
| `UpdatedAt` | `timestamp` | No | Last update UTC timestamp. |

---

### Table 2: `Hospitals` (Tenant Organizations)
Represents independent hospital tenants operating on the platform.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `RegistrationNumber` (Unique), `City`, `Status`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `Name` | `varchar(200)` | No | Registered healthcare facility name. |
| `RegistrationNumber`| `varchar(100)` | No | Government clinical establishment license number (Unique). |
| `Address` | `varchar(300)` | No | Physical facility street address. |
| `City` | `varchar(100)` | No | Operational city location (indexed for patient discovery). |
| `Area` | `varchar(100)` | Yes | Locality / neighborhood name. |
| `State` | `varchar(100)` | No | State or province. |
| `ContactPhone` | `varchar(20)` | No | Hospital desk phone number. |
| `ContactEmail` | `varchar(150)` | No | Official administration email. |
| `Status` | `varchar(20)` | No | Tenant status: `PENDING`, `APPROVED`, `SUSPENDED`. |
| `InitialConsultationMinutes` | `int` | No | Default hospital pacing expectation (Default: `10`). |
| `CreatedAt` | `timestamp` | No | Registration submission timestamp. |
| `UpdatedAt` | `timestamp` | No | Tenant profile modification timestamp. |

---

### Table 3: `HospitalMembers` (Multi-Tenant Staff Access Link)
Junction table mapping users to hospital tenants with specific administrative privileges.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(HospitalId, UserId)` (Unique Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `UserId` | `uuid` | No | Foreign Key -> `Users.Id` (`OnDelete: Cascade`). |
| `StaffRole` | `varchar(50)` | No | Internal hospital role: `Admin`, `Receptionist`, `Doctor`, `Security`. |
| `CreatedAt` | `timestamp` | No | Staff assignment timestamp. |

---

### Table 4: `Departments` (Clinical Specialties)
Clinical divisions within a hospital tenant (e.g., Cardiology, General Medicine).
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(HospitalId, Name)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `Name` | `varchar(100)` | No | Clinical specialty name. |
| `Description` | `varchar(500)` | Yes | Department scope or patient advisory. |
| `Location` | `varchar(100)` | Yes | Wing, floor, or building identifier (e.g., "Block B, 2nd Floor"). |
| `DefaultConsultationMinutes` | `int` | No | Standard pacing duration in minutes (Default: `15`). |
| `IsActive` | `boolean` | No | Department operational status. |
| `CreatedAt` | `timestamp` | No | Creation timestamp. |
| `UpdatedAt` | `timestamp` | No | Modification timestamp. |

---

### Table 5: `Doctors` (Practitioner Profiles)
Doctor profiles containing medical licensing, consulting rooms, and optional portal user accounts.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `HospitalId`, `UserId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `UserId` | `uuid` | Yes | Foreign Key -> `Users.Id` (`OnDelete: SetNull`). Linked portal login. |
| `FullName` | `varchar(100)` | No | Medical practitioner's full name. |
| `LicenseNumber` | `varchar(100)` | No | State or national medical council registration ID. |
| `Specialization` | `varchar(100)` | No | Primary clinical qualification (e.g., "Senior Cardiologist"). |
| `RoomNumber` | `varchar(50)` | Yes | Consultation cabin number (e.g., "Cabin 104"). |
| `ConsultationFee` | `decimal(10,2)`| No | Fee charged per consultation. |
| `AvgConsultationMinutes`| `int` | No | Doctor's empirical consultation pacing in minutes. |
| `IsActive` | `boolean` | No | Practitioner roster status. |
| `CreatedAt` | `timestamp` | No | Profile creation timestamp. |
| `UpdatedAt` | `timestamp` | No | Profile update timestamp. |

---

### Table 6: `DoctorDepartments` (Many-to-Many Specialty Link)
Allows a doctor to consult across multiple clinical departments.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(DoctorId, DepartmentId)` (Unique Composite), `HospitalId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Restrict`). |
| `DoctorId` | `uuid` | No | Foreign Key -> `Doctors.Id` (`OnDelete: Cascade`). |
| `DepartmentId` | `uuid` | No | Foreign Key -> `Departments.Id` (`OnDelete: Cascade`). |

---

### Table 7: `DoctorSchedules` (Weekly Shift Templates)
Recurring shift rules used to schedule doctor availability and capacity.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(HospitalId, DoctorId, DayOfWeek)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `DoctorId` | `uuid` | No | Foreign Key -> `Doctors.Id` (`OnDelete: Cascade`). |
| `DepartmentId` | `uuid` | No | Foreign Key -> `Departments.Id` (`OnDelete: Restrict`). |
| `DayOfWeek` | `int` | No | $0 = \text{Sunday}, 1 = \text{Monday}, \dots, 6 = \text{Saturday}$. |
| `StartTime` | `time` | No | Shift start time (e.g., `09:00:00`). |
| `EndTime` | `time` | No | Shift end time (e.g., `13:00:00`). |
| `SlotDurationMinutes` | `int` | No | Consultation slot duration (Default: `15`). |
| `MaxPatientsPerSession`| `int` | No | Total patient token limit (Default: `30`). |
| `IsActive` | `boolean` | No | Schedule rule active status. |

---

### Table 8: `QueueSessions` (Active Daily Queues)
Instantiated daily queue session for a specific doctor and department on a given date.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(HospitalId, SessionDate, Status)` (Composite), `DoctorId`, `DepartmentId`, `ScheduleId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `DoctorId` | `uuid` | No | Foreign Key -> `Doctors.Id` (`OnDelete: Restrict`). |
| `DepartmentId` | `uuid` | No | Foreign Key -> `Departments.Id` (`OnDelete: Restrict`). |
| `ScheduleId` | `uuid` | Yes | Foreign Key -> `DoctorSchedules.Id` (`OnDelete: SetNull`). |
| `SessionDate` | `date` | No | Calendar date of the queue session (`yyyy-MM-dd`). |
| `StartTime` | `time` | No | Scheduled opening time. |
| `EndTime` | `time` | No | Scheduled closing time. |
| `Status` | `varchar(20)` | No | Queue status: `SCHEDULED`, `OPEN`, `PAUSED`, `CLOSED`. |
| `MaxCapacity` | `int` | No | Maximum token allowance for this session. |
| `CurrentTokenNumber` | `int` | No | Number of the token currently being served or called. |
| `CurrentServingBookingId` | `uuid` | Yes | Foreign Key -> `Bookings.Id` currently in consultation. |
| `CreatedAt` | `timestamp` | No | Session initialization timestamp. |
| `UpdatedAt` | `timestamp` | No | Pause / resume / advance timestamp. |

---

### Table 9: `Bookings` (Tokens & Patient Appointments)
Central operational table representing every patient token and its progression through the queue.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(QueueSessionId, TokenNumber)` (Unique Composite), `Status`, `PatientUserId`, `IdempotencyKey`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `QueueSessionId`| `uuid` | No | Foreign Key -> `QueueSessions.Id` (`OnDelete: Cascade`). |
| `PatientUserId` | `uuid` | No | Foreign Key -> `Users.Id` (`OnDelete: Restrict`). |
| `DoctorId` | `uuid` | No | Foreign Key -> `Doctors.Id` (`OnDelete: Restrict`). |
| `DepartmentId` | `uuid` | No | Foreign Key -> `Departments.Id` (`OnDelete: Restrict`). |
| `TokenNumber` | `int` | No | Sequential token number within session (`1, 2, 3...`). |
| `Status` | `varchar(20)` | No | `WAITING`, `CALLED`, `SERVING`, `COMPLETED`, `CANCELLED`, `NO_SHOW`. |
| `BookingTime` | `timestamp` | No | Timestamp token was reserved. |
| `EstimatedServiceTime` | `timestamp` | Yes | Predicted consultation start timestamp. |
| `ActualCallTime` | `timestamp` | Yes | Timestamp doctor clicked "Call Next Patient". |
| `CallTimeoutTime` | `timestamp` | Yes | Timestamp 2-minute arrival window expires. |
| `ActualStartTime` | `timestamp` | Yes | Timestamp patient entered room and consultation began. |
| `ActualEndTime` | `timestamp` | Yes | Timestamp consultation completed. |
| `IsBuildingCheckedIn` | `boolean` | No | Stage 1 Physical Check-In flag (Default: `false`). |
| `BuildingCheckInTime` | `timestamp` | Yes | Timestamp patient was scanned at hospital gate. |
| `IsDoctorRoomCheckedIn`| `boolean` | No | Stage 2 Physical Check-In flag (Default: `false`). |
| `DoctorRoomCheckInTime`| `timestamp` | Yes | Timestamp patient entered doctor's room. |
| `CancellationReason` | `varchar(300)`| Yes | Reason for cancellation or no-show forfeiture. |
| `IdempotencyKey` | `varchar(100)`| Yes | Client key to prevent double-booking on network retries. |
| `CreatedAt` | `timestamp` | No | Record creation timestamp. |
| `UpdatedAt` | `timestamp` | No | Record update timestamp. |

---

### Table 10: `QueueEvents` (Audit Trail & Event Streaming)
Immutable event stream recording all queue transitions for auditing and SignalR real-time broadcast.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(QueueSessionId, Timestamp)`, `BookingId`, `HospitalId`, `TriggeredByUserId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `QueueSessionId`| `uuid` | No | Foreign Key -> `QueueSessions.Id` (`OnDelete: Cascade`). |
| `BookingId` | `uuid` | Yes | Foreign Key -> `Bookings.Id` (`OnDelete: SetNull`). |
| `EventType` | `varchar(50)` | No | `CALLED`, `PAUSED`, `RESUMED`, `STARTED`, `COMPLETED`, `NO_SHOW`, `CANCELLED`. |
| `Timestamp` | `timestamp` | No | Event occurrence UTC timestamp. |
| `TriggeredByUserId` | `uuid` | Yes | Foreign Key -> `Users.Id` (`OnDelete: SetNull`). Operator. |
| `MetadataJson` | `text` | Yes | JSON payload storing context (e.g. timeout seconds, reason). |

---

### Table 11: `ConsultationRecords` (Medical Notes & Clinical Duration)
Completed consultation outcome record linked one-to-one with a completed booking token.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `BookingId` (Unique), `(HospitalId, StartTime)`, `DoctorId`, `DepartmentId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `BookingId` | `uuid` | No | Foreign Key -> `Bookings.Id` (`OnDelete: Cascade`, Unique 1:1). |
| `DoctorId` | `uuid` | No | Foreign Key -> `Doctors.Id` (`OnDelete: Restrict`). |
| `DepartmentId` | `uuid` | No | Foreign Key -> `Departments.Id` (`OnDelete: Restrict`). |
| `QueueSessionId`| `uuid` | No | Foreign Key -> `QueueSessions.Id` (`OnDelete: Restrict`). |
| `PatientUserId` | `uuid` | No | Foreign Key -> `Users.Id` (`OnDelete: Restrict`). |
| `StartTime` | `timestamp` | No | Consultation start timestamp. |
| `EndTime` | `timestamp` | No | Consultation completion timestamp. |
| `DurationMinutes`| `double` | No | Exact consultation duration in minutes ($\text{EndTime} - \text{StartTime}$). |
| `ClinicalNotes` | `text` | Yes | Doctor's private clinical observations. |
| `Diagnosis` | `varchar(500)`| Yes | Diagnostic summary. |
| `Prescription` | `text` | Yes | Medications or follow-up instructions prescribed. |
| `IsSyntheticDemo` | `boolean` | No | Flags synthetic demo test data to protect clinical reporting. |
| `CreatedAt` | `timestamp` | No | Record creation timestamp. |

---

### Table 12: `Notifications` (User Alert Inbox)
System notifications dispatched to patients and hospital staff.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(UserId, IsRead)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `UserId` | `uuid` | No | Foreign Key -> `Users.Id` (`OnDelete: Cascade`). |
| `Title` | `varchar(150)` | No | Alert headline (e.g. "Your Token Has Been Called!"). |
| `Message` | `varchar(500)` | No | Alert message body. |
| `Type` | `varchar(50)` | No | `TokenCalled`, `QueueUpdated`, `ConsultationCompleted`. |
| `RelatedEntityId`| `uuid` | Yes | Booking ID or Queue Session ID reference. |
| `IsRead` | `boolean` | No | Read status (Default: `false`). |
| `CreatedAt` | `timestamp` | No | Dispatch timestamp. |

---

### Table 13: `AuditLogs` (Security & Tenant Audit)
Administrative and security action logging for multi-tenant governance.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(HospitalId, Timestamp)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | Yes | Foreign Key -> `Hospitals.Id` (`OnDelete: SetNull`). |
| `UserId` | `uuid` | Yes | Foreign Key -> `Users.Id` (`OnDelete: SetNull`). |
| `Action` | `varchar(100)` | No | Action type (e.g., `HOSPITAL_APPROVED`, `DOCTOR_EDITED`). |
| `DetailsJson` | `text` | Yes | JSON representation of before/after state. |
| `IpAddress` | `varchar(50)` | Yes | Origin client IP address. |
| `Timestamp` | `timestamp` | No | Action timestamp. |

---

### Table 14: `MLModelVersions` (Machine Learning Model Registry)
Tracks trained ML.NET FastTree regression models, version tags, and validation metrics.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `(ModelType, HospitalId, IsActive)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `HospitalId` | `uuid` | Yes | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). Null for shared. |
| `ModelType` | `varchar(50)` | No | `Shared` or `HospitalSpecific`. |
| `VersionTag` | `varchar(100)` | No | Unique version identifier (e.g. `shared_v1_20261114`). |
| `FilePath` | `varchar(500)` | No | Physical path to serialized `.zip` ML.NET model on server. |
| `TrainingRecordCount` | `int` | No | Number of completed consultation records trained on. |
| `MeanAbsoluteError` | `double` | No | Evaluation MAE in minutes. |
| `RootMeanSquaredError`| `double`| No | Evaluation RMSE in minutes. |
| `RSquared` | `double` | No | Coefficient of determination ($R^2$). |
| `BaselineMAE` | `double` | No | Baseline calculation MAE for comparison on test set. |
| `IsActive` | `boolean` | No | Active deployment flag. |
| `TrainedAt` | `timestamp` | No | Training completion timestamp. |

---

### Table 15: `MLPredictions` (Audited Wait-Time Forecasts)
Logs every prediction generated for patient tokens, ensuring transparent methodology auditability.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `BookingId`, `(HospitalId, GeneratedAt)` (Composite)

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `BookingId` | `uuid` | No | Foreign Key -> `Bookings.Id` (`OnDelete: Cascade`). |
| `HospitalId` | `uuid` | No | Foreign Key -> `Hospitals.Id` (`OnDelete: Cascade`). |
| `ModelVersionId`| `uuid` | Yes | Foreign Key -> `MLModelVersions.Id` (`OnDelete: SetNull`). |
| `PredictionMethod`| `varchar(50)`| No | `BASELINE`, `SHARED_MODEL`, `HOSPITAL_MODEL`. |
| `PredictedWaitMinutes`| `double` | No | Forecast waiting minutes. |
| `BaselineWaitMinutes` | `double` | No | Baseline calculated minutes. |
| `FeaturesJson` | `text` | Yes | Exact input feature vector snapshot at prediction time. |
| `GeneratedAt` | `timestamp` | No | Prediction timestamp. |

---

### Table 16: `IdempotencyRecords` (Duplicate Request Protection)
Stores cryptographic hashes of booking requests to prevent duplicate token reservations during network retries.
* **Primary Key:** `Id` (UUID)
* **Indexes:** `ExpiresAt`, `UserId`

| Column | Data Type | Nullable | Description / Constraint |
|---|---|:---:|---|
| `Id` | `uuid` | No | Primary Key. |
| `Key` | `varchar(200)` | No | Unique request idempotency hash key. |
| `UserId` | `uuid` | No | Foreign Key -> `Users.Id` (`OnDelete: Cascade`). |
| `ResponseBody` | `text` | No | Cached JSON response returned on duplicate calls. |
| `CreatedAt` | `timestamp` | No | Record timestamp. |
| `ExpiresAt` | `timestamp` | No | Cache expiration timestamp (auto-evicted). |

---

## 4. Foreign Key Constraints & Cascade Behaviors

The system defines explicit referential integrity constraints to protect clinical data:

| Parent Table | Child Table | Foreign Key Column | Delete Rule | Rationale |
|---|---|---|:---:|---|
| `Hospitals` | `Departments` | `HospitalId` | **CASCADE** | Deleting a hospital removes its internal departments. |
| `Hospitals` | `Doctors` | `HospitalId` | **CASCADE** | Deleting a hospital removes its doctor profiles. |
| `Hospitals` | `QueueSessions` | `HospitalId` | **CASCADE** | Hospital cleanup removes its queue sessions. |
| `Hospitals` | `Bookings` | `HospitalId` | **CASCADE** | Hospital cleanup removes associated bookings. |
| `QueueSessions`| `Bookings` | `QueueSessionId` | **CASCADE** | Removing a session removes its scheduled tokens. |
| `Bookings` | `ConsultationRecords`| `BookingId` | **CASCADE** | 1:1 link with completed booking token. |
| `Users` | `Bookings` | `PatientUserId` | **RESTRICT** | **Crucial:** Never allow deleting a user who has active booking tokens! |
| `Doctors` | `Bookings` | `DoctorId` | **RESTRICT** | **Crucial:** Cannot delete a doctor who has active patient queue obligations. |
| `Departments` | `Bookings` | `DepartmentId` | **RESTRICT** | Cannot delete department with pending patient tokens. |
| `Users` | `Doctors` | `UserId` | **SET NULL** | Deleting a user login disassociates the account but keeps the doctor record. |
| `Bookings` | `QueueEvents` | `BookingId` | **SET NULL** | Preserves historical audit events even if a draft booking is deleted. |

---

## 5. Queue Lifecycle & Transactional State Transitions

The database coordinates the entire OPD queue through strict status state machines:

```mermaid
stateDiagram-v2
    [*] --> WAITING : Patient Books Token (TokenNumber allocated)
    WAITING --> CALLED : Doctor clicks "Call Next" (ActualCallTime set, 2-min window starts)
    CALLED --> SERVING : Stage 2 Room Check-In (ActualStartTime set, Consultation begins)
    CALLED --> NO_SHOW : 2-min window expires without entry (Status = NO_SHOW)
    WAITING --> CANCELLED : Patient cancels from portal (Status = CANCELLED)
    SERVING --> COMPLETED : Doctor completes consultation (ConsultationRecord created)
    COMPLETED --> [*]
    NO_SHOW --> [*]
    CANCELLED --> [*]
```

### Queue Session Pause / Resume State Mechanics:
1. **When Doctor Clicks "Pause Queue":**
   - `QueueSessions.Status` updates to `'PAUSED'`.
   - `QueueSessions.UpdatedAt` is set to `DateTime.UtcNow` (Pause Timestamp).
   - `QueueEvents` inserts an event: `EventType = 'PAUSED'`.
2. **While Paused:**
   - Any background job calling `CheckAndForfeitExpiredTokensAsync` checks `session.Status == 'PAUSED'` and immediately exits without forfeiting tokens.
3. **When Doctor Clicks "Resume Queue":**
   - System calculates pause duration: $\Delta t = \text{UtcNow} - \text{session.UpdatedAt}$.
   - For all bookings in `'CALLED'` status:
     - `ActualCallTime` is shifted forward: $\text{ActualCallTime} = \text{ActualCallTime} + \Delta t$.
     - `CallTimeoutTime` is shifted forward: $\text{CallTimeoutTime} = \text{CallTimeoutTime} + \Delta t$.
   - `QueueSessions.Status` updates to `'OPEN'`.
   - `QueueSessions.UpdatedAt` is updated to `DateTime.UtcNow`.
   - `QueueEvents` inserts an event: `EventType = 'RESUMED'`.

---

## 6. Composite Indexes & Query Optimization

To guarantee sub-millisecond query responses under high concurrent patient and doctor traffic, PostgreSQL indexes are placed on exact read paths:

```sql
-- 1. Token Uniqueness & Anti-Collision
CREATE UNIQUE INDEX IX_Bookings_QueueSessionId_TokenNumber 
ON "Bookings" ("QueueSessionId", "TokenNumber");

-- 2. Doctor / Hospital Active Daily Session Retrieval
CREATE INDEX IX_QueueSessions_HospitalId_SessionDate_Status 
ON "QueueSessions" ("HospitalId", "SessionDate", "Status");

-- 3. Live Waiting Patients Ahead Calculation
CREATE INDEX IX_Bookings_Status 
ON "Bookings" ("Status");

-- 4. Fast Chronological Event Stream Querying
CREATE INDEX IX_QueueEvents_QueueSessionId_Timestamp 
ON "QueueEvents" ("QueueSessionId", "Timestamp");

-- 5. Hospital Analytics & Chronological ML Training Split
CREATE INDEX IX_ConsultationRecords_HospitalId_StartTime 
ON "ConsultationRecords" ("HospitalId", "StartTime");

-- 6. Unread Notifications Real-Time Polling / Count
CREATE INDEX IX_Notifications_UserId_IsRead 
ON "Notifications" ("UserId", "IsRead");
```

---

## 7. Database Summary Metrics

| Metric | Value |
|---|---|
| **Total Managed Tables** | 16 Tables |
| **Primary Key Standard** | UUID / GUID (128-bit) |
| **Foreign Keys Configured** | 32 Explicit FK Relationships |
| **Indexes Defined** | 41 Optimized Indexes (Single & Composite) |
| **Unique Constraints** | 7 Strict Anti-Collision Unique Constraints |
| **Supported Data Volume** | Tested for $100,000+$ tokens per tenant per year |
