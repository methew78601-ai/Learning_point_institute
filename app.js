require("dotenv").config();
console.log("[ENV] Loaded:", {
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID ? "***" : undefined,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET ? "***" : undefined,
});
const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const session = require("express-session");
let PDFDocument;
const nodemailer = require("nodemailer");
const crypto = require("crypto");
let Razorpay;
try { Razorpay = require("razorpay"); } catch { }

const app = express();

/* ================= PATHS ================= */
const DATA_DIR = path.join(__dirname, "data");
const STUDENTS_FILE = path.join(DATA_DIR, "students.json");
const REGISTRATIONS_FILE = path.join(DATA_DIR, "registrations.json");
const ADMINS_FILE = path.join(DATA_DIR, "admins.json");
const MOCK_TESTS_FILE = path.join(DATA_DIR, "mock_tests.json");
const MARKSHEETS_FILE = path.join(DATA_DIR, "marksheets.json");
const RESULTS_FILE = path.join(DATA_DIR, "results.json");
const STUDY_MATERIALS_FILE = path.join(DATA_DIR, "study_materials.json");
const OFFERS_FILE = path.join(DATA_DIR, "offers.json");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const PUBLIC_DIR = path.join(__dirname, "public");
const ADMIT_DIR = path.join(UPLOADS_DIR, "admit_cards");

/* ================= ENSURE FILES ================= */
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(ADMIT_DIR)) fs.mkdirSync(ADMIT_DIR);
if (!fs.existsSync(STUDENTS_FILE)) fs.writeFileSync(STUDENTS_FILE, "[]");
if (!fs.existsSync(REGISTRATIONS_FILE))
  fs.writeFileSync(REGISTRATIONS_FILE, "[]");

if (!fs.existsSync(ADMINS_FILE)) {
  fs.writeFileSync(
    ADMINS_FILE,
    JSON.stringify(
      [
        { username: "Deepak", password: "Ganga@123" },
        { username: "priyank", password: "infinity@123" },
      ],
      null,
      2
    )
  );
}

if (!fs.existsSync(MARKSHEETS_FILE)) fs.writeFileSync(MARKSHEETS_FILE, "[]");
if (!fs.existsSync(RESULTS_FILE)) fs.writeFileSync(RESULTS_FILE, "[]");
if (!fs.existsSync(STUDY_MATERIALS_FILE)) fs.writeFileSync(STUDY_MATERIALS_FILE, "[]");
if (!fs.existsSync(MOCK_TESTS_FILE)) fs.writeFileSync(MOCK_TESTS_FILE, "[]");
if (!fs.existsSync(OFFERS_FILE)) fs.writeFileSync(OFFERS_FILE, "[]");

/* ================= APP SETUP ================= */
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* ================= SESSION ================= */
app.use(
  session({
    secret: "ganga-secret-key",
    resave: false,
    saveUninitialized: false,
  })
);

/* ================= STATIC ================= */
app.use(express.static(PUBLIC_DIR));
app.use("/uploads", express.static(UPLOADS_DIR));

/* ================= HELPERS ================= */
const readJSON = file => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return [];
  }
};

const writeJSON = (file, data) =>
  fs.writeFileSync(file, JSON.stringify(data, null, 2));

const loadStudents = () => readJSON(STUDENTS_FILE);
const loadRegistrations = () => readJSON(REGISTRATIONS_FILE);
const loadAdmins = () => readJSON(ADMINS_FILE);
const loadMockTests = () => readJSON(MOCK_TESTS_FILE);
const loadMarksheets = () => readJSON(MARKSHEETS_FILE);
const loadResults = () => readJSON(RESULTS_FILE);
const loadStudyMaterials = () => readJSON(STUDY_MATERIALS_FILE);
const loadOffers = () => readJSON(OFFERS_FILE);
const writeOffers = (data) => writeJSON(OFFERS_FILE, data);

/* ================= PASSWORD HASHING (Admins) ================= */
const genSalt = (len = 16) => crypto.randomBytes(len).toString("hex");
const hashPassword = (password, salt = genSalt()) => {
  const hash = crypto.pbkdf2Sync(String(password), salt, 100000, 64, "sha512").toString("hex");
  return { salt, hash };
};
const verifyPassword = (password, salt, hash) => {
  try {
    const h = crypto.pbkdf2Sync(String(password), String(salt), 100000, 64, "sha512").toString("hex");
    return crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(String(hash), "hex"));
  } catch { return false; }
};

/* ================= REG NUMBER HELPER ================= */
const nextRegNumber = (students, prefix = "LPCI") => {
  const nums = (students || [])
    .map(s => String(s.regNumber || ""))
    .filter(r => r.toUpperCase().startsWith(prefix.toUpperCase()))
    .map(r => Number(r.replace(/^[A-Za-z]+/, "")))
    .filter(n => Number.isFinite(n) && n > 0);
  const currentMax = nums.length ? Math.max(...nums) : 0;
  const next = Math.max(currentMax + 1, 1);
  return `${prefix}${String(next).padStart(3, "0")}`;
};

const generateAdmitCard = async student => {
  try { if (!PDFDocument) PDFDocument = require("pdfkit"); } catch { }
  const fileName = `${student.regNumber}.pdf`;
  const filePath = path.join(ADMIT_DIR, fileName);
  if (PDFDocument) {
    const doc = new PDFDocument({ size: "A4", margin: 32 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    const pw = doc.page.width, ph = doc.page.height;

    doc.rect(16, 16, pw - 32, ph - 32).stroke("#000000");

    const logoPath = path.join(PUBLIC_DIR, "assets", "img1.jpg");
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, pw / 2 - 18, 28, { width: 36, height: 36, fit: [36, 36] });
    }
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(14).text("LEARNING POINT COMPUTER INSTITUTE", 16, 70, { width: pw - 32, align: "center" });
    doc.font("Helvetica-Bold").fontSize(12).text("STUDENT ADMIT CARD", 16, 88, { width: pw - 32, align: "center" });
    doc.font("Helvetica").fontSize(10).text("(Candidate Copy)", 16, 104, { width: pw - 32, align: "center" });

    const tableX = 28, tableY = 130, tableW = pw - 56, tableH = 320;
    doc.rect(tableX, tableY, tableW, tableH).stroke("#000");

    const photoBoxW = 140, photoBoxH = 180;
    const photoBoxX = tableX + tableW - photoBoxW - 10;
    const photoBoxY = tableY + 12;
    doc.rect(photoBoxX, photoBoxY, photoBoxW, photoBoxH).stroke("#000");

    const photoLocal = path.join(UPLOADS_DIR, path.basename(student.photoPath || ""));
    if (student.photoPath && fs.existsSync(photoLocal)) {
      doc.image(photoLocal, photoBoxX + 4, photoBoxY + 4, { width: photoBoxW - 8, height: photoBoxH - 8, fit: [photoBoxW - 8, photoBoxH - 8] });
    } else {
      doc.fontSize(10).text("Photo Required", photoBoxX + 22, photoBoxY + photoBoxH / 2 - 6);
    }

    const col1X = tableX + 10, col2X = tableX + 220, rowYStart = tableY + 16, rowH = 32;
    const drawRow = (label, value, idx) => {
      const y = rowYStart + idx * rowH;
      doc.moveTo(tableX + 1, y - 6).lineTo(tableX + tableW - 1, y - 6).stroke("#000");
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#000").text(label, col1X, y);
      doc.font("Helvetica").fontSize(11).fillColor("#000").text(String(value || "-"), col2X, y, { width: photoBoxX - col2X - 12 });
    };

    const centerName = "Learning Point Computer Institute";
    const centerAddress = "Jaspur (U.S.Nagar), Uttarakhand – 244712";

    drawRow("Registration Number", student.regNumber, 0);
    drawRow("Student Name", student.name, 1);
    drawRow("Father Name", student.fatherName, 2);
    drawRow("Date of Birth", student.dob, 3);
    drawRow("Mobile Number", student.mobile, 4);
    drawRow("Course Name", student.courseName, 5);
    drawRow("Center Name", centerName, 6);
    drawRow("Center Address", centerAddress, 7);

    doc.moveTo(tableX + 1, tableY + tableH - 1).lineTo(tableX + tableW - 1, tableY + tableH - 1).stroke("#000");

    const insX = tableX, insY = tableY + tableH + 14, insW = pw - 56, insH = 220;
    doc.rect(insX, insY, insW, insH).stroke("#000");
    doc.rect(insX, insY, insW, 22).fill("#e5e7eb");
    doc.fillColor("#000").font("Helvetica-Bold").fontSize(11).text("General Instructions", insX, insY + 4, { width: insW, align: "center" });
    doc.font("Helvetica").fontSize(10).fillColor("#000");
    const points = [
      "This admit card is mandatory for entry into the computer center.",
      "Student must carry this admit card during classes or practical sessions.",
      "Mobile phones and personal devices are not allowed inside the lab.",
      "Registration number and date of birth will be used for verification.",
      "Student must follow the rules and discipline of the institute."
    ];
    let yIns = insY + 30;
    points.forEach((p, i) => {
      doc.text(`${i + 1}. ${p}`, insX + 10, yIns, { width: insW - 20 });
      yIns += 18;
    });
    doc.end();
    await new Promise(resolve => stream.on("finish", resolve));
  } else {
    const content = [
      "%PDF-1.4",
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
      "4 0 obj << /Length 1200 >> stream",
      "BT /F1 12 Tf 60 780 Td (LEARNING POINT COMPUTER INSTITUTE) Tj ET",
      "BT /F1 11 Tf 60 760 Td (STUDENT ADMIT CARD - Candidate Copy) Tj ET",
      `BT /F1 10 Tf 60 720 Td (Reg. Number: ${(student.regNumber || '-')}) Tj ET`,
      `BT /F1 10 Tf 60 705 Td (Student Name: ${(student.name || '-')}) Tj ET`,
      `BT /F1 10 Tf 60 690 Td (Father Name: ${(student.fatherName || '-')}) Tj ET`,
      `BT /F1 10 Tf 60 675 Td (Date of Birth: ${(student.dob || '-')}) Tj ET`,
      `BT /F1 10 Tf 60 660 Td (Mobile Number: ${(student.mobile || '-')}) Tj ET`,
      `BT /F1 10 Tf 60 645 Td (Course Name: ${(student.courseName || '-')}) Tj ET`,
      "BT /F1 10 Tf 60 630 Td (Center Name: Learning Point Computer Institute) Tj ET",
      "BT /F1 10 Tf 60 615 Td (Center Address: Jaspur (U.S.Nagar), Uttarakhand – 244712) Tj ET",
      "endstream endobj",
      "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
      "xref 0 6 0000000000 65535 f 0000000010 00000 n 0000000060 00000 n 0000000111 00000 n 0000000301 00000 n 0000001600 00000 n trailer << /Root 1 0 R /Size 6 >> startxref 1660 %%EOF"
    ].join("\n");
    fs.writeFileSync(filePath, content);
  }
  return "/uploads/admit_cards/" + fileName;
};

