const fs = require('fs').promises;
const path = require('path');

const STUDENTS_FILE = path.join(__dirname, '..', 'data', 'students.json');

async function addStudentToFile(student, filePath = STUDENTS_FILE) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });

  let students = [];
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    if (raw && raw.trim()) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) students = parsed;
      else throw new Error('students.json root is not an array');
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  if (students.some(s => String(s.regNumber) === String(student.regNumber))) {
    return { added: false, reason: 'duplicate' };
  }

  students.push(student);

  const tempPath = filePath + '.tmp';
  await fs.writeFile(tempPath, JSON.stringify(students, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);

  return { added: true };
}

if (require.main === module) {
  (async () => {
    const student = {
      name: 'Test Student',
      regNumber: '3',
      dob: '2000-08-03',
      courseName: 'HTML',
      email: 'test@student.com',
      mobile: '9999999999',
      status: 'Active',
      paidAmount: 0
    };

    try {
      const result = await addStudentToFile(student);
      console.log('Result:', result);
    } catch (err) {
      console.error('Error adding student:', err);
      process.exitCode = 2;
    }
  })();
}

module.exports = { addStudentToFile };
