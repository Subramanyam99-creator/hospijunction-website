# Privacy Policy

**Last Updated: 28 November 2026**

**Univerin Private Limited** ("HospiJunction," "we," "us") respects your privacy and is committed to protecting your personal data. This Privacy Policy explains what information we collect, why we collect it, how we use it, and your rights under India's **Digital Personal Data Protection Act, 2023 (DPDP Act)**.

This policy applies to the HospiJunction mobile app, our website (hospijunction.com), the hospital dashboard, and any related services.

---

## 1. Who We Are

We are the Data Fiduciary for the personal data you provide to the Service. We can be reached at:
- Email: **privacy@hospijunction.com**
- Address: **5-31 Bommana Palli, Gundagallu, Madanapalle, Chittoor - 517432, Andhra Pradesh, India**

## 2. What Data We Collect

### 2.1 Information You Provide Directly

When you sign up and use the Service, we collect:
- **Identity data**: Full name, date of birth, gender
- **Contact data**: Email address, mobile phone number
- **Address data**: City (for matching to nearby hospitals)
- **Family member data**: If you book on behalf of a family member, we store their name, age, gender, and relationship to you
- **Health-related data**: Symptoms or notes you optionally provide when booking (see also Section 2.3 for health records added by hospitals)
- **Account credentials**: Encrypted password (we never see your plain-text password)

### 2.2 Information Generated Through Use

- **Booking history**: Hospitals, doctors, dates, times, and status of appointments
- **Queue activity**: Token numbers, check-in times
- **Reviews and ratings** you submit
- **Device data**: Device type, OS version, app version, push notification token
- **Usage data**: Screens visited, features used (used in aggregate for improving the Service)

### 2.3 Health Records Added by Hospitals (Vitals and Medical Records)

When you visit a hospital that uses HospiJunction, the hospital's staff may record health information about your visit in the hospital's part of the app. This can include:
- **Vitals**: blood pressure, pulse, temperature, oxygen level (SpO2), blood sugar, weight, height, breathing rate, and notes
- **Medical records**: prescriptions (medicine names, dose and timing), diagnosis or doctor's notes, and reports the hospital uploads (for example, photos or PDFs of lab reports)

These records are linked to your appointment, and to the family member the appointment was for, if any.

**Who can see them**: only the hospital that created the record, through its own staff login. Other hospitals on HospiJunction **cannot** see your vitals or medical records. HospiJunction staff do not look at them, except when strictly necessary to fix a technical problem or when required by law.

**Our role**: the hospital decides what to record and is responsible for these records as your treating healthcare provider. HospiJunction stores and protects them **on the hospital's behalf** (as its Data Processor) and does not use them for any other purpose. We never use health records for advertising, and we never sell them.

To get a copy of your records, or to ask for a correction, contact the hospital that treated you. You can also write to **privacy@hospijunction.com** and we will help you reach the hospital.

### 2.4 Payment Information

Payments are processed through **Razorpay**. We do NOT see, store, or have access to your card numbers, UPI IDs, or bank details. Razorpay handles all payment data under their PCI-DSS-compliant infrastructure. We only receive a transaction ID and status (success/failure).

### 2.5 What We Do NOT Collect

- We do NOT ask you to upload your own medical records. Only the hospital that treats you can add vitals or medical records (see Section 2.3)
- We do NOT track your location in the background
- We do NOT access your contacts, camera, or photos without your explicit action

## 3. How We Use Your Data

We use your data only for legitimate purposes, including:

| Purpose | Legal Basis |
|---|---|
| Creating and managing your account | Contract |
| Processing appointment bookings | Contract |
| Communicating booking confirmations, queue updates, reminders | Contract |
| Processing payments via Razorpay | Contract |
| Storing vitals and medical records for the hospital that treated you | On behalf of the hospital, which must keep medical records by law |
| Providing customer support | Contract |
| Improving the Service and fixing bugs | Legitimate interest |
| Detecting fraud and abuse | Legitimate interest |
| Complying with legal obligations (tax records, etc.) | Legal obligation |

We do **NOT** sell your data to third parties. We do **NOT** use your data for unrelated advertising.

## 4. How We Share Your Data

We share your data only when necessary:

### 4.1 With Hospitals You Book

