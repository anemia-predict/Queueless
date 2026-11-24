# QueueLess

## Smart Healthcare OPD Queue & Multi-Tenant Hospital Management System

# Statement of Work

---

**Document Version:** 1.0  
**Project:** QueueLess OPD Queue & Multi-Tenant Hospital Platform  
**Target Architecture:** ASP.NET Core 8 Web API & React 18 TypeScript Single-Page Application  

---

<div style="page-break-after: always;"></div>

# Contents

- [1 INTRODUCTION](#1-introduction)
  - [1.1 Project Title](#11-project-title)
  - [1.2 Purpose](#12-purpose)
  - [1.3 System Scope](#13-system-scope)
- [2 FUNCTIONAL REQUIREMENTS](#2-functional-requirements)
  - [2.1 Application Overview](#21-application-overview)
  - [2.2 Application Scope / High Level Requirements](#22-application-scope--high-level-requirements)
    - [2.2.1 Platform Administrator Module](#221-platform-administrator-module)
    - [2.2.2 Hospital Administrator Module](#222-hospital-administrator-module)
    - [2.2.3 Doctor Consultation & Queue Console Module](#223-doctor-consultation--queue-console-module)
    - [2.2.4 Security & Check-In Desk Module (Two-Stage Verification)](#224-security--check-in-desk-module-two-stage-verification)
    - [2.2.5 Patient Portal & Mobile Token Tracker Module](#225-patient-portal--mobile-token-tracker-module)
  - [2.3 Assumptions](#23-assumptions)
  - [2.4 Deliverables](#24-deliverables)
- [3 SYSTEM REQUIREMENTS](#3-system-requirements)
  - [3.1 System Interface](#31-system-interface)
  - [3.2 User Interface](#32-user-interface)
  - [3.3 Communication Interface](#33-communication-interface)
  - [3.4 Availability & Fault Tolerance](#34-availability--fault-tolerance)
  - [3.5 Usability](#35-usability)
  - [3.6 Maintainability](#36-maintainability)
  - [3.7 Hardware Requirements](#37-hardware-requirements)
  - [3.8 Software Requirements](#38-software-requirements)

---

<div style="page-break-after: always;"></div>

# 1 INTRODUCTION

### 1.1 Project Title
**QueueLess: Smart Healthcare OPD Queue & Multi-Tenant Hospital Management System**

### 1.2 Purpose
This document provides a comprehensive Statement of Work and functional specification for the development and deployment of **QueueLess**. It outlines the exact problem statement, business workflows, multi-tenant architecture, role-based modules, and technical specifications of the application.

QueueLess is designed to eradicate overcrowded Outpatient Department (OPD) waiting rooms, streamline doctor consultation throughput, eliminate patient no-shows, and provide real-time queue visibility using duplex SignalR communication and intelligent wait-time prediction algorithms. This document walks the engineering team, stakeholders, and evaluators through the functional requirements and architectural standards required to deliver a standalone, enterprise-grade production deployment.

### 1.3 System Scope
The QueueLess system is a full-stack, cloud-ready web application providing:
- Multi-tenant partitioning for independent hospitals, departments, and doctors.
- Real-time token synchronization across hospital admission desks, doctor consultation rooms, and patient mobile devices.
- A tamper-proof two-stage QR check-in workflow (Stage 1: Hospital Building Entrance; Stage 2: Doctor Chamber Entrance).
- A 2-minute patient arrival countdown window with dynamic pause/resume time freezing to guarantee fair queue progression.
- Machine learning and empirical pacing algorithms for transparent wait-time estimation.

---

# 2 FUNCTIONAL REQUIREMENTS

This section provides a high-level overview and exhaustive functional specification of all core application modules.

### 2.1 Application Overview
The QueueLess system consists of five primary functional modules:
- **Platform Administrator Module** (Global Multi-Tenant Governance)
- **Hospital Administrator Module** (Tenant Setup, Doctor Onboarding & Scheduling)
- **Doctor Consultation & Queue Console Module** (Queue Operations & Live Token Calls)
- **Security & Check-In Desk Module** (Building & Chamber QR Physical Verification)
- **Patient Portal & Mobile Token Tracker Module** (Online Booking, Live ETA & QR Pass)

---

### 2.2 Application Scope / High Level Requirements

#### 2.2.1 Platform Administrator Module

The Platform Administrator module enables central management and governance across all tenant hospitals on the network.

**Core Functions:**
- Authenticate platform administrators securely via JWT token credentials.
- View global system health, active tenant hospitals, total registered patients, and active ML models.
- Review and approve new hospital registration applications (Pending, Approved, Suspended).
- Audit tenant activity and manage system-wide security policies.

**Fields & Workflows:**
- **Hospital Approval:**
  - View Hospital Name, Registration Number, State, City, Contact Email, Contact Phone, and License Document reference.
  - Actions: `<Approve Hospital>`, `<Suspend Hospital>`, `<Reactivate Hospital>`.
- **System Metrics & Analytics:**
  - Displays Total Registered Hospitals, Approved Hospitals, Total Patient Consultations Completed, and Active Wait Prediction Engine performance metrics (Mean Absolute Error, Baseline MAE).

---

#### 2.2.2 Hospital Administrator Module

The Hospital Administrator module manages day-to-day administrative operations within a specific hospital tenant boundary.

**Core Functions:**
- Secure authentication for hospital administrators.
- Department setup and clinical specialty management.
- Doctor profile creation, doctor portal credential assignment, and account editing.
- Doctor weekly shift schedule generation.
- Daily queue session creation and initialization.
- Real-time operational reporting (daily OPD patient load, average wait times, no-show rate).

**Fields & Workflows:**
- **Doctor & Staff Management:**
  - Facilitates the administrator to add and onboard a new doctor with the following details:
    - Full Name
    - Medical Registration / License Number
    - Department ID / Specialization
    - Room / Cabin Number
    - Consultation Fee
    - Average Consultation Duration (in minutes)
    - Doctor Portal Account: Email Address and Secure Password
  - Facilitates editing existing doctor records and updating login credentials on demand via `<Set Login / Edit Credentials>` modal.
- **Doctor Scheduling:**
  - Allows the administrator to configure recurring weekly schedules:
    - Doctor Selection (from active roster)
    - Day of Week (Monday through Sunday)
    - Shift Start Time and Shift End Time
    - Maximum Patient Capacity per Session
    - Slot Duration (minutes)
- **Queue Session Activation:**
  - Allows opening and activating daily queue sessions:
    - Session Date (defaults to current date)
    - Department & Assigned Doctor
    - Operating Hours (Start Time to End Time)
    - Max Token Capacity (defaults to 30)
    - Action: `<Open Queue Session>`

---

#### 2.2.3 Doctor Consultation & Queue Console Module

The Doctor Consultation module provides doctors with an intuitive, real-time control console to manage waiting patients and conduct examinations.

**Core Functions:**
- Secure doctor authentication using credentials assigned by hospital admin.
- Automatic retrieval of the doctor's active daily OPD queue sessions.
- Dynamic **Live Serving Banner** displaying currently admitted patient or called token awaiting room entry.
- Next token calling mechanism that triggers a **2-minute arrival window** with real-time countdown.
- **Queue Pause / Resume with Time Freeze:**
  - Pausing the queue temporarily halts the patient arrival timer.
  - Resuming the queue recalculates elapsed pause duration and extends the arrival deadline by the exact pause duration, preventing premature patient token forfeiture.
- Consultation record entry (Clinical Notes, Diagnosis, Prescription, and Duration).
- Manual or automated forfeit / no-show marking for unadmitted tokens.

**Fields & Workflows:**
- **Queue Status Display:**
  - Status indicator: `OPEN`, `PAUSED`, `CLOSED`.
  - Action buttons: `<Pause Queue>`, `<Resume Queue>`.
- **Live Serving Banner:**
  - Displays `Currently Serving` token number and patient name when consultation is in progress.
  - Displays `Active Called Token (Awaiting Entry)` with live countdown badge when a patient is called.
  - Direct Action: `<Admit Patient & Start Consultation>` or `<Complete Consultation>`.
- **Waiting & Called Queue Table:**
  - Token Number (e.g., `#1`, `#2`, `#3`)
  - Patient Full Name
  - Status & Timer (`WAITING`, `CALLED` with `CountdownBadge`, `SERVING`, `COMPLETED`, `NO_SHOW`)
  - Two-Stage Check-In Indicators:
    - Stage 1: Building Check-In (`Building In` vs `Building Pending`)
    - Stage 2: Room Check-In (`In Room` vs `Room Pending`)
  - Actions: `<Admit & Start>`, `<Call Next Patient>`, `<Forfeit / No-Show>`.
- **Consultation Completion Modal:**
  - Pre-fills Token Number, Patient Name, and Start Time.
  - Inputs: Clinical Examination Notes, Diagnosis summary.
  - Action: `<Save & Complete Consultation>`. Automatically completes session and prompts to call the next patient.

---

#### 2.2.4 Security & Check-In Desk Module (Two-Stage Verification)

The Check-In Desk module ensures physical presence and orderly movement of patients through the hospital premises.

**Core Functions:**
- **Stage 1 (Building Entrance Desk):**
  - Security guards or receptionists scan the patient's Digital QR Pass or enter their Token Number upon physical arrival at the hospital gate.
  - Validates that the appointment date matches today and marks the patient as present on premise.
- **Stage 2 (Doctor Consultation Chamber Entrance):**
  - Clinic staff or doctor room scanner verifies the patient's token pass as they enter the consultation chamber.
  - Camera scanner supports dual modes: live video stream and high-resolution mobile camera photo fallback for cross-platform smartphone compatibility.
  - Manual Token # input fallback with instant alphanumeric verification.

**Fields & Workflows:**
- Input: QR Code Scan payload (JSON containing `bookingId` and `tokenNumber`) OR manual Token Number.
- Verification Checks:
  - Token belongs to the active queue session.
  - Stage 1 Building check-in completed prior to Stage 2 Room check-in.
  - Patient is admitted within their active 2-minute arrival window.

---

#### 2.2.5 Patient Portal & Mobile Token Tracker Module

The Patient Portal empowers patients to book appointments remotely and monitor their queue position live without waiting in crowded physical lobbies.

**Core Functions:**
- Patient account registration and login via Email/Password or mobile OTP.
- Multi-hospital search filtered by City, Specialty, and Doctor.
- Digital token reservation with instant confirmation and Digital QR Pass generation.
- **Live Queue Tracker:**
  - Real-time token position tracking (`X patients ahead of you`).
  - Estimated Service Time and Dynamic Wait Time Prediction.
  - Audible and visual alert notification when their token is called (`TokenCalled`).
  - Real-time 2-Minute Arrival Countdown:
    - Display frozen with message `⏸️ Queue Paused by Doctor (Timer Frozen)` when doctor pauses the queue.
    - Resumes ticking automatically upon queue resumption.
- Booking cancellation before arrival.
- Downloadable and printable Digital QR Pass with hospital contact information.

---

### 2.3 Assumptions
- The hospital premises provide Wi-Fi or cellular network connectivity for staff and patient mobile browsers.
- Initial platform administrator and default hospital tenant records are seeded into the database upon initial system migration.
- Patient booking tokens are strictly sequential per doctor session, starting at Token `#1`.
- Standard OPD consultation slots are initially budgeted at 10 to 15 minutes, adjusted dynamically by historical pacer heuristics.

### 2.4 Deliverables
- **Documentation:**
  - Statement of Work (SOW)
  - System Architecture Document & API Reference
  - Database Schema & Entity Relationship Diagram
  - Test Cases and Quality Assurance Execution Report
- **Software Deliverables:**
  - ASP.NET Core 8 Backend REST API with Entity Framework Core migrations.
  - React 18 TypeScript Frontend with Tailwind CSS and SignalR client integration.
  - Docker Compose container orchestration definitions for PostgreSQL 16+.
  - Fully functional multi-tenant database seeder with pre-configured demo roles.

---

# 3 SYSTEM REQUIREMENTS

### 3.1 System Interface
- **Backend Service:** ASP.NET Core 8 Web API built on modular Clean Architecture principles, running cross-platform on Windows, Linux, or containerized Docker environments.
- **Database Engine:** PostgreSQL 16+ utilizing Entity Framework Core (Npgsql) with Code-First migrations and connection pooling.
- **Real-Time Engine:** Microsoft ASP.NET Core SignalR WebSocket hub managing targeted message dispatching across tenant, session, and user communication groups.

### 3.2 User Interface
- **Frontend Framework:** React 18 with TypeScript and Vite build tooling.
- **Styling & Design System:** Tailwind CSS with responsive layout support, high-contrast badges, accessible font hierarchies, and mobile touch-friendly controls.
- **Device Support:** Responsive presentation across Desktop monitors (1920x1080), Tablets (iPad/Android 1024x768), and Mobile phones (iOS Safari and Android Chrome).

### 3.3 Communication Interface
- **HTTP / HTTPS:** RESTful APIs transmitting JSON payloads over TLS 1.3 / HTTPS.
- **WebSockets / SignalR:** Bi-directional duplex communication for immediate broadcast of events (`TokenCalled`, `QueueUpdated`, `ConsultationStarted`, `ConsultationCompleted`).
- **QR Serialization:** JSON payload encoded in standard ISO/IEC 18004 QR codes containing encrypted verification keys.

### 3.4 Availability & Fault Tolerance
- **Continuous Operation:** The system maintains token state persistently in PostgreSQL; browser refreshes or momentary network dropouts do not forfeit patient queue positions.
- **Automatic SignalR Reconnection:** Client frontend implements exponential backoff reconnection policies to seamlessly restore real-time channels after network disruptions.
- **Idempotency:** Token booking requests accept optional client-generated idempotency keys to prevent duplicate token assignment during network retries.

### 3.5 Usability
- Zero installation required for patients; operates directly within mobile web browsers.
- Clear multi-sensory notification triggers (visual banner, pulsing badges, and Web Audio API synthesizer chimes) when a patient token is called.
- High-visibility countdown badges showing exact minutes and seconds remaining before token forfeiture.

### 3.6 Maintainability
- Strong separation of concerns: Controller layer -> Service business layer -> Repository / DbContext data access layer.
- Comprehensive database migration history enabling one-command schema updates.
- Centralized configuration managed via `appsettings.json` and container environment variables.

---

### 3.7 Hardware Requirements

#### Server Requirements (Hosting Environment)
| Parameter | Minimum Requirement | Recommended Production Specification |
|---|---|---|
| **CPU Architecture** | Dual Core x64 (2.0 GHz) | Quad Core Intel Xeon or AMD EPYC (3.0 GHz+) |
| **System RAM** | 4 GB | 16 GB DDR4/DDR5 |
| **Disk Storage** | 20 GB SSD | 100 GB NVMe SSD (High IOPS) |
| **Network** | 100 Mbps Ethernet | 1 Gbps Dedicated Low-Latency Uplink |

#### Client Workstation / Mobile Requirements
| Device Type | Minimum Specification | Recommended Specification |
|---|---|---|
| **Doctor / Admin PC** | Dual Core CPU, 4 GB RAM, 1366x768 Display | Intel Core i5, 8 GB RAM, Full HD (1920x1080) |
| **Check-In Desk / Reception** | PC or Tablet with 720p WebCam / USB Scanner | Tablet or Laptop with 1080p Camera / 2D Scanner |
| **Patient Smartphone** | Android 8.0+ or iOS 13+ with camera support | Modern Android or iOS smartphone with 4G/5G/Wi-Fi |

---

### 3.8 Software Requirements

| Category | Component / Tool | Version |
|---|---|---|
| **Runtime Environment** | Microsoft .NET SDK | .NET 8.0 LTS |
| **Database Management** | PostgreSQL Server | Version 16.0 or higher |
| **Frontend Runtime** | Node.js & NPM | Node.js v18.x or v20.x LTS |
| **Frontend Tooling** | Vite & React | Vite 5.x / React 18.x |
| **Container Engine** | Docker & Docker Compose | Docker Engine 24.x+ |
| **Supported Browsers** | Google Chrome, Mozilla Firefox, Apple Safari, Microsoft Edge | Latest 2 major releases |
| **Operating System** | Windows 10/11, Ubuntu 22.04 LTS, macOS Sonoma | 64-bit OS |
| **Development IDE** | Visual Studio 2022 / VS Code / JetBrains Rider | Latest release |
