# MentorLagbe Server

REST API for **MentorLagbe**, a smart tuition and mentorship platform. It connects Tutors who post tuition batches or 1-on-1 mentorship with Students who search, apply and track applications, while Admins moderate listings, users and Stripe subscription revenue.

## Purpose

Students and parents struggle to find verified tutors by subject, class level, mode (Online/Offline) and budget. Tutors lack a structured place to showcase batches and manage enrollments. This server powers both sides: authentication, role-based access, tuition moderation, applications, Stripe Pro subscriptions and image uploads.

## Live Links
Live Server: https://mentorlagbe-server-832q.onrender.com
Live Client :https://mentorlagbe-client-woad.vercel.app
## Github Repo
Client: https://github.com/shamimreja-dev/mentorlagbe-client
Server: https://github.com/shamimreja-dev/mentorlagbe-server

## Test Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@mentorlagbe.com | Admin@123 |
| Tutor | rahim@tutor.com | Tutor@123 |
| Student | ayesha@student.com | Student@123 |

> Update these if you change the seed script.

## Key Features

- **Authentication:** BetterAuth with MongoDB adapter, email/password signup, optional Google login, role selection (student/tutor) at signup. Admin self-registration is blocked.
- **JWT security:** BetterAuth JWT plugin; every protected route verifies the token against the JWKS endpoint.
- **Role-based middlewares:** `verifyToken`, `verifyStudent`, `verifyTutor`, `verifyAdmin`.
- **Tuitions:** Tutors create, edit, delete and toggle (Active/Closed) their posts. Free plan: max 2 posts, Pro plan: unlimited. New or edited posts go to `pending` for admin approval.
- **Public browsing:** only `approved` and `isActive: true` tuitions are visible.
- **Server-side search, filter and pagination:** search by title/subject, filter by subject, class level and mode, with MongoDB `skip()` and `limit()`.
- **Applications:** only students can apply, duplicate applications are prevented (unique index plus check), students can cancel while `pending`, tutors accept or reject.
- **Admin panel endpoints:** platform stats, user role management, tuition approve/reject, transaction history.
- **Stripe Checkout:** Pro Tutor ($15) and Pro Student ($10). Fulfillment is idempotent and runs from both the webhook and the session verify endpoint, recording the payment and setting `plan: "pro"`.
- **ImgBB image upload:** the API key stays on the server; the client sends the file and gets back a URL.
- **Bookmarks:** Free students up to 5, Pro students unlimited.
- **Reviews and ratings:** accepted students can rate (1-5) and leave feedback on a tuition.
- **Seed script:** creates admin, tutor and student accounts plus 12 connected tuitions and sample applications.

## Security Notes

- All secrets (MongoDB, BetterAuth, Stripe, ImgBB) are stored in `.env` and never committed.
- Roles are always read fresh from the database after JWT verification.
- Users cannot sign up as admin or set their own plan.
- Payment fulfillment is idempotent, so a payment is never recorded twice.