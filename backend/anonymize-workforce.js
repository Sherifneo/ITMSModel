// One-off: replaces all personally-identifying Workforce data with fake
// values, for wider UAT/demo review. Requested scope (owner, explicit):
// nothing original should remain EXCEPT personnel_number (the FK every
// other table — Rota, ticket approvals, etc. — links against; changing
// it would break those links) and department_code/department_name/
// cost_center (operational, not personal).
//
// Faked: name_english, name_arabic (paired — Arabic is a transliteration
// of the same fake identity, not an independent random name), gender,
// birth_date (same MM-DD for every row, randomized YYYY within a
// working-age range), education, identification_type,
// identification_number, employee_group, empl_group, calendar_id.
//
// Names are a mix of American and Indian given/family names, male and
// female, distributed across every department (not clustered).
//
// Idempotent by re-run: always regenerates from the same seeded PRNG
// keyed on personnel_number, so running twice produces the same fake
// identity per employee rather than drifting further on each run.
//
// Run from backend/ with the deployed env in place:
//   node anonymize-workforce.js
//
// Parameterized SQL only (hard rule). This is the one script in this
// project that deliberately DESTROYS real HR data on the live table —
// confirmed explicitly with the owner before writing it; do not re-run
// against a fresh, real HR import without the same explicit sign-off.
import { pool, tx } from './src/db.js';

const MALE_FIRST_US = ['James', 'Michael', 'Robert', 'John', 'David', 'William', 'Daniel', 'Matthew', 'Christopher', 'Andrew', 'Joshua', 'Ryan', 'Brandon', 'Justin', 'Kevin', 'Eric', 'Jason', 'Adam', 'Tyler', 'Nathan'];
const FEMALE_FIRST_US = ['Mary', 'Jennifer', 'Linda', 'Elizabeth', 'Susan', 'Jessica', 'Meena', 'Karen', 'Nancy', 'Emily', 'Amanda', 'Melissa', 'Michelle', 'Laura', 'Rebecca', 'Stephanie', 'Rachel', 'Amy', 'Kimberly', 'Ashley'];
const LAST_US = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Garcia', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'White', 'Harris', 'Clark'];

const MALE_FIRST_IN = ['Amit', 'Rahul', 'Vikram', 'Rajesh', 'Suresh', 'Anil', 'Sanjay', 'Arjun', 'Karan', 'Vijay', 'Ravi', 'Ashok', 'Deepak', 'Manoj', 'Praveen', 'Sandeep', 'Rohit', 'Nikhil', 'Ajay', 'Vishal'];
const FEMALE_FIRST_IN = ['Priya', 'Anita', 'Sunita', 'Neha', 'Pooja', 'Kavita', 'Deepa', 'Meena', 'Rekha', 'Shalini', 'Divya', 'Anjali', 'Swati', 'Nisha', 'Ritu', 'Sneha', 'Preeti', 'Geeta', 'Asha', 'Vandana'];
const LAST_IN = ['Sharma', 'Patel', 'Kumar', 'Singh', 'Reddy', 'Rao', 'Gupta', 'Nair', 'Menon', 'Iyer', 'Verma', 'Joshi', 'Desai', 'Shah', 'Mehta', 'Chopra', 'Malhotra', 'Kapoor', 'Pillai', 'Krishnan'];

// Simple, deterministic Arabic transliteration for the fixed name pools
// above (not general-purpose transliteration — a small lookup covering
// only the names actually used here, since these are already a small,
// fixed set).
const TRANSLIT = {
  James: 'جيمس', Michael: 'مايكل', Robert: 'روبرت', John: 'جون', David: 'ديفيد', William: 'ويليام', Daniel: 'دانيال', Matthew: 'ماثيو', Christopher: 'كريستوفر', Andrew: 'أندرو', Joshua: 'جوشوا', Ryan: 'رايان', Brandon: 'براندون', Justin: 'جستن', Kevin: 'كيفن', Eric: 'إريك', Jason: 'جيسون', Adam: 'آدم', Tyler: 'تايلر', Nathan: 'نيثان',
  Mary: 'ماري', Jennifer: 'جينيفر', Linda: 'ليندا', Elizabeth: 'إليزابيث', Susan: 'سوزان', Jessica: 'جيسيكا', Meena: 'سارة', Karen: 'كارين', Nancy: 'نانسي', Emily: 'إيميلي', Amanda: 'أماندا', Melissa: 'ميليسا', Michelle: 'ميشيل', Laura: 'لورا', Rebecca: 'ريبيكا', Stephanie: 'ستيفاني', Rachel: 'رايتشل', Amy: 'إيمي', Kimberly: 'كيمبرلي', Ashley: 'آشلي',
  Smith: 'سميث', Johnson: 'جونسون', Williams: 'ويليامز', Brown: 'براون', Jones: 'جونز', Miller: 'ميلر', Davis: 'ديفيس', Garcia: 'غارسيا', Wilson: 'ويلسون', Anderson: 'أندرسون', Taylor: 'تايلور', Thomas: 'توماس', Moore: 'مور', Jackson: 'جاكسون', Martin: 'مارتن', Lee: 'لي', Perez: 'بيريز', White: 'وايت', Harris: 'هاريس', Clark: 'كلارك',
  Amit: 'أميت', Rahul: 'راهول', Vikram: 'فيكرام', Rajesh: 'راجيش', Suresh: 'سوريش', Anil: 'أنيل', Sanjay: 'سانجاي', Arjun: 'أرجون', Karan: 'كاران', Vijay: 'فيجاي', Ravi: 'رافي', Ashok: 'أشوك', Deepak: 'ديباك', Manoj: 'مانوج', Praveen: 'برافين', Sandeep: 'سانديب', Rohit: 'روهيت', Nikhil: 'نيخيل', Ajay: 'أجاي', Vishal: 'فيشال',
  Priya: 'بريا', Anita: 'أنيتا', Sunita: 'سونيتا', Neha: 'نيها', Pooja: 'بوجا', Kavita: 'كافيتا', Deepa: 'ديبا', Meena: 'مينا', Rekha: 'ريخا', Shalini: 'شاليني', Divya: 'ديفيا', Anjali: 'أنجلي', Swati: 'سواتي', Nisha: 'نيشا', Ritu: 'ريتو', Sneha: 'سنيها', Preeti: 'بريتي', Geeta: 'غيتا', Asha: 'آشا', Vandana: 'فاندانا',
  Sharma: 'شارما', Patel: 'باتيل', Kumar: 'كومار', Singh: 'سينغ', Reddy: 'ريدي', Rao: 'راو', Gupta: 'غوبتا', Nair: 'ناير', Menon: 'مينون', Iyer: 'أيير', Verma: 'فيرما', Joshi: 'جوشي', Desai: 'ديساي', Shah: 'شاه', Mehta: 'ميهتا', Chopra: 'شوبرا', Malhotra: 'مالهوترا', Kapoor: 'كابور', Pillai: 'بيلاي', Krishnan: 'كريشنان',
};