const sendAdmitEmail = async (student, admitUrl) => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  const filePath = path.join(ADMIT_DIR, path.basename(admitUrl));
  const html = [
    `Dear ${student.name},`,
    "",
    "Your registration at Learning Point Computer Institute has been completed successfully.",
    "Your Admit Card is attached with this email.",
    "You can also download it anytime from your student dashboard.",
    "",
    "Best wishes,",
    "Learning Point Computer Institute",
  ].join("<br>");
  await transporter.sendMail({
    from: `"Learning Point" <${user}>`,
    to: student.email,
    subject: "Registration Successful – Admit Card Attached",
    html,
    attachments: [{ filename: path.basename(filePath), path: filePath, contentType: "application/pdf" }],
  });
};

/* ================= AUTH MIDDLEWARE ================= */
const requireAdmin = (req, res, next) => {
  if (req.session.adminUser) {
    req.session.isAdmin = true; // Set isAdmin for backward compatibility
    return next();
  }
  res.redirect("/admin/login");
};

/* ================= RAZORPAY ================= */
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
  console.warn("[WARN] Razorpay disabled (keys missing)");
}

const REG_FEE_PAISE = 20000; // ₹200
const razorpay = (Razorpay && RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET)
  ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
  : null;

/* ================= MULTER ================= */
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOADS_DIR),
  filename: (_, file, cb) =>
    cb(null, Date.now() + "-" + file.originalname.replace(/\s+/g, "_")),
});
const upload = multer({ storage });

/* ================= ROOT ================= */
app.get("/", (_, res) => res.redirect("/home"));

/* ================= PUBLIC PAGES ================= */
app.get("/home", (_, res) => {
  const offers = loadOffers();
  res.render("home", { offers });
});
app.get("/about", (_, res) => res.render("about"));

