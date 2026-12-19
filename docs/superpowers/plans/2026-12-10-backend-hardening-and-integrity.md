# Backend Hardening and Integrity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the concrete security and state-integrity gaps identified by the Servora security checklist without inventing undefined financial or review policies.

**Architecture:** Keep the existing Express/Mongoose services, add boundary middleware at the app edge, store OTP expiry and webhook event IDs durably, and keep all projections free of secrets. Implement only invariants already specified by the product: paid-only assignment, verified-provider-only jobs, private KYC files, and one-time expiring OTPs.

**Tech Stack:** Node.js, Express, Mongoose, Zod, existing `express-rate-limit`, Multer, Razorpay HMAC, Node test runner.

**Scope:** Rate limiting/body limits/security headers, NoSQL-key rejection, OTP expiry/replay protection, Razorpay webhook deduplication, provider service-area enforcement, and upload content signatures.

**Out of scope pending business decisions:** reviews, complaints/warranty policy, refunds, provider commissions/payouts, DPDP deletion/export, and append-only audit retention rules.

### Task 1: Boundary hardening

- [x] Add failing tests for NoSQL operator rejection and boundary middleware.
- [x] Implement edge middleware, security headers, body limits, and login rate limiting.
- [x] Run the full suite.

### Task 2: Expiring OTPs and provider service-area checks

- [x] Add failing tests for expired start OTPs and unsupported provider PIN codes.
- [x] Add expiry fields and lifecycle checks; enforce provider service PINs during assignment.
- [x] Run lifecycle tests and the full suite.

### Task 3: Webhook event idempotency

- [x] Add failing tests for duplicate event IDs.
- [x] Add a unique Razorpay webhook-event model and persist the event before business mutation.
- [x] Run payment tests and the full suite.

### Task 4: File content signatures

- [x] Add failing tests for renamed executable/HTML payloads.
- [x] Validate PDF/JPEG/PNG magic bytes after Multer and before ImageKit.
- [x] Run upload tests and the full suite.
