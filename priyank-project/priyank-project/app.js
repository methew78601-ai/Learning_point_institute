const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const session = require("express-session");

const app = express();

// ================= PATHS =================
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "students.json");
const ADMINS_FILE = path.join(DATA_DIR, "admins.json");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const PUBLIC_DIR = path.join(__dirname, "public");

// ================= CREATE FILES / FOLDERS =================
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]");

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

// ================= APP SETUP =================
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ================= SESSION =================
app.use(
  session({
    secret: "secretkey123",
    resave: false,
    saveUninitialized: false,
  })
);

// ================= STATIC =================
app.use(express.static(PUBLIC_DIR));
app.use("/uploads", express.static(UPLOADS_DIR));

// ================= HELPERS =================
const safeRead = file => {
  if (!fs.existsSync(file)) return [];
  const data = fs.readFileSync(file, "utf-8");
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
};

const loadStudents = () => safeRead(DATA_FILE);
const saveStudents = data =>
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

const loadAdmins = () => safeRead(ADMINS_FILE);

const requireAdmin = (req, res, next) => {
  if (req.session.isAdmin) return next();
  res.redirect("/admin/login");
};

// ================= MULTER =================
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOADS_DIR),
  filename: (_, file, cb) =>
    cb(null, Date.now() + "-" + file.originalname.replace(/\s+/g, "_")),
});
const upload = multer({ storage });

// ================= ROOT =================
app.get("/", (req, res) => {
  res.redirect("/home");
});

// ================= PUBLIC PAGES =================
app.get("/home", (req, res) => res.render("home"));
app.get("/about", (req, res) => res.render("about"));
app.get("/course", (req, res) => res.render("course"));
app.get("/contact", (req, res) => res.render("contact"));

// ================= STUDENT LOGIN =================
app.get("/login", (req, res) => {
  res.render("login", { error: null });
});

app.get("/login.ejs", (req, res) => res.redirect("/login"));
app.get("/login.html", (req, res) => res.redirect("/login"));
app.get("/admin_login.ejs", (req, res) => res.redirect("/admin/login"));
app.get("/admin_dashboard.ejs", (req, res) => res.redirect("/admin/dashboard"));
app.get("/admin_upload.ejs", (req, res) => res.redirect("/admin/upload"));
app.get("/student_view.ejs", (req, res) => res.redirect("/login"));


app.post("/student/check", (req, res) => {
  const { regNumber, dob } = req.body;
  const students = loadStudents();

  const student = students.find(
    s => s.regNumber === regNumber && s.dob === dob
  );

  if (!student) {
    return res.render("login", {
      error: "Record not found",
    });
  }

  const ext = student.certificatePath
    ? path.extname(student.certificatePath).toLowerCase()
    : "";
  res.render("student_view", { student, ext });
});

// ================= ADMIN LOGIN =================
app.get("/admin/login", (req, res) => {
  res.render("admin_login", { error: null });
});

app.post("/admin/login", (req, res) => {
  const { username, password } = req.body;
  const admins = loadAdmins();

  const admin = admins.find(
    a => a.username === username && a.password === password
  );

  if (!admin) {
    return res.render("admin_login", {
      error: "Invalid username or password",
    });
  }

  req.session.isAdmin = true;
  req.session.adminUser = admin.username;
  res.redirect("/admin/dashboard");
});

// ================= ADMIN DASHBOARD =================
app.get("/admin/dashboard", requireAdmin, (req, res) => {
  const students = loadStudents();
  res.render("admin_dashboard", {
    students,
    total: students.length,
    adminUser: req.session.adminUser || "Admin",
  });
});

// ================= ADMIN MANAGEMENT =================
// View all admins
app.get("/admin/manage", requireAdmin, (req, res) => {
  const admins = loadAdmins();
  res.render("admin_manage", {
    admins,
    currentAdmin: req.session.adminUser,
  });
});

// Add new admin
app.post("/admin/manage/add", requireAdmin, (req, res) => {
  const { username, password } = req.body;
  const admins = loadAdmins();

  if (!username || !password) return res.redirect("/admin/manage");

  // Prevent duplicate usernames
  if (admins.find(a => a.username === username)) {
    return res.redirect("/admin/manage");
  }

  admins.push({ username, password });
  fs.writeFileSync(ADMINS_FILE, JSON.stringify(admins, null, 2));

  res.redirect("/admin/manage");
});

// Delete admin (cannot delete self)
app.post("/admin/manage/delete", requireAdmin, (req, res) => {
  const { username } = req.body;
  const current = req.session.adminUser;

  if (!username || username === current) {
    return res.redirect("/admin/manage");
  }

  let admins = loadAdmins();
  admins = admins.filter(a => a.username !== username);
  fs.writeFileSync(ADMINS_FILE, JSON.stringify(admins, null, 2));

  res.redirect("/admin/manage");
});

// ================= UPLOAD =================
app.get("/admin/upload", requireAdmin, (req, res) => {
  res.render("admin_upload", { error: null });
});

app.post(
  "/admin/upload",
  requireAdmin,
  upload.single("certificate"),
  (req, res) => {
    const { name, regNumber, dob, email } = req.body;

    if (!name || !regNumber || !dob || !email || !req.file) {
      return res.render("admin_upload", { error: "All fields required" });
    }

    const students = loadStudents();

    if (students.find(s => s.regNumber === regNumber)) {
      return res.render("admin_upload", {
        error: "Registration already exists",
      });
    }

    students.push({
      name,
      regNumber,
      dob,
      email,
      certificatePath: "/uploads/" + req.file.filename,
      uploadedAt: new Date().toISOString(),
    });

    saveStudents(students);
    res.redirect("/admin/dashboard");
  }
);

// ================= DELETE =================
app.post("/admin/delete", requireAdmin, (req, res) => {
  let students = loadStudents();
  students = students.filter(s => s.regNumber !== req.body.regNumber);
  saveStudents(students);
  res.redirect("/admin/dashboard");
});

// ================= LOGOUT =================
app.get("/admin/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/admin/login");
  });
});

// ================= 404 =================
app.use((req, res) => {
  res.status(404).render("not_found");
});

// ================= SERVER =================
const PORT = 8080;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