// ================= COURSES PAGE DATA (for reusable cards) =================
const COURSES_PAGE = [
  { slug: "ms-excel", name: "MS Excel", category: "Fundamentals", duration: "4 months", level: "Intermediate", description: "Advanced formulas, pivot tables, dashboards & data analysis", tags: ["Excel", "Data", "Analytics"], image: "/assets/excel.jpg" },
  { slug: "ms-word", name: "MS Word", category: "Fundamentals", duration: "2 months", level: "Beginner", description: "Professional documents, formatting, mail merge & reports", tags: ["Word", "Documentation", "Office"], image: "/assets/img2.jpg" },
  { slug: "ms-powerpoint", name: "MS PowerPoint", category: "Fundamentals", duration: "2 months", level: "Beginner", description: "Presentations, animations, slide design & storytelling", tags: ["PPT", "Design", "Presentation"], image: "/assets/img3.jpg" },
  { slug: "ms-outlook", name: "MS Outlook", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Email management, calendars, meetings & productivity tools", tags: ["Email", "Productivity", "Office"], image: "/assets/img1.jpg" },
  { slug: "ms-onenote", name: "MS OneNote", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Digital note-taking, organization & collaboration", tags: ["Notes", "Productivity"], image: "/assets/e.jpg" },
  { slug: "ms-access", name: "MS Access", category: "Fundamentals", duration: "3 months", level: "Intermediate", description: "Database creation, queries, forms & reports", tags: ["Database", "Access"], image: "/assets/fundamental.jpg" },

  { slug: "tally-prime-7", name: "Tally Prime 7.0", category: "Accounting", duration: "3 months", level: "Intermediate", description: "Accounting, GST, vouchers, ledgers & taxation", tags: ["Accounting", "GST", "Tally"], image: "/assets/accounting.jpg" },
  { slug: "marg", name: "MARG Accounting", category: "Accounting", duration: "2 months", level: "Beginner", description: "Billing, inventory & accounting software training", tags: ["Accounting", "Billing"], image: "/assets/accounting.jpg" },
  { slug: "busy", name: "BUSY Accounting", category: "Accounting", duration: "2 months", level: "Beginner", description: "Financial accounting, GST compliance & reports", tags: ["Accounting", "GST"], image: "/assets/accounting.jpg" },
  { slug: "sap", name: "SAP", category: "Accounting", duration: "4 months", level: "Advanced", description: "Enterprise resource planning & business processes", tags: ["SAP", "ERP", "Business"], image: "/assets/img2.jpg" },

  { slug: "autocad-2d-3d", name: "AutoCAD 2D & 3D", category: "Design", duration: "4 months", level: "Intermediate", description: "Technical drawings, layouts & 3D modeling", tags: ["AutoCAD", "Design", "Drafting"], image: "/assets/img1.jpg" },
  { slug: "photoshop", name: "Photoshop", category: "Design", duration: "2 months", level: "Beginner", description: "Image editing, posters & creative design", tags: ["Photoshop", "Design"], image: "/assets/adobe.jpg" },
  { slug: "corel-draw", name: "CorelDRAW", category: "Design", duration: "2 months", level: "Beginner", description: "Vector graphics, banners & branding design", tags: ["CorelDraw", "Graphics"], image: "/assets/graphic.jpg" },
  { slug: "video-editing", name: "Video Editing", category: "Design", duration: "3 months", level: "Beginner–Intermediate", description: "Professional video editing & effects", tags: ["Video", "Editing"], image: "/assets/img3.jpg" },

  { slug: "csc", name: "CSC (Common Service Center)", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Government services, online applications & digital services", tags: ["CSC", "Government"], image: "/assets/img2.jpg" },
  { slug: "adca", name: "ADCA", category: "Fundamentals", duration: "6 months", level: "Intermediate", description: "Advanced diploma in computer applications", tags: ["Computer", "Diploma"], image: "/assets/fundamental.jpg" },
  { slug: "dca", name: "DCA", category: "Fundamentals", duration: "6 months", level: "Beginner", description: "Diploma in computer applications & fundamentals", tags: ["Computer", "Basics"], image: "/assets/fundamental.jpg" },

  { slug: "python", name: "Python Programming", category: "Programming", duration: "4 months", level: "Beginner–Intermediate", description: "Python basics, logic building & real-world programs", tags: ["Python", "Programming"], image: "/assets/programming.jpg" },
  { slug: "html", name: "HTML", category: "Programming", duration: "1 month", level: "Beginner", description: "Website structure, semantic markup & layouts", tags: ["HTML", "Web"], image: "/assets/img1.jpg" },
  { slug: "css", name: "CSS", category: "Programming", duration: "1 month", level: "Beginner", description: "Styling, responsiveness & modern UI design", tags: ["CSS", "Design"], image: "/assets/img2.jpg" },
  { slug: "javascript", name: "JavaScript", category: "Programming", duration: "3 months", level: "Intermediate", description: "Dynamic websites, logic & DOM manipulation", tags: ["JavaScript", "Web"], image: "/assets/img3.jpg" },
  { slug: "ms-sql", name: "MS SQL", category: "Programming", duration: "2 months", level: "Intermediate", description: "Database queries, joins, procedures & optimization", tags: ["SQL", "Database"], image: "/assets/img2.jpg" },
  { slug: "c", name: "C Programming", category: "Programming", duration: "2 months", level: "Beginner", description: "Programming fundamentals & logic development", tags: ["C", "Programming"], image: "/assets/img1.jpg" },
  { slug: "cpp", name: "C++ Programming", category: "Programming", duration: "3 months", level: "Intermediate", description: "OOP concepts & application development", tags: ["C++", "Programming"], image: "/assets/img3.jpg" },

  { slug: "internet", name: "Internet Basics", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Internet usage, email, safety & online tools", tags: ["Internet", "Basics"], image: "/assets/img3.jpg" },
  { slug: "typing-hindi-english", name: "Hindi & English Typing", category: "Fundamentals", duration: "2 months", level: "Beginner", description: "Speed typing with accuracy & exam practice", tags: ["Typing", "Skill"], image: "/assets/img1.jpg" },
  { slug: "basic-computer", name: "Computer Basics", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Computer fundamentals, OS & daily usage", tags: ["Basics", "Computer"], image: "/assets/fundamental.jpg" },
  { slug: "linux", name: "Linux", category: "Fundamentals", duration: "2 months", level: "Beginner", description: "Linux OS, commands & system basics", tags: ["Linux", "OS"], image: "/assets/img2.jpg" },
  { slug: "windows", name: "Windows OS", category: "Fundamentals", duration: "1 month", level: "Beginner", description: "Windows installation, settings & troubleshooting", tags: ["Windows", "OS"], image: "/assets/img3.jpg" },
  { slug: "hardware", name: "Computer Hardware", category: "Fundamentals", duration: "3 months", level: "Intermediate", description: "Hardware components, assembling & troubleshooting", tags: ["Hardware", "Repair"], image: "/assets/graphic.jpg" },
  { slug: "ccc", name: "CCC Course", category: "Fundamentals", duration: "3 months", level: "Beginner", description: "Government-approved computer literacy program", tags: ["CCC", "Govt"], image: "/assets/img1.jpg" }
];

app.get("/course", (_, res) => res.render("course", { courses: COURSES_PAGE }));
app.get("/contact", (_, res) => res.render("contact"));

/* ================= LEARNING POINT (Animated Site) ================= */
const LP_COURSE_MAP = {
  "computer-office": { name: "Computer & Office", category: "Fundamentals", icons: ["💻", "🖱️", "⌨️"], points: ["Hardware & software basics", "Operating systems overview", "Office workflow essentials"] },
  "ms-office-essentials": { name: "MS Office Essentials", category: "Fundamentals", icons: ["📄", "📊", "📽️"], points: ["Word formatting", "Excel formulas", "PowerPoint design"], image: "/assets/e.jpg" },
  "ms-excel": { name: "MS Excel", category: "Fundamentals", icons: ["📊", "📈", "🔢"], points: ["Formulas & functions", "Pivot tables", "Dashboards"] },
  "ms-word": { name: "MS Word", category: "Fundamentals", icons: ["📝", "📄", "🔤"], points: ["Styles & formatting", "Tables & layouts", "Templates"] },
  "ms-powerpoint": { name: "MS PowerPoint", category: "Fundamentals", icons: ["📽️", "🎞️", "🎤"], points: ["Design principles", "Animations", "Presentations"] },
  "ms-outlook": { name: "MS Outlook", category: "Fundamentals", icons: ["📧", "📆", "🔔"], points: ["Mail rules", "Calendars", "Productivity"] },
  "ms-onenote": { name: "MS OneNote", category: "Fundamentals", icons: ["📒", "🖊️", "📌"], points: ["Notebooks", "Tags", "Sync"] },
  "ms-access": { name: "MS Access", category: "Fundamentals", icons: ["🗄️", "🔗", "📇"], points: ["Tables & queries", "Forms", "Reports"] },
  "accounting": { name: "Accounting", category: "Accounting", icons: ["📚", "🧮", "💰"], points: ["Principles", "Ledgers", "Statements"] },
  "tally-prime-7": { name: "Tally Prime 7.0", category: "Accounting", icons: ["🧾", "📑", "💼"], points: ["Company setup", "Voucher entries", "GST"] },
  "marg": { name: "Marg", category: "Accounting", icons: ["📦", "🧮", "📈"], points: ["Inventory", "Billing", "Reporting"] },
  "busy": { name: "Busy", category: "Accounting", icons: ["🧮", "📦", "📊"], points: ["Masters", "Transactions", "GST"] },
  "sap": { name: "SAP", category: "Accounting", icons: ["🏢", "🔗", "📊"], points: ["Modules overview", "Business processes", "Reporting"] },
  "autocad-2d-3d": { name: "AutoCAD 2D & 3D", category: "Design & Technical", icons: ["📐", "📏", "🧱"], points: ["Drafting", "Modeling", "Layouts"] },
  "photoshop": { name: "Photoshop", category: "Design & Technical", icons: ["🖼️", "✨", "🎨"], points: ["Retouching", "Compositing", "Color"], image: "/assets/adobe.jpg" },
  "corel-draw": { name: "Corel Draw", category: "Design & Technical", icons: ["🎨", "✒️", "🧩"], points: ["Vectors", "Typography", "Layout"] },
  "video-editing": { name: "Video Editing", category: "Design & Technical", icons: ["🎬", "🎞️", "🎧"], points: ["Cuts & transitions", "Color grading", "Audio"] },
  "python": { name: "Python", category: "Programming", icons: ["🐍", "📦", "📊"], points: ["Syntax & flow", "Packages", "Data analysis (NumPy, Pandas)", "Visualization (Matplotlib, Seaborn)", "Intro to ML"], image: "/assets/programming.jpg", videoId: "_uQrJ0TkZlc" },
  "html": { name: "HTML", category: "Programming", icons: ["🔤", "📄", "🧱"], points: ["Semantic tags", "Forms", "Accessibility"] },
  "css": { name: "CSS", category: "Programming", icons: ["🎛️", "🎨", "🧩"], points: ["Layout", "Animations", "Responsive"] },
  "javascript": { name: "JavaScript", category: "Programming", icons: ["⚡", "🧠", "🔁"], points: ["DOM", "Events", "Async"] },
  "ms-sql": { name: "MS SQL", category: "Programming", icons: ["🗃️", "🧮", "🔎"], points: ["Queries", "Joins", "Indexing"] },
  "c": { name: "C", category: "Programming", icons: ["🧩", "📦", "🧮"], points: ["Pointers", "Memory", "Standard library"] },
  "cpp": { name: "C++", category: "Programming", icons: ["🧠", "📦", "🏗️"], points: ["OOP", "STL", "Patterns"] },
  "full-stack-web": { name: "Full Stack Web Development", category: "Programming", icons: ["⚡", "🧠", "🗂️"], points: ["HTML/CSS/JS", "React + Node.js", "Databases & Deployment"], image: "/assets/web developemt.jpg" },
  "data-structures-algorithms": {
    name: "Data Structures & Algorithms",
    category: "Programming",
    icons: ["🧠", "📐", "🔢"],
    points: [
      "Complexity & Big‑O",
      "Arrays & Linked Lists",
      "Stacks & Queues",
      "Trees & Graphs",
      "Sorting & Searching",
      "Greedy & Dynamic Programming",
      "Interview practice"
    ],
    image: "/assets/programming.jpg"
  },
  "illustrator-mastery": { name: "Illustrator Design Mastery", category: "Design & Technical", icons: ["🎨", "✒️", "🖌️"], points: ["Vectors", "Branding", "Advanced techniques"], image: "/assets/adobe.jpg" },
  "ui-ux-prototyping": { name: "UI/UX Prototyping", category: "Design & Technical", icons: ["🧭", "🎛️", "📱"], points: ["Wireframes", "Prototypes", "Usability"], image: "/assets/fundamental.jpg" },
  "networking-foundations": { name: "Computer Networking Foundations", category: "Fundamentals", icons: ["🌐", "🔌", "📡"], points: ["IP addressing", "Routing", "Protocols"], image: "/assets/img2.jpg" },
  "advanced-excel-power-bi": { name: "Advanced Excel & Power BI", category: "Fundamentals", icons: ["📊", "📈", "🧮"], points: ["Data cleaning", "Pivot tables", "Dashboards & BI"], image: "/assets/e.jpg" },
  "adobe-suite": { name: "Adobe Creative Suite Mastery", category: "Design & Technical", icons: ["🖼️", "✒️", "📐"], points: ["Photoshop retouching", "Illustrator vectors", "InDesign layouts"], image: "/assets/adobe.jpg", videoId: "a7rJ8Gk3tKE" },
  "internet": { name: "Internet", category: "Others", icons: ["🌐", "🔐", "🚀"], points: ["Web basics", "Safety", "Productivity"] },
  "typing-hindi-english": { name: "Hindi & English Typing", category: "Others", icons: ["⌨️", "📝", "⏱️"], points: ["Touch typing", "Layouts", "Speed"] },
  "basic-computer": { name: "Basic Computer", category: "Others", icons: ["🖥️", "🧰", "🔌"], points: ["Setup", "Basics", "Care"] },
  "linux": { name: "Linux", category: "Others", icons: ["🐧", "🧰", "⌨️"], points: ["Shell", "Files", "Permissions"] },
  "windows": { name: "Windows", category: "Others", icons: ["🪟", "🧰", "⚙️"], points: ["Settings", "Tools", "Security"] },
  "hardware": { name: "Hardware", category: "Others", icons: ["🔧", "🔋", "💡"], points: ["Components", "Assembly", "Troubleshoot"] },
  "ccc": { name: "CCC", category: "Others", icons: ["📘", "🧠", "✅"], points: ["Syllabus", "Practice", "Exam"] },
  "csc": { name: "CSC", category: "Others", icons: ["🏛️", "🧾", "📌"], points: ["Services", "Processes", "Compliance"] },
  "adca": { name: "ADCA", category: "Others", icons: ["📗", "💼", "🧭"], points: ["Office", "Design", "Programming"] },
  "dca": { name: "DCA", category: "Others", icons: ["📙", "🧰", "📈"], points: ["Basics", "Office", "Internet"] },
};

app.get("/learning-point", (_, res) => res.render("learning_point_home"));
app.get("/learning-point/course/:slug", (req, res) => {
  const ALIASES = {
    "dsa": "data-structures-algorithms",
    "data-structures-and-algorithms": "data-structures-algorithms",
    "data-structure-and-algorithm": "data-structures-algorithms",
    "full-stack-web-development": "full-stack-web",
    "adobe-creative-suite-mastery": "adobe-suite",
    "computer-networking-foundations": "networking-foundations",
    "tally-prime-gst": "tally-prime-7",
  };
  const raw = decodeURIComponent(req.params.slug || "");
  const normalized = raw
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/_+/g, "-")
    .replace(/[^a-z0-9\-]/g, "");
  const slug = ALIASES[normalized] || normalized;
  const course = LP_COURSE_MAP[slug];
  if (!course) return res.status(404).render("not_found");
  res.render("lp_course", { course });
});

/* ================= STUDENT LOGIN ================= */
// Student registration page
app.get("/register", (_, res) => {
  const students = loadStudents();
  const nextReg = nextRegNumber(students, "LPCI");
  const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
  res.render("register", { nextReg, courseNames, error: null });
});

// Student login page
app.get("/login", (_, res) => {
  const students = loadStudents();
  const nextReg = nextRegNumber(students, "LPCI");
  const courseNames = Array.from(
    new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean))
  );
  res.render("login", {
    error: null,
    regError: null,
    regSuccess: null,
    nextReg,
    courseNames,
  });
});

app.post("/student/check", (req, res) => {
  const { regNumber, dob } = req.body;
  const students = loadStudents();

  const student = students.find(
    s => s.regNumber === regNumber && s.dob === dob
  );

  if (!student) {
    const nextReg = nextRegNumber(students, "LPCI");
    const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
    return res.render("login", {
      error: "Record not found",
      regError: null,
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }

  // Set Session
  req.session.studentUser = student;
  res.redirect("/student/dashboard");
});

const requireStudent = (req, res, next) => {
  if (req.session.studentUser) return next();
  res.redirect("/login");
};

app.get("/student/dashboard", requireStudent, (req, res) => {
  const student = req.session.studentUser;
  const ext = student.certificatePath
    ? path.extname(student.certificatePath).toLowerCase()
    : "";

  const allTests = loadMockTests();
  const mockTests = allTests.filter(t => {
    if (!t.assignedTo || t.assignedTo === 'all') return true;
    if (t.assignedTo === 'course' && t.assignedValue === student.courseName) return true;
    if (t.assignedTo === 'student' && t.assignedValue === student.regNumber) return true;
    return false;
  });

  const marksheets = loadMarksheets().filter(m => m.studentReg === student.regNumber);
  const results = loadResults().filter(r => r.studentReg === student.regNumber);
  const generalMaterials = loadStudyMaterials();

  const courseDetails = (COURSES_PAGE || []).find(c => c.name === student.courseName) || {
    name: student.courseName,
    duration: student.courseDuration || "N/A",
    description: "Enrolled Course",
    image: "/assets/img1.jpg"
  };

  let attendanceLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let attendanceHours = [4, 5, 3, 6, 5, 4];
  let attendancePresence = [1, 1, 1, 1, 1, 1];
  let attendancePercent = 0;
  if (Array.isArray(student.attendance) && student.attendance.length > 0) {
    const lastSix = student.attendance.slice(-6);
    attendanceLabels = lastSix.map(a => {
      try { const d = new Date(a.date); return d.toLocaleDateString(undefined, { weekday: 'short' }); } catch { return 'Day'; }
    });
    attendanceHours = lastSix.map(a => Number(a.hours || 0));
    attendancePresence = lastSix.map(a => (a.present ? 1 : 0));
    const presentDays = student.attendance.reduce((sum, a) => sum + (a.present ? 1 : 0), 0);
    attendancePercent = Math.round((presentDays / student.attendance.length) * 100);
  } else {
    attendancePercent = 92;
  }

  const feesHistory = Array.isArray(student.feesHistory) ? student.feesHistory : [];
  const paidAmount = feesHistory.reduce((sum, f) => sum + Number(f.amount || 0), Number(student.paidAmount || 0));
  const totalFees = Number(student.totalFees || 0);
  const pendingAmount = Math.max(totalFees - paidAmount, 0);
  const transactions = feesHistory;
  const progressPercent = Number(student.courseProgress || student.progressPercent || 50);

  res.render("student_view", { 
    student, 
    ext, 
    mockTests, 
    marksheets, 
    results, 
    generalMaterials, 
    courseDetails, 
    attendanceLabels, 
    attendanceHours, 
    attendancePresence, 
    attendancePercent,
    paidAmount,
    totalFees,
    pendingAmount,
    transactions,
    progressPercent
  });
});

app.get("/student/take-test/:id", requireStudent, (req, res) => {
  const testId = req.params.id;
  const test = loadMockTests().find(t => t.id === testId);
  if (!test) return res.send("Test not found");

  // Check if already taken
  const results = loadResults().filter(r => r.studentReg === req.session.studentUser.regNumber && r.testId === testId);
  if (results.length > 0) return res.send("<script>alert('You have already attempted this test.'); window.location.href='/student/dashboard';</script>");

  res.render("take_test", { 
    test, 
    student: req.session.studentUser,
    submitUrl: "/student/submit-test"
  });
});



/* ================= STUDENT REGISTRATION ================= */
// Direct registration is blocked when Razorpay is configured
app.post("/student/register", upload.single("photo"), (req, res) => {
  if (razorpay) {
    const nextReg = nextRegNumber(loadStudents(), "LPCI");
    const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
    return res.render("login", {
      error: null,
      regError: "Payment verification required to complete registration",
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }
  const {
    name,
    regNumber,
    dob,
    email,
    fatherName,
    mobile,
    aadhar,
    address,
    courseName,
  } = req.body;

  if (!name || !dob || !email || !req.file) {
    const nextReg = nextRegNumber(loadStudents(), "LPCI");
    const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
    return res.render("login", {
      error: null,
      regError: "All fields required",
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }

  const students = loadStudents();
  const autoReg = nextRegNumber(students, "LPCI");
  const finalReg = regNumber && String(regNumber).trim() ? regNumber.trim() : autoReg;
  if (students.find(s => String(s.regNumber) === finalReg)) {
    const nextRegDupe = nextRegNumber(students, "LPCI");
    const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
    return res.render("login", {
      error: null,
      regError: "Registration number already exists",
      regSuccess: null,
      nextReg: nextRegDupe,
      courseNames,
    });
  }

  students.push({
    name,
    regNumber: finalReg,
    dob,
    email,
    fatherName: fatherName || "",
    mobile: mobile || "",
    aadhar: aadhar || "",
    address: address || "",
    courseName: courseName || "",
    photoPath: "/uploads/" + req.file.filename,
    certificatePath: null,
    uploadedAt: null,
    admitCardPath: null,
    admitIssuedAt: null,
    registration_payment: razorpay ? "PAID" : "FREE",
  });

  writeJSON(STUDENTS_FILE, students);

  const registrations = loadRegistrations();
  registrations.push({
    name,
    regNumber: finalReg,
    dob,
    email,
    fatherName: fatherName || "",
    mobile: mobile || "",
    aadhar: aadhar || "",
    address: address || "",
    courseName: courseName || "",
    photoPath: "/uploads/" + req.file.filename,
    registeredAt: new Date().toISOString(),
    registration_payment: razorpay ? "PAID" : "FREE",
  });

  writeJSON(REGISTRATIONS_FILE, registrations);

  (async () => {
    const student = students.find(s => s.regNumber === finalReg);
    const admitUrl = await generateAdmitCard(student);
    student.admitCardPath = admitUrl;
    student.admitIssuedAt = new Date().toISOString();
    writeJSON(STUDENTS_FILE, students);
    try { await sendAdmitEmail(student, admitUrl); } catch { }
    res.render("login", {
      error: null,
      regError: null,
      regSuccess: `Registration successful! Your Registration No is ${finalReg}`,
      regAdmitUrl: admitUrl,
      nextReg: nextRegNumber(loadStudents(), "LPCI"),
      courseNames: Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean))),
    });
  })();
});

/* ================= RAZORPAY: CREATE ORDER ================= */
app.post("/payment/create-order", async (req, res) => {
  try {
    if (!razorpay || !RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ success: false, error: "Payment system not configured" });
    }
    const receipt = "REG-" + Date.now();
    const order = await razorpay.orders.create({ amount: REG_FEE_PAISE, currency: "INR", receipt });
    console.log("[PAYMENT] Order created:", order.id, order.amount, order.currency);
    return res.json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: RAZORPAY_KEY_ID
    });
  } catch (e) {
    console.error("[PAYMENT] Create order error:", e?.message || e);
    return res.status(500).json({ success: false, error: "Failed to create order" });
  }
});
// Backward-compatible alias
app.post("/student/register/order", (req, res) => req.app._router.handle({ ...req, url: "/payment/create-order", method: "POST" }, res, () => { }));

/* ================= RAZORPAY: VERIFY + COMPLETE REGISTRATION ================= */
app.post("/student/register/complete", upload.single("photo"), (req, res) => {
  if (!razorpay) {
    // Fallback to non-payment registration if not configured
    return app._router.handle({ ...req, url: "/student/register", method: "POST" }, res, () => { });
  }
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
  const nextReg = nextRegNumber(loadStudents(), "LPCI");
  const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
  if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
    return res.render("login", {
      error: null,
      regError: "Payment verification failed",
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }
  const expected = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(razorpay_order_id + "|" + razorpay_payment_id)
    .digest("hex");
  if (expected !== razorpay_signature) {
    return res.render("login", {
      error: null,
      regError: "Payment verification failed",
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }
  const {
    name,
    regNumber,
    dob,
    email,
    fatherName,
    mobile,
    aadhar,
    address,
    courseName,
  } = req.body;
  if (!name || !dob || !email || !req.file) {
    return res.render("login", {
      error: null,
      regError: "All fields required",
      regSuccess: null,
      nextReg,
      courseNames,
    });
  }
  const students = loadStudents();
  const autoReg = nextRegNumber(students, "LPCI");
  const finalReg = regNumber && String(regNumber).trim() ? regNumber.trim() : autoReg;
  if (students.find(s => String(s.regNumber) === finalReg)) {
    return res.render("login", {
      error: null,
      regError: "Registration number already exists",
      regSuccess: null,
      nextReg: nextRegNumber(students, "LPCI"),
      courseNames,
    });
  }
  students.push({
    name,
    regNumber: finalReg,
    dob,
    email,
    fatherName: fatherName || "",
    mobile: mobile || "",
    aadhar: aadhar || "",
    address: address || "",
    courseName: courseName || "",
    photoPath: "/uploads/" + req.file.filename,
    certificatePath: null,
    uploadedAt: null,
    admitCardPath: null,
    admitIssuedAt: null,
    registration_payment: "PAID",
    payment: { orderId: razorpay_order_id, paymentId: razorpay_payment_id },
  });
  writeJSON(STUDENTS_FILE, students);
  const registrations = loadRegistrations();
  registrations.push({
    name,
    regNumber: finalReg,
    dob,
    email,
    fatherName: fatherName || "",
    mobile: mobile || "",
    aadhar: aadhar || "",
    address: address || "",
    courseName: courseName || "",
    photoPath: "/uploads/" + req.file.filename,
    registeredAt: new Date().toISOString(),
    registration_payment: "PAID",
    payment: { orderId: razorpay_order_id, paymentId: razorpay_payment_id },
  });
  writeJSON(REGISTRATIONS_FILE, registrations);
  (async () => {
    const student = students.find(s => s.regNumber === finalReg);
    const admitUrl = await generateAdmitCard(student);
    student.admitCardPath = admitUrl;
    student.admitIssuedAt = new Date().toISOString();
    writeJSON(STUDENTS_FILE, students);
    try { await sendAdmitEmail(student, admitUrl); } catch { }
    res.render("login", {
      error: null,
      regError: null,
      regSuccess: `Registration successful! Your Registration No is ${finalReg}`,
      regAdmitUrl: admitUrl,
      nextReg: nextRegNumber(loadStudents(), "LPCI"),
      courseNames: Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean))),
    });
  })();
});

/* ================= ADMIN LOGIN ================= */
app.get("/admin/login", (_, res) =>
  res.render("admin_login", { error: null })
);

app.post("/admin/login", (req, res) => {
  const { username, password } = req.body;
  const admins = loadAdmins();
  const admin = admins.find(a => a.username === username);
  if (!admin) {
    return res.render("admin_login", { error: "Invalid username or password" });
  }
  let ok = false;
  if (admin.passwordSalt && admin.passwordHash) {
    ok = verifyPassword(password, admin.passwordSalt, admin.passwordHash);
  } else if (admin.password) {
    ok = String(admin.password) === String(password);
    if (ok) {
      const { salt, hash } = hashPassword(password);
      delete admin.password;
      admin.passwordSalt = salt;
      admin.passwordHash = hash;
      writeJSON(ADMINS_FILE, admins);
    }
  }
  if (!ok) {
    return res.render("admin_login", { error: "Invalid username or password" });
  }
  req.session.isAdmin = true;
  req.session.adminUser = admin.username;
  req.session.adminRole = admin.role || "admin";
  res.redirect("/admin/dashboard");
});

/* ================= ADMIN MANAGEMENT API (AJAX) ================= */
app.post("/admin/manage/api/add", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") {
    return res.status(403).json({ success: false, error: "Unauthorized" });
  }
  const { username, email, password, role } = req.body;
  const uname = String(username || "").trim();
  const pass = String(password || "");
  const r = String(role || "admin").toLowerCase() === "super_admin" ? "super_admin" : "admin";
  if (!uname || !pass) {
    return res.status(400).json({ success: false, error: "Username and password required" });
  }
  const admins = loadAdmins();
  if (admins.find(a => a.username === uname)) {
    return res.status(400).json({ success: false, error: "Username exists" });
  }
  const { salt, hash } = hashPassword(pass);
  admins.push({ username: uname, email: email || "", passwordSalt: salt, passwordHash: hash, role: r });
  writeJSON(ADMINS_FILE, admins);
  return res.json({ success: true, admin: { username: uname, email: email || "", role: r } });
});

