# Bug Fixes Documentation

This document details all bugs found and fixed in the Field Force Tracker application.

## Bug 1: Login Authentication Failure

**Location:** `backend/routes/auth.js:28`

**Problem:**
The `bcrypt.compare()` function is asynchronous and returns a Promise, but it was not being awaited. This meant the code was checking `if (!isValidPassword)` where `isValidPassword` was a Promise object (which is always truthy), not a boolean. This caused login to sometimes fail even with correct credentials.

**Fix:**
Added `await` keyword before `bcrypt.compare()`:
```javascript
const isValidPassword = await bcrypt.compare(password, user.password);
```

**Why this fix is correct:**
`bcrypt.compare()` is an async function that returns a Promise. We need to await it to get the actual boolean result. Without await, we're comparing a Promise object, which is always truthy, making the password check ineffective.

---

## Bug 2: Wrong HTTP Status Code for Missing Client ID

**Location:** `backend/routes/checkin.js:30`

**Problem:**
When `client_id` was missing from the request body, the API returned status code 200 (OK) instead of 400 (Bad Request). This violates HTTP standards and makes error handling difficult on the frontend.

**Fix:**
Changed status code from 200 to 400:
```javascript
return res.status(400).json({ success: false, message: 'Client ID is required' });
```

**Why this fix is correct:**
HTTP 400 (Bad Request) is the appropriate status code for client errors where the request is malformed or missing required parameters. Status 200 should only be used for successful requests.

---

## Bug 3: SQL Injection Vulnerability

**Location:** `backend/routes/checkin.js:113, 116`

**Problem:**

Date filter parameters were directly interpolated into SQL queries using string concatenation instead of parameterized queries. This creates a SQL injection vulnerability.

**Fix:**
Changed to use parameterized queries:
```javascript
if (start_date) {
    query += ` AND date(ch.checkin_time) >= ?`;
    params.push(start_date);
}
if (end_date) {
    query += ` AND date(ch.checkin_time) <= ?`;
    params.push(end_date);
}
```

**Why this fix is correct:**
Parameterized queries prevent SQL injection by ensuring user input is properly escaped and treated as data, not executable SQL code. This is a security best practice.

---

## Bug 4: Incorrect Manager Role Check

**Location:** `frontend/src/pages/Dashboard.jsx:15`

**Problem:**
The code was checking `user.id === 1` to determine if the user is a manager, instead of checking `user.role === 'manager'`. This would break if:
- The manager's ID is not 1
- User IDs are reassigned
- Multiple managers exist

**Fix:**
Changed to check the role property:
```javascript
const endpoint = user.role === 'manager' ? '/dashboard/stats' : '/dashboard/employee';
```

**Why this fix is correct:**
Role-based access control should always check the `role` property, not assume user IDs. This makes the code more maintainable and correct regardless of database state.

---

## Bug 5: History Page Crash on Null Check-ins

**Location:** `frontend/src/pages/History.jsx:45`

**Problem:**
The `totalHours` calculation was calling `.reduce()` directly on `checkins` without checking if it was null or undefined. If the API returned null or the data hadn't loaded yet, this would cause a runtime error: "Cannot read property 'reduce' of null".

**Fix:**
Added null check:
```javascript
const totalHours = checkins ? checkins.reduce((total, checkin) => {
    // ... calculation logic
}, 0) : 0;
```

**Why this fix is correct:**
Defensive programming requires checking for null/undefined before calling methods on objects. This prevents crashes and provides a safe default value (0 hours) when data is unavailable.

---

## Bug 6: Checkout Not Verifying Active Status

**Location:** `backend/routes/checkin.js:79`

**Problem:**
The checkout endpoint was selecting the most recent check-in regardless of status, instead of only checking out active (status = 'checked_in') check-ins. This could allow checking out already-checked-out records.

**Fix:**
Added status filter to the query:
```javascript
const [activeCheckins] = await pool.execute(
    'SELECT * FROM checkins WHERE employee_id = ? AND status = ? ORDER BY checkin_time DESC LIMIT 1',
    [req.user.id, 'checked_in']
);
```

**Why this fix is correct:**
We should only allow checkout of check-ins that are currently active. This prevents logical errors and ensures data integrity.

---

## Bug 7: MySQL-Specific SQL Functions in SQLite

**Location:** `backend/routes/dashboard.js:80` and `backend/routes/checkin.js:113, 116`

**Problem:**
The code used MySQL-specific functions (`DATE()`, `DATE_SUB()`, `NOW()`) which don't work in SQLite. The application uses SQLite, so these queries would fail.

**Fixes:**
1. Changed `DATE()` to `date()` (SQLite function)
2. Changed `DATE_SUB(NOW(), INTERVAL 7 DAY)` to `datetime('now', '-7 days')` (SQLite syntax)
3. Changed `NOW()` to `datetime("now")` (SQLite function)

**Why this fix is correct:**
SQLite has different date/time functions than MySQL. We need to use SQLite-compatible syntax for the application to work correctly.

---

## Bug 8: JWT Token Contains Password

**Location:** `backend/routes/auth.js:35`

**Problem:**
The JWT token was including the user's hashed password in the payload. This is a security risk because:
- JWT tokens can be decoded (though not modified without the secret)
- Passwords should never be stored in tokens, even if hashed
- This violates security best practices

**Fix:**
Removed password from JWT payload:
```javascript
const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
);
```

**Why this fix is correct:**
JWT tokens should only contain the minimum necessary information for authentication and authorization. Passwords, even hashed, should never be included in tokens.

---

## Bug 9: Incorrect Column Names in Check-in Insert

**Location:** `backend/routes/checkin.js:57`

**Problem:**
The INSERT query used column names `lat` and `lng`, but the database schema defines them as `latitude` and `longitude`. This would cause the location data to not be saved correctly.

**Fix:**
Updated column names to match schema:
```javascript
INSERT INTO checkins (employee_id, client_id, latitude, longitude, distance_from_client, notes, status)
VALUES (?, ?, ?, ?, ?, ?, 'checked_in')
```

**Why this fix is correct:**
Column names must match the database schema exactly. Using incorrect names would either cause errors or silently fail to save data.

---

## Bug 10: Database Export Mismatch

**Location:** `backend/config/database.js:34`

**Problem:**
The database module exported `{ execute }` directly, but routes were importing it as `pool` and calling `pool.execute()`. This mismatch would cause runtime errors.

**Fix:**
Created a pool-like object for compatibility:
```javascript
const pool = {
    execute: execute
};
module.exports = pool;
```

**Why this fix is correct:**
This maintains compatibility with the existing route code while properly exporting the execute function. The routes expect a `pool` object with an `execute` method.

---

## Summary

All bugs have been fixed with proper error handling, security improvements, and code correctness. The application now:
- Properly authenticates users
- Uses correct HTTP status codes
- Prevents SQL injection
- Correctly checks user roles
- Handles null/undefined values safely
- Uses SQLite-compatible SQL
- Follows security best practices
- Uses correct database column names

