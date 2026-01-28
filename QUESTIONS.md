# Questions & Answers

## Technical Questions

### 1. If this app had 10,000 employees checking in simultaneously, what would break first? How would you fix it?

**What would break first:**

1. **Database Connection Pool Exhaustion**: SQLite uses file-based locking and has limited concurrent write capacity. With 10,000 simultaneous check-ins, the database would become a bottleneck, causing:
   - Connection timeouts
   - Lock contention (SQLite uses file-level locking)
   - Slow response times
   - Potential deadlocks

2. **Server Memory/CPU**: The Node.js server handling 10,000 concurrent requests would likely run out of resources, causing:
   - Memory exhaustion
   - CPU saturation
   - Request timeouts
   - Server crashes

3. **SQLite Write Limitations**: SQLite can handle only one writer at a time, so concurrent writes would queue up, causing significant delays.

**How to fix it:**

1. **Database Migration**: 
   - Move from SQLite to PostgreSQL or MySQL which support true concurrent connections
   - Implement connection pooling (e.g., using `pg-pool` for PostgreSQL)
   - Use read replicas for reporting queries

2. **Caching Layer**:
   - Implement Redis for session management and frequently accessed data
   - Cache client assignments and user data

3. **Message Queue**:
   - Use a message queue (RabbitMQ, AWS SQS, or Redis Queue) to handle check-ins asynchronously
   - Workers process check-ins in batches, reducing database load
   - Provides better scalability and fault tolerance

4. **Load Balancing**:
   - Deploy multiple server instances behind a load balancer
   - Distribute traffic across instances

5. **Database Optimization**:
   - Add proper indexes (already present)
   - Use database partitioning for check-ins table by date
   - Implement write-ahead logging (WAL) mode for SQLite if staying with it temporarily

6. **Rate Limiting**:
   - Implement rate limiting per user/IP to prevent abuse
   - Use middleware like `express-rate-limit`

7. **Horizontal Scaling**:
   - Use container orchestration (Kubernetes, Docker Swarm)
   - Auto-scale based on load

---

### 2. The current JWT implementation has a security issue. What is it and how would you improve it?

**Security Issues Identified:**

1. **Password in JWT Token** (Fixed): The password hash was included in the JWT payload, which violates security best practices.

2. **No Token Refresh Mechanism**: Tokens expire after 24 hours with no way to refresh, forcing users to re-login.

3. **No Token Revocation**: Once issued, tokens cannot be revoked until expiration. If a token is compromised, it remains valid for 24 hours.

4. **No Token Rotation**: Same token is used for the entire session duration.

5. **Weak Secret Management**: Using a default secret key if `JWT_SECRET` is not set.

**How to improve it:**

1. **Token Refresh Mechanism**:
   ```javascript
   // Issue short-lived access tokens (15 min) and long-lived refresh tokens (7 days)
   const accessToken = jwt.sign(payload, secret, { expiresIn: '15m' });
   const refreshToken = jwt.sign({ id: user.id }, refreshSecret, { expiresIn: '7d' });
   // Store refresh tokens in database with user_id and expiry
   ```

2. **Token Blacklisting**:
   - Store revoked tokens in Redis with TTL matching token expiry
   - Check blacklist in authentication middleware
   - Allow logout to blacklist current token

3. **Token Rotation**:
   - Issue new refresh token on each refresh
   - Invalidate old refresh token
   - Prevents token reuse attacks

4. **Secure Secret Management**:
   - Use environment variables (already done)
   - Require JWT_SECRET to be set (fail fast if missing)
   - Use strong, randomly generated secrets
   - Rotate secrets periodically

5. **Additional Security Headers**:
   - Use `httpOnly` cookies for refresh tokens (more secure than localStorage)
   - Implement CSRF protection
   - Use `SameSite` cookie attribute

6. **Token Payload Minimization**:
   - Only include necessary data (already fixed - removed password)
   - Don't include sensitive information

7. **Rate Limiting on Auth Endpoints**:
   - Prevent brute force attacks on login
   - Limit token refresh requests

---

### 3. How would you implement offline check-in support? (Employee has no internet, checks in, syncs later)

**Implementation Strategy:**