app.post("/admin/manage/api/delete", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") {
    return res.status(403).json({ success: false, error: "Unauthorized" });
  }
  const { username } = req.body;
  const uname = String(username || "").trim();
  if (!uname) return res.status(400).json({ success: false, error: "Username required" });
  if (uname === (req.session.adminUser || "")) {
    return res.status(400).json({ success: false, error: "Cannot delete yourself" });
  }
  const admins = loadAdmins();
  const countBefore = admins.length;
  const filtered = admins.filter(a => a.username !== uname);
  writeJSON(ADMINS_FILE, filtered);
  const removed = filtered.length < countBefore;
  return res.json({ success: removed, removed });
});

app.post("/admin/manage/api/approve", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") {
    return res.status(403).json({ success: false, error: "Unauthorized" });
  }
  const { username } = req.body;
  const admins = loadAdmins();
  const a = admins.find(x => x.username === String(username || "").trim());
  if (!a) return res.status(404).json({ success: false, error: "Admin not found" });
  a.role = "admin";
  writeJSON(ADMINS_FILE, admins);
  return res.json({ success: true, admin: { username: a.username, role: a.role } });
});

app.post("/admin/manage/api/reject", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") {
    return res.status(403).json({ success: false, error: "Unauthorized" });
  }
  const { username } = req.body;
  const uname = String(username || "").trim();
  const admins = loadAdmins().filter(a => a.username !== uname);
  writeJSON(ADMINS_FILE, admins);
  return res.json({ success: true, removed: true });
});

