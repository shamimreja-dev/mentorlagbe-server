import { auth } from "../lib/auth.js";
import { col } from "../config/db.js";

const accounts = [
  { name: "Admin MentorLagbe", email: "admin@mentorlagbe.com", password: "Admin@123", role: "admin" },
  { name: "Rahim Uddin", email: "rahim@tutor.com", password: "Tutor@123", role: "tutor", plan: "pro", bio: "BUET graduate, 6 years teaching Math & Physics." },
  { name: "Nusrat Jahan", email: "nusrat@tutor.com", password: "Tutor@123", role: "tutor", bio: "IELTS 8.5 scorer, English & IELTS coach." },
  { name: "Tanvir Hasan", email: "tanvir@tutor.com", password: "Tutor@123", role: "tutor", plan: "pro", bio: "Software engineer teaching programming & ICT." },
  { name: "Ayesha Siddika", email: "ayesha@student.com", password: "Student@123", role: "student" },
  { name: "Sabbir Ahmed", email: "sabbir@student.com", password: "Student@123", role: "student" },
];

const T = { rahim: "Rahim Uddin", nusrat: "Nusrat Jahan", tanvir: "Tanvir Hasan" };
const tuitionData = [
  ["HSC Higher Math Batch", "Math", "Class 11-12 (HSC)", "Offline", "Dhanmondi, Dhaka", 3000, 3, "rahim"],
  ["SSC Physics Crash Course", "Physics", "Class 9-10 (SSC)", "Online", "Zoom", 2000, 3, "rahim"],
  ["1-on-1 Calculus Mentorship", "Math", "University", "Online", "Google Meet", 4000, 2, "rahim"],
  ["IELTS Band 7+ Preparation", "IELTS", "Professional", "Online", "Zoom", 3500, 4, "nusrat"],
  ["Spoken English for Beginners", "English", "Any Level", "Offline", "Uttara, Dhaka", 1800, 3, "nusrat"],
  ["Class 8 English Grammar", "English", "Class 6-8", "Offline", "Mirpur, Dhaka", 1500, 3, "nusrat"],
  ["JavaScript & React Bootcamp", "Programming", "Professional", "Online", "Discord + Zoom", 5000, 4, "tanvir"],
  ["Python for Beginners", "Programming", "Class 9-10 (SSC)", "Online", "Google Meet", 2500, 3, "tanvir"],
  ["HSC ICT Complete Course", "ICT", "Class 11-12 (HSC)", "Offline", "Banani, Dhaka", 2200, 3, "tanvir"],
  ["Organic Chemistry Masterclass", "Chemistry", "Class 11-12 (HSC)", "Online", "Zoom", 2800, 3, "rahim"],
  ["Biology Admission Preparation", "Biology", "Class 11-12 (HSC)", "Offline", "Mohammadpur, Dhaka", 2600, 4, "nusrat"],
  ["Data Structures & Algorithms", "Programming", "University", "Online", "Google Meet", 4500, 3, "tanvir"],
];

async function run() {
  // users
  for (const a of accounts) {
    if (!(await col.users().findOne({ email: a.email }))) {
      await auth.api.signUpEmail({ body: { name: a.name, email: a.email, password: a.password } });
    }
    await col.users().updateOne({ email: a.email }, {
      $set: {
        role: a.role, plan: a.plan || "free", bio: a.bio || "", phone: "01700000000",
        image: `https://i.pravatar.cc/200?u=${a.email}`,
      },
    });
  }

  // tuitions (re-seedable)
  await col.tuitions().deleteMany({ seeded: true });
  await col.applications().deleteMany({ seeded: true });
  const emailOf = (k) => `${k}@tutor.com`;
  const docs = tuitionData.map(([title, subject, classLevel, mode, location, monthlyFee, daysPerWeek, k], i) => ({
    title, subject, classLevel, mode, location, monthlyFee, daysPerWeek,
    bannerImage: `https://picsum.photos/seed/${subject}${i}/800/500`,
    description: `${title}: structured lessons, weekly tests, doubt-solving sessions and personal feedback. Suitable for students aiming for top results.`,
    tutorName: T[k], tutorEmail: emailOf(k),
    approvalStatus: i === 11 ? "pending" : "approved", // 1 pending for admin demo
    isActive: true, reviews: [], seeded: true,
    createdAt: new Date(Date.now() - i * 86400000),
  }));
  const inserted = await col.tuitions().insertMany(docs);
  const ids = Object.values(inserted.insertedIds);

  // sample applications
  const mk = (idx, student, status) => ({
    tuitionId: String(ids[idx]), tuitionTitle: docs[idx].title, subject: docs[idx].subject,
    monthlyFee: docs[idx].monthlyFee, tutorEmail: docs[idx].tutorEmail, tutorName: docs[idx].tutorName,
    studentName: student === "ayesha" ? "Ayesha Siddika" : "Sabbir Ahmed",
    studentEmail: `${student}@student.com`, studentPhone: "01711111111",
    preferredSchedule: "Sat, Mon, Wed - 6PM", studentNote: "I want to improve my result.",
    status, appliedAt: new Date(), seeded: true,
  });
  await col.applications().insertMany([
    mk(0, "ayesha", "accepted"), mk(3, "ayesha", "pending"), mk(6, "sabbir", "pending"), mk(1, "sabbir", "rejected"),
  ]);

  console.log("🌱 Seed complete");
  console.log("Admin:   admin@mentorlagbe.com / Admin@123");
  console.log("Tutor:   rahim@tutor.com / Tutor@123");
  console.log("Student: ayesha@student.com / Student@123");
  process.exit(0);
}
run().catch((e) => { console.error(e); process.exit(1); });