1. **Local Storage (IndexedDB/WebSQL)**:
   ```javascript
   // Store check-ins locally when offline
   const offlineCheckins = {
     id: generateUUID(),
     client_id: selectedClient,
     latitude: location.latitude,
     longitude: location.longitude,
     notes: notes,
     timestamp: new Date().toISOString(),
     synced: false
   };
   // Save to IndexedDB
   await db.checkins.add(offlineCheckin);
   ```

2. **Service Worker for Offline Detection**:
   ```javascript
   // Register service worker
   if ('serviceWorker' in navigator) {
     navigator.serviceWorker.register('/sw.js');
   }
   
   // Detect online/offline
   window.addEventListener('online', syncPendingCheckins);
   window.addEventListener('offline', showOfflineIndicator);
   ```

3. **Background Sync API**:
   ```javascript
   // In service worker
   self.addEventListener('sync', event => {
     if (event.tag === 'sync-checkins') {
       event.waitUntil(syncCheckins());
     }
   });
   ```

4. **Conflict Resolution**:
   - Use timestamps to determine order
   - Handle cases where check-in was modified on server
   - Show conflicts to user for manual resolution

5. **Data Structure**:
   ```javascript
   // Pending check-ins table structure
   {
     local_id: 'uuid',
     server_id: null, // Set after sync
     employee_id: user.id,
     client_id: number,
     checkin_time: ISOString,
     latitude: number,
     longitude: number,
     notes: string,
     status: 'pending_sync' | 'synced' | 'sync_failed',
     retry_count: number,
     last_sync_attempt: ISOString
   }
   ```

6. **Sync Logic**:
   ```javascript
   async function syncPendingCheckins() {
     const pending = await db.checkins.where('synced').equals(false).toArray();
     
     for (const checkin of pending) {
       try {
         const response = await api.post('/checkin', checkin);
         await db.checkins.update(checkin.local_id, {
           server_id: response.data.id,
           synced: true
         });
       } catch (error) {
         // Increment retry count, mark as failed after max retries
         await db.checkins.update(checkin.local_id, {
           retry_count: checkin.retry_count + 1,
           last_sync_attempt: new Date().toISOString()
         });
       }
     }
   }
   ```

7. **UI Indicators**:
   - Show "Offline" badge when no connection
   - Display count of pending check-ins
   - Show sync status for each pending check-in
   - Allow manual sync trigger

8. **Backend Changes**:
   - Accept `local_id` in check-in request for conflict resolution
   - Return both server ID and local ID in response
   - Handle duplicate check-ins gracefully

---

## Theory/Research Questions

### 4. Explain the difference between SQL and NoSQL databases. For this Field Force Tracker application, which would you recommend and why?

**SQL vs NoSQL:**

**SQL Databases (Relational)**:
- Structured data with fixed schema
- ACID compliance (Atomicity, Consistency, Isolation, Durability)
- Use tables with rows and columns
- Relationships enforced via foreign keys
- Examples: PostgreSQL, MySQL, SQLite

**NoSQL Databases**:
- Flexible schema (schema-less or dynamic schema)
- Various data models: document (MongoDB), key-value (Redis), column-family (Cassandra), graph (Neo4j)
- Generally prioritize performance and scalability over ACID
- Better for horizontal scaling
- Examples: MongoDB, Redis, Cassandra

**Recommendation for Field Force Tracker: SQL (PostgreSQL/MySQL)**

**Reasons:**

1. **Structured Data**: The application has well-defined entities (users, clients, check-ins) with clear relationships. SQL's relational model fits perfectly.

2. **Data Integrity**: ACID properties are crucial for:
   - Financial/attendance records
   - Preventing duplicate check-ins
   - Maintaining referential integrity (employee-clients, check-ins)

3. **Complex Queries**: The application needs:
   - JOINs between users, clients, and check-ins
   - Aggregations (daily summaries, statistics)
   - Date range filtering
   - SQL excels at these operations

4. **Consistency Requirements**: Attendance data must be consistent. SQL's ACID guarantees ensure:
   - Check-ins are atomic
   - No partial updates
   - Consistent reporting

5. **Existing Schema**: The current schema is well-designed with proper relationships and indexes.