/* ================= ADMIN DASHBOARD ================= */
app.get("/admin/dashboard", requireAdmin, (req, res) => {
  const students = loadStudents();
  const mockTests = loadMockTests();
  const marksheets = loadMarksheets();
  const admins = loadAdmins();
  const registrations = loadRegistrations();
  const offers = loadOffers();
  const courseNames = Array.from(new Set((COURSES_PAGE || []).map(c => c.name).filter(Boolean)));
  const feesCollected = students.reduce((sum, s) => sum + Number(s.paidAmount || 0), 0);
  const totalFeesSum = students.reduce((sum, s) => sum + Number(s.totalFees || 0), 0);
  const feesPending = students.reduce((sum, s) => {
    const t = Number(s.totalFees || 0); const p = Number(s.paidAmount || 0); return sum + Math.max(t - p, 0);
  }, 0);
  const mockTestCount = mockTests.length;
  const published = (req.query.published || "") === "1";
  const openMockTests = (req.query.open || "") === "mocktests";
  const openOffers = (req.query.open || "") === "offers";
  const growthMonths = [];
  const growthCounts = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const label = d.toLocaleString(undefined, { month: "short" });
    const count = (registrations || []).filter(r => {
      try {
        const rd = new Date(r.registeredAt);
        return rd.getMonth() === d.getMonth() && rd.getFullYear() === d.getFullYear();
      } catch { return false; }
    }).length;
    growthMonths.push(label);
    growthCounts.push(count);
  }
  const growthSum = growthCounts.reduce((a,b)=>a+b,0);
  if (growthSum === 0) {
    const base = Math.max(1, Math.round((students.length || 6) / 12));
    for (let i = 0; i < growthCounts.length; i++) growthCounts[i] = base + i;
  }
  const revLabels = [];
  const revValues = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const label = d.toLocaleString(undefined, { month: "short" });
    let sum = 0;
    students.forEach(s => {
      const hist = Array.isArray(s.feesHistory) ? s.feesHistory : [];
      hist.forEach(f => {
        try {
          const fd = new Date(f.date || "");
          if (fd.getMonth() === d.getMonth() && fd.getFullYear() === d.getFullYear()) {
            sum += Number(f.amount || 0);
          }
        } catch {}
      });
    });
    revLabels.push(label);
    revValues.push(sum);
  }
  const revSum = revValues.reduce((a,b)=>a+b,0);
  if (revSum === 0) {
    const step = Math.max(1000, Math.round((feesCollected || 0) / 6));
    for (let i = 0; i < revValues.length; i++) revValues[i] = step * (i + 1);
  }
  
  res.render("admin_dashboard", {
    students,
    mockTests,
    marksheets,
    admins,
    offers,
    registrations,
    totalStudents: students.length,
    adminUser: req.session.adminUser,
    adminRole: req.session.adminRole || "admin",
    adminsCount: admins.length,
    totalFeesSum: totalFeesSum,
    courseNames,
    feesCollected,
    feesPending,
    mockTestCount,
    published,
    openMockTests,
    openOffers,
    growthLabels: growthMonths,
    growthValues: growthCounts,
    revenueLabels: revLabels,
    revenueValues: revValues
  });
});

