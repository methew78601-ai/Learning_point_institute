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

// ======== COURSES DATA (for Courses page reusable cards) ========
const COURSES_PAGE = [
  { slug:"ms-excel", name:"MS Excel", category:"Fundamentals", duration:"4 months", level:"Intermediate", description:"Advanced formulas, pivot tables, dashboards & data analysis", tags:["Excel","Data","Analytics"], image:"https://source.unsplash.com/800x600/?excel,spreadsheet&sig=ms-excel" },
  { slug:"ms-word", name:"MS Word", category:"Fundamentals", duration:"2 months", level:"Beginner", description:"Professional documents, formatting, mail merge & reports", tags:["Word","Documentation","Office"], image:"https://source.unsplash.com/800x600/?microsoft-word,document&sig=ms-word" },
  { slug:"ms-powerpoint", name:"MS PowerPoint", category:"Fundamentals", duration:"2 months", level:"Beginner", description:"Presentations, animations, slide design & storytelling", tags:["PPT","Design","Presentation"], image:"https://source.unsplash.com/800x600/?powerpoint,presentation&sig=ms-powerpoint" },
  { slug:"ms-outlook", name:"MS Outlook", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Email management, calendars, meetings & productivity tools", tags:["Email","Productivity","Office"], image:"https://source.unsplash.com/800x600/?outlook,email&sig=ms-outlook" },
  { slug:"ms-onenote", name:"MS OneNote", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Digital note-taking, organization & collaboration", tags:["Notes","Productivity"], image:"https://source.unsplash.com/800x600/?onenote,notes&sig=ms-onenote" },
  { slug:"ms-access", name:"MS Access", category:"Fundamentals", duration:"3 months", level:"Intermediate", description:"Database creation, queries, forms & reports", tags:["Database","Access"], image:"https://source.unsplash.com/800x600/?database,forms&sig=ms-access" },

  { slug:"tally-prime-7", name:"Tally Prime 7.0", category:"Accounting", duration:"3 months", level:"Intermediate", description:"Accounting, GST, vouchers, ledgers & taxation", tags:["Accounting","GST","Tally"], image:"https://source.unsplash.com/800x600/?tally,accounting&sig=tally-prime-7" },
  { slug:"marg", name:"MARG Accounting", category:"Accounting", duration:"2 months", level:"Beginner", description:"Billing, inventory & accounting software training", tags:["Accounting","Billing"], image:"https://source.unsplash.com/800x600/?billing,inventory&sig=marg" },
  { slug:"busy", name:"BUSY Accounting", category:"Accounting", duration:"2 months", level:"Beginner", description:"Financial accounting, GST compliance & reports", tags:["Accounting","GST"], image:"https://source.unsplash.com/800x600/?gst,accounting&sig=busy" },
  { slug:"sap", name:"SAP", category:"Accounting", duration:"4 months", level:"Advanced", description:"Enterprise resource planning & business processes", tags:["SAP","ERP","Business"], image:"https://source.unsplash.com/800x600/?sap,erp&sig=sap" },

  { slug:"autocad-2d-3d", name:"AutoCAD 2D & 3D", category:"Design", duration:"4 months", level:"Intermediate", description:"Technical drawings, layouts & 3D modeling", tags:["AutoCAD","Design","Drafting"], image:"https://source.unsplash.com/800x600/?autocad,blueprint&sig=autocad-2d-3d" },
  { slug:"photoshop", name:"Photoshop", category:"Design", duration:"2 months", level:"Beginner", description:"Image editing, posters & creative design", tags:["Photoshop","Design"], image:"https://source.unsplash.com/800x600/?photoshop,retouch&sig=photoshop" },
  { slug:"corel-draw", name:"CorelDRAW", category:"Design", duration:"2 months", level:"Beginner", description:"Vector graphics, banners & branding design", tags:["CorelDraw","Graphics"], image:"https://source.unsplash.com/800x600/?coreldraw,vector&sig=corel-draw" },
  { slug:"video-editing", name:"Video Editing", category:"Design", duration:"3 months", level:"Beginner–Intermediate", description:"Professional video editing & effects", tags:["Video","Editing"], image:"https://source.unsplash.com/800x600/?video-editing,timeline&sig=video-editing" },

  { slug:"csc", name:"CSC (Common Service Center)", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Government services, online applications & digital services", tags:["CSC","Government"], image:"https://source.unsplash.com/800x600/?government,services&sig=csc" },
  { slug:"adca", name:"ADCA", category:"Fundamentals", duration:"6 months", level:"Intermediate", description:"Advanced diploma in computer applications", tags:["Computer","Diploma"], image:"https://source.unsplash.com/800x600/?computer,training&sig=adca" },
  { slug:"dca", name:"DCA", category:"Fundamentals", duration:"6 months", level:"Beginner", description:"Diploma in computer applications & fundamentals", tags:["Computer","Basics"], image:"https://source.unsplash.com/800x600/?computer,classroom&sig=dca" },

  { slug:"python", name:"Python Programming", category:"Programming", duration:"4 months", level:"Beginner–Intermediate", description:"Python basics, logic building & real-world programs", tags:["Python","Programming"], image:"https://source.unsplash.com/800x600/?python,code&sig=python" },
  { slug:"html", name:"HTML", category:"Programming", duration:"1 month", level:"Beginner", description:"Website structure, semantic markup & layouts", tags:["HTML","Web"], image:"https://source.unsplash.com/800x600/?html,web&sig=html" },
  { slug:"css", name:"CSS", category:"Programming", duration:"1 month", level:"Beginner", description:"Styling, responsiveness & modern UI design", tags:["CSS","Design"], image:"https://source.unsplash.com/800x600/?css,stylesheet&sig=css" },
  { slug:"javascript", name:"JavaScript", category:"Programming", duration:"3 months", level:"Intermediate", description:"Dynamic websites, logic & DOM manipulation", tags:["JavaScript","Web"], image:"https://source.unsplash.com/800x600/?javascript,code&sig=javascript" },
  { slug:"ms-sql", name:"MS SQL", category:"Programming", duration:"2 months", level:"Intermediate", description:"Database queries, joins, procedures & optimization", tags:["SQL","Database"], image:"https://source.unsplash.com/800x600/?sql,database-server&sig=ms-sql" },
  { slug:"c", name:"C Programming", category:"Programming", duration:"2 months", level:"Beginner", description:"Programming fundamentals & logic development", tags:["C","Programming"], image:"https://source.unsplash.com/800x600/?c-programming,pointer&sig=c" },
  { slug:"cpp", name:"C++ Programming", category:"Programming", duration:"3 months", level:"Intermediate", description:"OOP concepts & application development", tags:["C++","Programming"], image:"https://source.unsplash.com/800x600/?cpp,oop&sig=cpp" },

  { slug:"internet", name:"Internet Basics", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Internet usage, email, safety & online tools", tags:["Internet","Basics"], image:"https://source.unsplash.com/800x600/?internet,network&sig=internet" },
  { slug:"typing-hindi-english", name:"Hindi & English Typing", category:"Fundamentals", duration:"2 months", level:"Beginner", description:"Speed typing with accuracy & exam practice", tags:["Typing","Skill"], image:"https://source.unsplash.com/800x600/?keyboard,typing&sig=typing-hindi-english" },
  { slug:"basic-computer", name:"Computer Basics", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Computer fundamentals, OS & daily usage", tags:["Basics","Computer"], image:"https://source.unsplash.com/800x600/?desktop,computer&sig=basic-computer" },
  { slug:"linux", name:"Linux", category:"Fundamentals", duration:"2 months", level:"Beginner", description:"Linux OS, commands & system basics", tags:["Linux","OS"], image:"https://source.unsplash.com/800x600/?linux,terminal&sig=linux" },
  { slug:"windows", name:"Windows OS", category:"Fundamentals", duration:"1 month", level:"Beginner", description:"Windows installation, settings & troubleshooting", tags:["Windows","OS"], image:"https://source.unsplash.com/800x600/?windows,os&sig=windows" },
  { slug:"hardware", name:"Computer Hardware", category:"Fundamentals", duration:"3 months", level:"Intermediate", description:"Hardware components, assembling & troubleshooting", tags:["Hardware","Repair"], image:"https://source.unsplash.com/800x600/?pc,hardware&sig=hardware" },
  { slug:"ccc", name:"CCC Course", category:"Fundamentals", duration:"3 months", level:"Beginner", description:"Government-approved computer literacy program", tags:["CCC","Govt"], image:"https://source.unsplash.com/800x600/?certificate,exam&sig=ccc" }
];

app.get("/course", (req, res) => {
  res.render("course", { courses: COURSES_PAGE });
});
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