const GENDERS = ['Male', 'Female'];
const EDUCATIONS = ['Bachelor', 'Certificate', 'Diploma', 'Elementary', 'High School', 'Intermediate', 'Master', 'PhD'];
const ID_TYPES = ['ID Number', 'Iqama', 'National ID', 'PASSPORT'];
const EMPLOYEE_GROUPS = ['Employee', 'Non-Employee'];
const EMPL_GROUPS = ['Fixed Calendar', 'Shifting'];
const CALENDARS = ['5 Days 08:00AM - 3:00PM', '5 Days 7:00AM - 3:00PM', '5 Days 7:30AM - 3:30PM', '5 Days 8:00AM - 4:00PM', 'SHIFT 24 HOURS'];

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (Math.imul(31, h) + str.charCodeAt(i)) | 0; }
  return h;
}
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function pad(n) { return String(n).padStart(2, '0'); }

function fakeIdentity(personnelNumber) {
  const rng = mulberry32(hashCode(personnelNumber));
  const isFemale = rng() < 0.5;
  const isIndian = rng() < 0.5; // mixed American/Indian across every department, not clustered
  const firstPool = isIndian ? (isFemale ? FEMALE_FIRST_IN : MALE_FIRST_IN) : (isFemale ? FEMALE_FIRST_US : MALE_FIRST_US);
  const lastPool = isIndian ? LAST_IN : LAST_US;
  const first = pick(rng, firstPool);
  const last = pick(rng, lastPool);
  const nameEn = `${first} ${last}`;
  const nameAr = `${TRANSLIT[first] || first} ${TRANSLIT[last] || last}`;

  const birthYear = 1965 + Math.floor(rng() * 36); // 1965-2000, working-age range
  const birthDate = `01-01-${birthYear}`; // DD-MM-YYYY, matching the column's existing stored format

  const idNumber = `1${Math.floor(rng() * 900000000 + 100000000)}`; // 10-digit fake, Saudi-ID-shaped

  return {
    nameEn, nameAr,
    gender: isFemale ? 'Female' : 'Male',
    birthDate,
    education: pick(rng, EDUCATIONS),
    idType: pick(rng, ID_TYPES),
    idNumber,
    employeeGroup: pick(rng, EMPLOYEE_GROUPS),
    emplGroup: pick(rng, EMPL_GROUPS),
    calendarId: pick(rng, CALENDARS),
  };
}

async function main() {
  const [employees] = await pool.query('SELECT personnel_number FROM workforce_employees ORDER BY id');
  console.log(`anonymizing ${employees.length} workforce_employees rows...`);

  const BATCH_SIZE = 200;
  let updated = 0;

  await tx(async (conn) => {
    for (let i = 0; i < employees.length; i += BATCH_SIZE) {
      const batch = employees.slice(i, i + BATCH_SIZE);
      for (const { personnel_number } of batch) {
        const f = fakeIdentity(personnel_number);
        await conn.query(
          `UPDATE workforce_employees SET
             name_english = ?, name_arabic = ?, gender = ?, birth_date = ?, education = ?,
             identification_type = ?, identification_number = ?, employee_group = ?, empl_group = ?, calendar_id = ?
           WHERE personnel_number = ?`,
          [f.nameEn, f.nameAr, f.gender, f.birthDate, f.education,
            f.idType, f.idNumber, f.employeeGroup, f.emplGroup, f.calendarId, personnel_number]);
        updated += 1;
      }
      console.log(`  ${Math.min(i + BATCH_SIZE, employees.length)}/${employees.length}`);
    }
  });

  console.log(`done. ${updated} rows anonymized.`);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