/* ================= ADMIN: MOCK TEST ROUTES ================= */
app.post("/admin/mock-test/create", requireAdmin, (req, res) => {
    let { testName, duration, totalMarks, questions, assignedTo, courseName, studentReg } = req.body;
    console.log("[MockTest][POST] body:", {
      testName, duration, totalMarks, assignedTo, courseName, studentReg,
      questionsType: typeof questions, questionsPreview: typeof questions === 'string' ? (questions.substring(0, 200) + (questions.length > 200 ? '…' : '')) : questions
    });
    const tests = loadMockTests();

  let parsedQuestions = [];
  if (typeof questions === 'string') {
    try {
      parsedQuestions = JSON.parse(questions || "[]");
    } catch (e) {
      console.error("Failed to parse questions JSON:", e);
      parsedQuestions = [];
    }
  } else if (Array.isArray(questions)) {
    parsedQuestions = questions;
  } else if (typeof questions === 'object') {
    parsedQuestions = Object.values(questions);
  }

  const newTest = {
    id: "TEST-" + Date.now(),
    name: testName,
    duration: Number(duration),
    totalMarks: Number(totalMarks),
    questions: parsedQuestions,
    assignedTo: assignedTo || 'all', // all, course, student
    assignedValue: assignedTo === 'course' ? courseName : (assignedTo === 'student' ? studentReg : null),
    createdAt: new Date().toISOString()
  };
    tests.push(newTest);
    writeJSON(MOCK_TESTS_FILE, tests);
    console.log("[MockTest] saved:", newTest.id, "totalTests:", tests.length);
    res.redirect("/admin/dashboard?published=1");
});

app.get("/admin/mock-test/create", requireAdmin, (req, res) => {
    res.redirect("/admin/dashboard?open=mocktests");
});

/* ================= STUDENT: SUBMIT TEST ================= */
app.post("/student/submit-test", requireStudent, (req, res) => {
  const { testId, answers } = req.body;
  const studentReg = req.session.studentUser.regNumber;

  const tests = loadMockTests();
  const test = tests.find(t => t.id === testId);

  if (!test) return res.send("Test not found");

  // Double check if already taken
  const existingResults = loadResults().filter(r => r.studentReg === studentReg && r.testId === testId);
  if (existingResults.length > 0) {
    return res.send(`
            <script>
                alert("You have already attempted this test.");
                window.location.href = "/student/dashboard";
            </script>
        `);
  }

  let score = 0;
  let maxScore = 0;

  const resultDetails = (test.questions || []).map(q => {
    const studentAns = answers ? answers[q.id] : null;
    let isCorrect = false;
    if (q.type === 'text') {
      isCorrect = (studentAns || "").trim().toLowerCase() === (q.correctAnswer || "").trim().toLowerCase();
    } else {
      const a = (studentAns || "").trim();
      const b = (q.correctAnswer || "").trim();
      isCorrect = a === b;
    }

    if (isCorrect) score += Number(q.marks || 1);
    maxScore += Number(q.marks || 1);

    return {
      questionId: q.id,
      studentAnswer: studentAns,
      correctAnswer: q.correctAnswer,
      isCorrect
    };
  });

  const percentage = maxScore > 0 ? ((score / maxScore) * 100).toFixed(2) : 0;
  const status = percentage >= 33 ? "Pass" : "Fail"; // Simple logic

  // Save Result
  const results = loadResults();
  const resultId = "RES-" + Date.now();

  results.push({
    id: resultId,
    testId,
    testName: test.name,
    studentReg,
    score,
    maxScore,
    percentage,
    status,
    details: resultDetails,
    submittedAt: new Date().toISOString()
  });

  writeJSON(RESULTS_FILE, results);
  res.redirect("/student/dashboard");
});


/* ============================================================
   NEW MOCK TEST SYSTEM (Requested Flow)
   ============================================================ */

// 1. List of Available Tests
app.get("/mock-test", (req, res) => {
  const tests = loadMockTests();
  // Filter only valid tests if needed
  res.render("mock_test_list", { tests });
});

// 2. Mandatory Login Form for a Test
app.get("/mock-test/:id/login", (req, res) => {
  const tests = loadMockTests();
  const test = tests.find(t => t.id === req.params.id);
  if (!test) return res.status(404).send("Test not found");
  res.render("mock_test_login", { test });
});

// 3. Start Test (Validate & Create Session)
app.post("/mock-test/:id/start", (req, res) => {
  const { name, regNumber } = req.body;
  const testId = req.params.id;
  
  if (!name || !regNumber) {
    return res.send("<script>alert('All fields are required'); window.history.back();</script>");
  }

  const tests = loadMockTests();
  const test = tests.find(t => t.id === testId);
  if (!test) return res.send("Test not found");

  // Check if already attempted
  const results = loadResults();
  const alreadyTaken = results.some(r => r.testId === testId && r.studentReg === regNumber);
  
  if (alreadyTaken) {
     return res.send("<script>alert('You have already attempted this test.'); window.location.href='/mock-test/dashboard?regNumber=" + regNumber + "';</script>");
  }

  // Create Mock Session
  req.session.mockUser = {
    name,
    regNumber,
    testId,
    startTime: Date.now()
  };

  res.redirect(`/mock-test/${testId}/attempt`);
});

// 4. Attempt Page
app.get("/mock-test/:id/attempt", (req, res) => {
  const testId = req.params.id;
  const user = req.session.mockUser;

  if (!user || user.testId !== testId) {
    return res.redirect(`/mock-test/${testId}/login`);
  }

  const tests = loadMockTests();
  const test = tests.find(t => t.id === testId);
  if (!test) return res.redirect("/mock-test");

  res.render("take_test", { 
    test, 
    student: user,
    submitUrl: `/mock-test/${testId}/submit`
  });
});

// 5. Submit Test
app.post("/mock-test/:id/submit", (req, res) => {
  const testId = req.params.id;
  const user = req.session.mockUser;
  const { answers } = req.body; // Expecting answers object { qId: option }

  if (!user || user.testId !== testId) {
    return res.status(403).send("Session expired or invalid");
  }

  const tests = loadMockTests();
  const test = tests.find(t => t.id === testId);
  if (!test) return res.send("Test not found");

  let score = 0;
  let correctCount = 0;
  let wrongCount = 0;
  const totalQuestions = test.questions.length;

  const details = test.questions.map(q => {
    const studentAns = answers && answers[q.id] ? answers[q.id] : null;
    const isCorrect = studentAns === q.correctAnswer;
    if (isCorrect) {
      score += Number(q.marks || 1);
      correctCount++;
    } else {
      wrongCount++;
    }
    return {
      questionId: q.id,
      questionText: q.text,
      studentAnswer: studentAns,
      correctAnswer: q.correctAnswer,
      isCorrect
    };
  });

  const timeTaken = Math.round((Date.now() - user.startTime) / 1000); // seconds

  const result = {
    id: "RES-" + Date.now(),
    testId,
    testName: test.name,
    studentName: user.name,
    studentReg: user.regNumber,
    score,
    totalMarks: test.totalMarks,
    correctCount,
    wrongCount,
    totalQuestions,
    timeTaken,
    submittedAt: new Date().toISOString(),
    details
  };

  const results = loadResults();
  results.push(result);
  writeJSON(RESULTS_FILE, results);

  // Clear specific test session but keep user info for dashboard if needed
  // actually, let's redirect to dashboard with query param or session
  req.session.lastResult = result.id;
  
  res.redirect("/mock-test/dashboard");
});