6. **Reporting Needs**: Managers need complex reports (daily summaries, team stats) which are easier with SQL.

**When NoSQL might be considered:**
- If we needed to store large amounts of unstructured data (photos, documents)
- If we needed extreme horizontal scaling (millions of concurrent users)
- If schema changes were very frequent

**Conclusion**: SQL (specifically PostgreSQL for production, SQLite for development) is the right choice for this application due to its structured nature, integrity requirements, and complex query needs.

---

### 5. What is the difference between authentication and authorization? Identify where each is implemented in this codebase.

**Authentication vs Authorization:**

**Authentication**: Verifying WHO the user is (identity verification)
- "Are you who you claim to be?"
- Examples: Login, password verification, JWT token validation

**Authorization**: Verifying WHAT the user can do (permission checking)
- "Are you allowed to perform this action?"
- Examples: Role-based access, permission checks

**Implementation in Codebase:**

**Authentication:**

1. **Login Endpoint** (`backend/routes/auth.js:9-56`):
   ```javascript
   router.post('/login', async (req, res) => {
     // Verifies email and password
     const isValidPassword = await bcrypt.compare(password, user.password);
     // Issues JWT token upon successful authentication
     const token = jwt.sign({ id: user.id, ... }, JWT_SECRET);
   });
   ```

2. **JWT Token Verification** (`backend/middleware/auth.js:5-20`):
   ```javascript
   const authenticateToken = (req, res, next) => {
     // Verifies JWT token to authenticate the user
     jwt.verify(token, JWT_SECRET, (err, user) => {
       if (err) return res.status(403).json({ message: 'Invalid token' });
       req.user = user; // Attach user to request
       next();
     });
   };
   ```

3. **Token Interceptor** (`frontend/src/utils/api.js:11-17`):
   ```javascript
   api.interceptors.request.use((config) => {
     const token = localStorage.getItem('token');
     if (token) {
       config.headers.Authorization = `Bearer ${token}`;
     }
     return config;
   });
   ```

**Authorization:**

1. **Manager-Only Endpoints** (`backend/middleware/auth.js:22-27`):
   ```javascript
   const requireManager = (req, res, next) => {
     // Checks if authenticated user has 'manager' role
     if (req.user.role !== 'manager') {
       return res.status(403).json({ message: 'Manager access required' });
     }
     next();
   };
   ```

2. **Manager Dashboard** (`backend/routes/dashboard.js:8`):
   ```javascript
   router.get('/stats', authenticateToken, requireManager, async (req, res) => {
     // Only managers can access team statistics
   });
   ```

3. **Daily Summary Report** (`backend/routes/reports.js:10`):
   ```javascript
   router.get('/daily-summary', authenticateToken, requireManager, async (req, res) => {
     // Only managers can view reports
   });
   ```

4. **Employee-Client Assignment Check** (`backend/routes/checkin.js:34-40`):
   ```javascript
   // Checks if employee is authorized to check in at this client
   const [assignments] = await pool.execute(
     'SELECT * FROM employee_clients WHERE employee_id = ? AND client_id = ?',
     [req.user.id, client_id]
   );
   if (assignments.length === 0) {
     return res.status(403).json({ message: 'Not assigned to this client' });
   }
   ```

5. **Frontend Role-Based UI** (`frontend/src/pages/Dashboard.jsx:15`):
   ```javascript
   // Shows different dashboard based on user role
   const endpoint = user.role === 'manager' ? '/dashboard/stats' : '/dashboard/employee';
   ```

**Summary:**
- **Authentication**: Login endpoint, JWT verification middleware, token attachment in requests
- **Authorization**: `requireManager` middleware, employee-client assignment checks, role-based UI rendering

---

### 6. Explain what a race condition is. Can you identify any potential race conditions in this codebase? How would you prevent them?

**Race Condition Definition:**

A race condition occurs when the outcome of a program depends on the relative timing of events, particularly when multiple processes/threads access shared resources concurrently. The "race" refers to multiple operations racing to complete, and the result depends on which finishes first.

**Example:**
Two users trying to book the last hotel room simultaneously - both might succeed if checks happen before either booking is saved.

**Potential Race Conditions in This Codebase:**

