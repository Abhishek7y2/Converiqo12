import { validateLoginForm, EMAIL_REGEX, DEMO_ACCOUNTS, DemoRole } from '../src/services/demoAuth';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${testName}`);
    failed++;
  }
}

console.log("=== RUNNING FRONTEND VALIDATION & AUTH SUITE ===\n");

// 1. Email format tests
assert(EMAIL_REGEX.test('abhi7y1@gmail.com') === true, 'Valid email format passes regex');
assert(EMAIL_REGEX.test('abhi7y2@converiqo.enterprise.com') === true, 'Subdomain enterprise email passes regex');
assert(EMAIL_REGEX.test('plainaddress') === false, 'Invalid email without @ fails regex');
assert(EMAIL_REGEX.test('user@domain') === false, 'Invalid email without TLD fails regex');
assert(EMAIL_REGEX.test('user@domain.c') === false, 'TLD shorter than 2 chars fails regex');

// 2. validateLoginForm error messages
const res1 = validateLoginForm('', 'admin123');
assert(res1.isValid === false && res1.emailError === 'Work email or username is required', 'Empty email returns required error');

const res2 = validateLoginForm('abhi 7y1@gmail.com', 'admin123');
assert(res2.isValid === false && res2.emailError === 'Please enter a valid work email address.', 'Email with internal spaces is rejected');

const res3 = validateLoginForm('invalid-email-format', 'admin123');
assert(res3.isValid === false && res3.emailError === 'Please enter a valid work email address.', 'Invalid email format returns proper error');

const res4 = validateLoginForm('abhi7y1@gmail.com', '');
assert(res4.isValid === false && res4.passwordError === 'Password is required', 'Empty password returns required error');

const res5 = validateLoginForm('abhi7y1@gmail.com', '12345');
assert(res5.isValid === false && res5.passwordError === 'Password must be at least 6 characters long', 'Password < 6 chars returns length error');

const res6 = validateLoginForm('abhi7y1@gmail.com', 'admin123');
assert(res6.isValid === true && !res6.emailError && !res6.passwordError, 'Valid email and password pass validation');

// 3. Simulated Demo Login Logic Checks
function simulateLogin(selectedRole: DemoRole, rawEmail: string, rawPassword: string) {
  const trimmed = rawEmail.trim().toLowerCase();
  const v = validateLoginForm(trimmed, rawPassword);
  if (!v.isValid) return { success: false, error: v.emailError || v.passwordError };

  const matched = Object.values(DEMO_ACCOUNTS).find(acc => acc.email.toLowerCase() === trimmed);
  if (!matched || matched.password !== rawPassword) {
    return { success: false, error: 'Invalid credentials. Please verify your email and password.' };
  }

  if (matched.role !== selectedRole) {
    return { success: false, error: 'You are not authorized to access this account type.' };
  }

  return { success: true, user: matched };
}

// Admin login
const adminTest = simulateLogin('admin', 'abhi7y1@gmail.com', 'admin123');
assert(adminTest.success === true && adminTest.user?.role === 'admin', 'Admin login succeeds with admin credentials');

// User login
const userTest = simulateLogin('user', 'abhi7y2@gmail.com', 'user123');
assert(userTest.success === true && userTest.user?.role === 'user', 'User login succeeds with user credentials');

// Member login
const memberTest = simulateLogin('member', 'abhi7y3@gmail.com', 'member123');
assert(memberTest.success === true && memberTest.user?.role === 'member', 'Member login succeeds with member credentials');

// Role mismatch test
const mismatchTest = simulateLogin('admin', 'abhi7y2@gmail.com', 'user123');
assert(mismatchTest.success === false && mismatchTest.error === 'You are not authorized to access this account type.', 'Role mismatch returns authorization error');

// Wrong password test
const wrongPassTest = simulateLogin('admin', 'abhi7y1@gmail.com', 'wrongpassword');
assert(wrongPassTest.success === false && wrongPassTest.error === 'Invalid credentials. Please verify your email and password.', 'Wrong password returns invalid credentials error');

// Unregistered user test
const unknownUserTest = simulateLogin('admin', 'unknown@converiqo.com', 'admin123');
assert(unknownUserTest.success === false && unknownUserTest.error === 'Invalid credentials. Please verify your email and password.', 'Unknown user returns invalid credentials error');

console.log(`\n========================================`);
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log(`========================================\n`);

process.exit(failed > 0 ? 1 : 0);