// 6. Student Dashboard (Rank Chart)
app.get("/mock-test/dashboard", (req, res) => {
  const user = req.session.mockUser;
  const regNumber = req.query.regNumber || (user ? user.regNumber : null);
  
  if (!regNumber) {
    return res.redirect("/mock-test");
  }

  const results = loadResults();
  // Find all results for this student
  const studentResults = results.filter(r => r.studentReg === regNumber);
  
  if (studentResults.length === 0) {
      return res.send("No results found for this Registration Number.");
  }

  // Calculate Ranks for each test this student took
  const dashboardData = studentResults.map(myRes => {
    const testResults = results.filter(r => r.testId === myRes.testId);
    // Sort by score desc
    testResults.sort((a, b) => b.score - a.score);
    const rank = testResults.findIndex(r => r.id === myRes.id) + 1;
    const totalStudents = testResults.length;
    
    // Prepare data for Chart (Top 5 + Me)
    const chartData = testResults.slice(0, 5).map(r => ({
      name: r.studentName,
      score: r.score,
      isMe: r.studentReg === regNumber
    }));
    
    // If me not in top 5, add me
    if (!chartData.find(c => c.isMe)) {
      chartData.push({ name: myRes.studentName, score: myRes.score, isMe: true });
    }

    return {
      result: myRes,
      rank,
      totalStudents,
      chartData
    };
  });

  res.render("student_dashboard_mock", { 
    studentName: studentResults[0].studentName,
    regNumber,
    dashboardData 
  });
});

// 7. Admin Analytics
app.get("/admin/analytics", requireAdmin, (req, res) => {
  const results = loadResults();
  const tests = loadMockTests();

  // Aggregate Data
  const analytics = tests.map(t => {
    const tResults = results.filter(r => r.testId === t.id);
    const totalAttempts = tResults.length;
    const avgScore = totalAttempts ? (tResults.reduce((a, b) => a + b.score, 0) / totalAttempts).toFixed(2) : 0;
    const highestScore = totalAttempts ? Math.max(...tResults.map(r => r.score)) : 0;
    
    // Rank List
    const rankList = tResults
      .sort((a, b) => b.score - a.score)
      .map((r, i) => ({
        rank: i + 1,
        name: r.studentName,
        regNumber: r.studentReg,
        score: r.score,
        submittedAt: new Date(r.submittedAt).toLocaleDateString()
      }));

    return {
      testName: t.name,
      totalAttempts,
      avgScore,
      highestScore,
      rankList
    };
  });

  res.render("admin_analytics", { analytics });
});


/* ================= ADMIN: MARKSHEET ROUTES ================= */
app.post("/admin/marksheet/upload", requireAdmin, upload.single("marksheetFile"), (req, res) => {
  const { studentReg, examName, totalMarks, grade, result } = req.body;
  const marksheets = loadMarksheets();

  marksheets.push({
    id: "MS-" + Date.now(),
    studentReg,
    examName,
    totalMarks,
    grade,
    result,
    filePath: req.file ? "/uploads/" + req.file.filename : null,
    uploadedAt: new Date().toISOString()
  });

  writeJSON(MARKSHEETS_FILE, marksheets);
  res.redirect("/admin/dashboard");
});

/* ================= ADMIN: STUDY MATERIAL UPLOAD ================= */
app.post("/admin/material/upload", requireAdmin, upload.single("materialFile"), (req, res) => {
  const { studentReg, courseName, title, description } = req.body;

  // If studentReg is provided, add to specific student
  if (studentReg && studentReg.trim() !== "") {
    const students = loadStudents();
    const s = students.find(st => (st.regNumber || "").toString() === studentReg.trim());
    if (s) {
      if (!Array.isArray(s.studyMaterials)) s.studyMaterials = [];
      const url = req.file ? "/uploads/" + req.file.filename : null;
      if (url) {
        s.studyMaterials.push({
          title: title || req.file.originalname,
          description: description || "",
          url,
          uploadedAt: new Date().toISOString()
        });
        writeJSON(STUDENTS_FILE, students);
      }
    }
  } else if (courseName && courseName.trim() !== "") {
    // Course-wise study material
    const students = loadStudents();
    const url = req.file ? "/uploads/" + req.file.filename : null;
    if (url) {
      students.forEach(st => {
        if ((st.courseName || "") === courseName.trim()) {
          if (!Array.isArray(st.studyMaterials)) st.studyMaterials = [];
          st.studyMaterials.push({
            title: title || req.file.originalname,
            description: description || "",
            url,
            uploadedAt: new Date().toISOString()
          });
        }
      });
      writeJSON(STUDENTS_FILE, students);
    }
  } else {
    // General study material (ALL students view)
    const materials = loadStudyMaterials();
    const url = req.file ? "/uploads/" + req.file.filename : null;
    if (url) {
      materials.push({
        id: "MAT-" + Date.now(),
        title: title || req.file.originalname,
        description: description || "",
        url,
        uploadedAt: new Date().toISOString()
      });
      writeJSON(STUDY_MATERIALS_FILE, materials);
    }
  }

  res.redirect("/admin/dashboard");
});

/* ================= ADMIN: REGISTRATION (Self) ================= */
app.get("/admin/register", (req, res) => {
  res.render("admin_register");
});

app.post("/admin/register-self", (req, res) => {
  // This should probably be protected or have approval, but for now:
  const { username, email, password } = req.body;
  const admins = loadAdmins();
  if (admins.find(a => a.username === username)) return res.send("Username exists");

  admins.push({
    username,
    email,
    password,
    role: "pending", // Requires approval
    registeredAt: new Date().toISOString()
  });
  writeJSON(ADMINS_FILE, admins);
  res.redirect("/admin/login");
});

/* ================= REGISTRATIONS ================= */
app.get("/admin/registrations", requireAdmin, (req, res) => {
  res.render("admin_registrations", {
    registrations: loadRegistrations(),
  });
});

/* ================= ADMIN MANAGEMENT ================= */
app.get("/admin/manage", requireAdmin, (req, res) => {
  res.render("admin_manage", {
    admins: loadAdmins(),
    adminUser: req.session.adminUser,
    adminRole: req.session.adminRole || "admin",
  });
});

app.post("/admin/manage/add", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") return res.redirect("/admin/manage");
  const { username, email, password, role } = req.body;
  const admins = loadAdmins();
  if (!username || !password) return res.redirect("/admin/manage");
  if (admins.find(a => a.username === username)) return res.redirect("/admin/manage");
  const { salt, hash } = hashPassword(password);
  admins.push({ username, email: email || "", passwordSalt: salt, passwordHash: hash, role: role === "super_admin" ? "super_admin" : "admin" });
  writeJSON(ADMINS_FILE, admins);
  res.redirect("/admin/manage");
});

app.post("/admin/manage/delete", requireAdmin, (req, res) => {
  const { username } = req.body;
  if ((req.session.adminRole || "admin") !== "super_admin") return res.redirect("/admin/manage");
  if (username === req.session.adminUser)
    return res.redirect("/admin/manage");

  const admins = loadAdmins().filter(a => a.username !== username);
  writeJSON(ADMINS_FILE, admins);
  res.redirect("/admin/manage");
});

app.post("/admin/manage/role", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") return res.redirect("/admin/manage");
  const { username, role } = req.body;
  const admins = loadAdmins();
  const a = admins.find(x => x.username === username);
  if (a) {
    a.role = role === "super_admin" ? "super_admin" : "admin";
    writeJSON(ADMINS_FILE, admins);
  }
  res.redirect("/admin/manage");
});

/* ================= ADMIN STUDENT SEARCH ================= */
app.post("/admin/student/search", requireAdmin, (req, res) => {
  const reg = (req.body.registrationNumber || "").trim();
  if (!reg) {
    return res.render("admin_manage", {
      admins: loadAdmins(),
      currentAdmin: req.session.adminUser,
      student: null,
      ext: "",
      searchReg: "",
      error: "Student not found with this Registration Number",
    });
  }
  const students = loadStudents();
  const student = students.find(s => (s.regNumber || "").toString() === reg);
  if (!student) {
    return res.render("admin_manage", {
      admins: loadAdmins(),
      currentAdmin: req.session.adminUser,
      student: null,
      ext: "",
      searchReg: reg,
      error: "Student not found with this Registration Number",
    });
  }
  const ext = student.certificatePath
    ? path.extname(student.certificatePath).toLowerCase()
    : "";
  res.render("admin_manage", {
    admins: loadAdmins(),
    currentAdmin: req.session.adminUser,
    student,
    ext,
    searchReg: reg,
    error: null,
  });
});