When you book an appointment, the hospital receives:
- Your name (or your family member's name)
- Phone number
- Age and gender
- Selected appointment date and time
- Symptoms or notes you provided (if any)

This is necessary for the hospital to provide the service. Hospitals are contractually bound to treat your data confidentially.

Vitals and medical records stay with the hospital that created them. They are **not** shared with any other hospital.

### 4.2 With Service Providers (Processors)

We work with trusted vendors who help us operate the Service:
- **Supabase** (database, login, and secure file storage, including medical record files) — its servers may be located outside India
- **Razorpay** (payment processing) — based in India, PCI-DSS-compliant
- **Expo / Google Firebase** (push notifications, and some website sign-ins) — for sending notifications to your device
- **Zoho ZeptoMail** (email) — for sending booking, account and invoice emails
- **GitHub Pages** (website hosting) — for our public website

These vendors process your data on our behalf under strict confidentiality agreements.

### 4.3 With Authorities

We may disclose data if required by law, court order, or to prevent harm — but only the minimum necessary.

### 4.4 In Business Transfers

If HospiJunction is acquired or merged, your data may transfer to the new entity, who must honor this Privacy Policy.

## 5. How Long We Keep Your Data

- **Account data**: Retained while your account is active. Deleted within 90 days of account deletion request.
- **Booking history**: Retained while your account is active and deleted when you delete your account, except the payment and invoice records below.
- **Payment and GST invoice records**: Kept for as long as Indian tax law requires (currently about 8 years).
- **Vitals and medical records added by hospitals**: Kept for **3 years from your last visit** to that hospital, because Indian medical regulations require hospitals to keep patient records for at least 3 years. They are then deleted automatically. If a record is needed for an ongoing legal case or complaint, it is kept until that is resolved. Deleting your HospiJunction account does not delete these records before the 3 years are over, because the hospital is legally required to keep them; until then, only that hospital can see them. If a hospital closes its HospiJunction account, that hospital's records are deleted from HospiJunction; the hospital remains responsible for keeping its own copy for as long as the law requires.
- **Customer support communications**: 3 years.

## 6. How We Protect Your Data

We implement industry-standard security measures:
- **Encryption in transit**: TLS 1.2+ for all data sent between your device and our servers
- **Encryption at rest**: Database-level encryption via Supabase
- **Access control**: Only authorized personnel can access user data
- **Row-Level Security (RLS)** policies prevent users from seeing each other's data, and stop one hospital from seeing another hospital's patients
- **Medical record files** are kept in private storage and can only be opened by the hospital that uploaded them, using short-lived secure links
- **No plaintext passwords**: All passwords are hashed using industry-standard algorithms

Despite these measures, no system is 100% secure. We will notify you of any breach affecting your data as required by the DPDP Act.

## 7. Your Rights Under the DPDP Act

As a Data Principal, you have the following rights:

1. **Right to access** — Request a copy of personal data we hold about you. For vitals and medical records, the hospital that treated you will provide the copy; we will help you reach them
2. **Right to correction** — Update or correct inaccurate information (also doable in-app via Profile). Corrections to medical records are made by the hospital that created them
3. **Right to erasure** — Request deletion of your account and associated data
4. **Right to withdraw consent** — For any processing based on consent
5. **Right to grievance redressal** — File a complaint with our Grievance Officer (see Section 11)
6. **Right to nominate** — Nominate someone to exercise your rights in case of your death or incapacity

To exercise any of these rights, email us at **privacy@hospijunction.com**. We will respond within 30 days.

## 8. Children's Privacy

The Service is not designed for users under 18. Parents and guardians may book appointments for their children using the "Family Member" feature. If we learn that a user under 18 has created their own account, we will delete it. Vitals and medical records for a child are linked to the parent's or guardian's account and are protected in the same way as described in Section 2.3.

## 9. Cookies and Tracking

The mobile app does not use cookies. Our website uses only essential browser storage (for example, to keep a hospital signed in to its dashboard). We do not use advertising or tracking cookies.

## 10. International Data Transfers

Some of our service providers (such as Supabase) are based outside India. When data is transferred internationally, it is done so under appropriate safeguards as required by the DPDP Act.

## 11. Grievance Officer

In accordance with the DPDP Act and IT Rules:

**Grievance Officer**: Subramanyam Amudala
**Email**: **grievance@hospijunction.com**
**Address**: **5-31 Bommana Palli, Gundagallu, Madanapalle, Chittoor - 517432, Andhra Pradesh, India**
**Response time**: We will acknowledge complaints within 24 hours and resolve them within 30 days.

## 12. Changes to This Policy

We may update this Privacy Policy from time to time. Material changes will be notified via the app or email. The "Last Updated" date at the top reflects the latest version.

## 13. Contact Us

For privacy questions:
- Email: **privacy@hospijunction.com**
- Address: **5-31 Bommana Palli, Gundagallu, Madanapalle, Chittoor - 517432, Andhra Pradesh, India**

---

*By using HospiJunction, you acknowledge that you have read and understood this Privacy Policy.*