1. **Multiple Active Check-ins** (`backend/routes/checkin.js:44-54`):
   ```javascript
   // Race condition: Two check-in requests arrive simultaneously
   // Both pass the "no active check-in" check before either is inserted
   const [activeCheckins] = await pool.execute(
     'SELECT * FROM checkins WHERE employee_id = ? AND status = "checked_in"',
     [req.user.id]
   );
   if (activeCheckins.length > 0) { /* ... */ }
   // Time gap here - another request could pass the check
   await pool.execute('INSERT INTO checkins ...');
   ```

2. **Checkout Race Condition** (`backend/routes/checkin.js:78-90`):
   ```javascript
   // If checkout is called twice simultaneously, both might succeed
   const [activeCheckins] = await pool.execute(/* ... */);
   // Time gap
   await pool.execute('UPDATE checkins SET status = "checked_out" ...');
   ```

3. **Concurrent Check-in Updates**: Multiple managers viewing/updating the same employee's data simultaneously.

**How to Prevent Them:**

1. **Database Transactions with Locking**:
   ```javascript
   // Use SQLite's transaction with exclusive lock
   db.transaction(() => {
     const active = db.prepare('SELECT * FROM checkins WHERE employee_id = ? AND status = ?')
       .get(req.user.id, 'checked_in');
     if (!active) {
       db.prepare('INSERT INTO checkins ...').run(...);
     }
   })();
   ```

2. **Unique Constraints**:
   ```sql
   -- Add unique constraint to prevent multiple active check-ins
   CREATE UNIQUE INDEX idx_active_checkin 
   ON checkins(employee_id) 
   WHERE status = 'checked_in';
   ```

3. **Optimistic Locking**:
   ```javascript
   // Add version column to checkins table
   // Check version before update
   const result = await pool.execute(
     'UPDATE checkins SET status = ?, version = version + 1 WHERE id = ? AND version = ?',
     ['checked_out', checkinId, currentVersion]
   );
   if (result.affectedRows === 0) {
     // Version mismatch - someone else updated it
     throw new Error('Check-in was modified by another process');
   }
   ```

4. **Pessimistic Locking (Row-Level)**:
   ```javascript
   // Lock the row for update
   const [checkin] = await pool.execute(
     'SELECT * FROM checkins WHERE employee_id = ? AND status = ? FOR UPDATE',
     [req.user.id, 'checked_in']
   );
   // Row is locked until transaction commits
   ```

5. **Application-Level Locking (Redis/Mutex)**:
   ```javascript
   // Use Redis to create distributed lock
   const lockKey = `checkin:${req.user.id}`;
   const lock = await redis.set(lockKey, 'locked', 'EX', 5, 'NX');
   if (!lock) {
     return res.status(409).json({ message: 'Check-in in progress' });
   }
   try {
     // Perform check-in
   } finally {
     await redis.del(lockKey);
   }
   ```

6. **Idempotency Keys**:
   ```javascript
   // Client sends unique idempotency key with request
   // Server checks if key was already processed
   const idempotencyKey = req.headers['idempotency-key'];
   if (await isProcessed(idempotencyKey)) {
     return res.json({ message: 'Already processed' });
   }
   // Process and mark as processed
   ```

**Recommended Solution for This App:**

For SQLite (current setup):
1. Add unique constraint on `(employee_id, status)` where `status = 'checked_in'`
2. Use transactions with proper error handling
3. Catch unique constraint violations and return appropriate error

For production (PostgreSQL/MySQL):
1. Use row-level locking (`SELECT ... FOR UPDATE`)
2. Implement optimistic locking with version columns
3. Use database transactions properly

**Code Fix Example:**
```javascript
// Wrap in transaction
await pool.execute('BEGIN TRANSACTION');
try {
  const [active] = await pool.execute(
    'SELECT * FROM checkins WHERE employee_id = ? AND status = ?',
    [req.user.id, 'checked_in']
  );
  if (active.length > 0) {
    throw new Error('Active check-in exists');
  }
  await pool.execute('INSERT INTO checkins ...');
  await pool.execute('COMMIT');
} catch (error) {
  await pool.execute('ROLLBACK');
  throw error;
}
```