/* ================= ADMIN: STUDENT SEARCH & CRUD ================= */
app.get("/admin/manage/student", requireAdmin, (req, res) => {
  const reg = (req.query.reg || "").trim();
  const students = loadStudents();
  const student =
    reg ? students.find(s => (s.regNumber || "").toString() === reg) : null;
  const ext =
    student?.certificatePath
      ? path.extname(student.certificatePath).toLowerCase()
      : "";
  res.render("admin_manage", {
    admins: loadAdmins(),
    currentAdmin: req.session.adminUser,
    student,
    ext,
    searchReg: reg,
    error: reg && !student ? "Student not found" : null,
  });
});

app.post("/admin/manage/student/update", requireAdmin, (req, res) => {
  const {
    regNumber,
    name,
    dob,
    email,
    courseName,
    courseStatus,
    courseDuration,
    courseStartDate,
    courseEndDate,
    totalFees,
  } = req.body;
  const students = loadStudents();
  const idx = students.findIndex(s => (s.regNumber || "").toString() === regNumber);
  if (idx === -1) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  const s = students[idx];
  s.name = name ?? s.name;
  s.dob = dob ?? s.dob;
  s.email = email ?? s.email;
  s.courseName = courseName ?? s.courseName;
  s.courseStatus = courseStatus ?? s.courseStatus;
  s.courseDuration = courseDuration ?? s.courseDuration;
  s.courseStartDate = courseStartDate ?? s.courseStartDate;
  s.courseEndDate = courseEndDate ?? s.courseEndDate;
  if (typeof totalFees !== "undefined" && totalFees !== null && totalFees !== "") {
    s.totalFees = Number(totalFees);
  }
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/fees/add", requireAdmin, (req, res) => {
  const { regNumber, amount, mode, remark, date } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  if (!Array.isArray(s.feesHistory)) s.feesHistory = [];
  s.feesHistory.push({
    date: date || new Date().toISOString().slice(0, 10),
    amount: Number(amount || 0),
    mode: mode || "Cash",
    remark: remark || "",
  });
  s.paidAmount = (s.feesHistory || []).reduce((sum, f) => sum + Number(f.amount || 0), 0);
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

/* ================= ADMIN: SIMPLE FEES SAVE (Manual) ================= */
app.post("/admin/manage/student/fees/save-simple", requireAdmin, (req, res) => {
  const { regNumber, paidAmount, pendingAmount, remark } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  s.paidAmount = Number(paidAmount || 0);
  s.pendingAmount = Number(pendingAmount || 0);
  s.lastFeeRemark = remark || "";
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/fees/set-total", requireAdmin, (req, res) => {
  const { regNumber, totalFees } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  s.totalFees = Number(totalFees || 0);
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/material/upload", requireAdmin, upload.single("material"), (req, res) => {
  const { regNumber, title } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  if (!Array.isArray(s.studyMaterials)) s.studyMaterials = [];
  const url = "/uploads/" + req.file.filename;
  s.studyMaterials.push({ title: title || req.file.originalname, url });
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/material/remove", requireAdmin, (req, res) => {
  const { regNumber, index } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  if (Array.isArray(s.studyMaterials)) {
    const item = s.studyMaterials[Number(index)];
    if (item?.url) {
      const filePath = path.join(UPLOADS_DIR, path.basename(item.url));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    s.studyMaterials = s.studyMaterials.filter((_, i) => i !== Number(index));
  }
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/certificate/remove", requireAdmin, (req, res) => {
  const { regNumber } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  if (s.certificatePath) {
    const filePath = path.join(UPLOADS_DIR, path.basename(s.certificatePath));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  s.certificatePath = null;
  s.uploadedAt = null;
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/notices/add", requireAdmin, (req, res) => {
  const { scope, regNumber, courseName, date, title, content } = req.body;
  let students = loadStudents();
  const notice = {
    date: date || new Date().toISOString().slice(0, 10),
    title: title || "Notice",
    content: content || "",
  };
  if (scope === "student" && regNumber) {
    const s = students.find(st => (st.regNumber || "").toString() === regNumber);
    if (s) {
      if (!Array.isArray(s.notices)) s.notices = [];
      s.notices.push(notice);
    }
  } else if (scope === "course" && courseName) {
    students.forEach(st => {
      if ((st.courseName || "") === courseName) {
        if (!Array.isArray(st.notices)) st.notices = [];
        st.notices.push(notice);
      }
    });
  } else if (scope === "all") {
    students.forEach(st => {
      if (!Array.isArray(st.notices)) st.notices = [];
      st.notices.push(notice);
    });
  }
  writeJSON(STUDENTS_FILE, students);
  const redirectReg = scope === "student" ? regNumber : "";
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(redirectReg)}`);
});

app.post("/admin/manage/notices/delete", requireAdmin, (req, res) => {
  const { regNumber, index } = req.body;
  const students = loadStudents();
  const s = students.find(st => (st.regNumber || "").toString() === regNumber);
  if (!s) return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
  if (Array.isArray(s.notices)) {
    s.notices = s.notices.filter((_, i) => i !== Number(index));
  }
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(regNumber)}`);
});

app.post("/admin/manage/student/add", requireAdmin, upload.none(), (req, res) => {
  const { name, regNumber, dob, email, fatherName, mobile, aadhar, address, courseName } = req.body;
  const students = loadStudents();
  const finalReg = regNumber && String(regNumber).trim() ? regNumber.trim() : nextRegNumber(students, "LPCI");
  if (students.find(s => String(s.regNumber) === finalReg)) {
    return res.redirect(`/admin/manage/student?reg=${encodeURIComponent(finalReg)}`);
  }
  students.push({
    name: name || "",
    regNumber: finalReg,
    dob: dob || "",
    email: email || "",
    fatherName: fatherName || "",
    mobile: mobile || "",
    aadhar: aadhar || "",
    address: address || "",
    courseName: courseName || "",
    photoPath: "",
    certificatePath: null,
    uploadedAt: null,
    admitCardPath: null,
    admitIssuedAt: null,
    paidAmount: 0,
    totalFees: 0,
    feesHistory: []
  });
  writeJSON(STUDENTS_FILE, students);
  res.redirect(`/admin/manage/student?reg=${encodeURIComponent(finalReg)}`);
});

app.post("/admin/manage/student/remove", requireAdmin, (req, res) => {
  const { regNumber } = req.body;
  let students = loadStudents();
  const student = students.find(s => (s.regNumber || "").toString() === regNumber);
  if (student?.certificatePath) {
    const filePath = path.join(UPLOADS_DIR, path.basename(student.certificatePath));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  students = students.filter(s => (s.regNumber || "").toString() !== regNumber);
  writeJSON(STUDENTS_FILE, students);
  res.redirect("/admin/manage");
});
/* ================= ADMIN: OFFERS MANAGEMENT ================= */
app.post("/admin/offers/add", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") return res.redirect("/admin/dashboard");
  const offerText = String(req.body.offerText || "").trim();
  if (!offerText) return res.redirect("/admin/dashboard?open=offers");
  const offers = loadOffers();
  offers.push({ text: offerText, createdAt: new Date().toISOString() });
  writeOffers(offers);
  res.redirect("/admin/dashboard?open=offers");
});

app.post("/admin/offers/delete", requireAdmin, (req, res) => {
  if ((req.session.adminRole || "admin") !== "super_admin") return res.redirect("/admin/dashboard");
  const idx = Number(req.body.offerIndex);
  const offers = loadOffers();
  if (Number.isFinite(idx) && idx >= 0 && idx < offers.length) {
    offers.splice(idx, 1);
    writeOffers(offers);
  }
  res.redirect("/admin/dashboard?open=offers");
});
/* ================= CERTIFICATE UPLOAD ================= */
app.get("/admin/upload", requireAdmin, (_, res) =>
  res.render("admin_upload", { error: null })
);

app.post(
  "/admin/upload",
  requireAdmin,
  upload.single("certificate"),
  (req, res) => {
    const { regNumber } = req.body;
    const students = loadStudents();

    const student = students.find(s => s.regNumber === regNumber);
    if (!student)
      return res.render("admin_upload", {
        error: "Student not found",
      });

    student.certificatePath = "/uploads/" + req.file.filename;
    student.uploadedAt = new Date().toISOString();

    writeJSON(STUDENTS_FILE, students);
    res.redirect("/admin/dashboard");
  }
);

/* ================= DELETE STUDENT ================= */
app.post("/admin/delete", requireAdmin, (req, res) => {
  const { regNumber } = req.body;
  let students = loadStudents();

  const student = students.find(s => s.regNumber === regNumber);
  if (student?.certificatePath) {
    const filePath = path.join(
      UPLOADS_DIR,
      path.basename(student.certificatePath)
    );
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  students = students.filter(s => s.regNumber !== regNumber);
  writeJSON(STUDENTS_FILE, students);

  res.redirect("/admin/dashboard");
});

/* ================= LOGOUT ================= */
app.get("/admin/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/admin/login"));
});

/* ================= 404 ================= */
app.use((_, res) => res.status(404).render("not_found"));

/* ================= SERVER ================= */
const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
/* ================= SERVER ================= */
module.exports = app;

