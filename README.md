# Unolo Field Force Tracker

A web application for tracking field employee check-ins at client locations. This application allows field employees to check-in at client locations with real-time distance calculation, and managers to track their team's activities with comprehensive reporting.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Node.js, Express.js, SQLite
- **Authentication:** JWT
- **Database:** SQLite (development) - easily migratable to PostgreSQL/MySQL for production

## Quick Start

### 1. Backend Setup

```bash
cd backend
npm run setup    # Installs dependencies and initializes database
cp .env.example .env
npm run dev
```

Backend runs on: `http://localhost:3001`

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on: `http://localhost:5173`

### Test Credentials

| Role     | Email              | Password    |
|----------|-------------------|-------------|
| Manager  | manager@unolo.com | password123 |
| Employee | rahul@unolo.com   | password123 |
| Employee | priya@unolo.com   | password123 |

## Project Structure

```
├── backend/
│   ├── config/          # Database configuration
│   ├── middleware/      # Auth middleware
│   ├── routes/          # API routes
│   ├── scripts/         # Database init scripts
│   └── server.js        # Express app entry
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable components
│   │   ├── pages/       # Page components
│   │   └── utils/       # API helpers
│   └── index.html
└── database/            # SQL schemas (reference only)
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Check-ins
- `GET /api/checkin/clients` - Get assigned clients for the authenticated employee
- `POST /api/checkin` - Create check-in
  - **Request Body:**
    ```json
    {
      "client_id": 1,
      "latitude": 28.4595,
      "longitude": 77.0266,
      "notes": "Optional notes"
    }
    ```
  - **Response:**
    ```json
    {
      "success": true,
      "data": {
        "id": 123,
        "distance_from_client": 0.25,
        "message": "Checked in successfully"
      }
    }
    ```
- `PUT /api/checkin/checkout` - Checkout from current active check-in
- `GET /api/checkin/history` - Get check-in history
  - **Query Parameters:**
    - `start_date` (optional): Filter from date (YYYY-MM-DD)
    - `end_date` (optional): Filter to date (YYYY-MM-DD)
- `GET /api/checkin/active` - Get current active check-in

### Dashboard
- `GET /api/dashboard/stats` - Manager dashboard statistics (requires manager role)
- `GET /api/dashboard/employee` - Employee dashboard statistics

### Reports (Manager Only)
- `GET /api/reports/daily-summary` - Get daily summary report
  - **Query Parameters:**
    - `date` (required): Date in YYYY-MM-DD format
    - `employee_id` (optional): Filter by specific employee
  - **Response:**
    ```json
    {
      "success": true,
      "data": {
        "date": "2024-01-15",
        "team_summary": {
          "total_employees": 3,
          "total_checkins": 12,
          "total_unique_clients": 5,
          "total_hours_worked": 45.5,
          "average_hours_per_employee": 15.17
        },
        "employee_breakdown": [
          {
            "employee_id": 2,
            "employee_name": "Rahul Kumar",
            "employee_email": "rahul@unolo.com",
            "checkins": 5,
            "unique_clients_visited": 3,
            "working_hours": 18.5,
            "clients_visited": ["ABC Corp", "XYZ Ltd", "Tech Solutions"]
          }
        ]
      }
    }
    ```

## Features

### Real-time Distance Calculation (Feature A)
- Automatically calculates distance between employee's current location and client location using the Haversine formula
- Distance is displayed in kilometers (rounded to 2 decimal places)
- Warning shown if employee is more than 500 meters (0.5 km) away from client location
- Distance is stored in the database with each check-in
- Distance displayed in:
  - Check-in form (before submitting)
  - Active check-in card
  - Attendance history table

### Daily Summary Report (Feature B)
- Managers can generate daily summary reports for their team
- Includes:
  - Team-level aggregate statistics (total check-ins, hours worked, clients visited)
  - Per-employee breakdown with detailed metrics
  - Average hours per employee
- Filterable by date and specific employee
- Only accessible by users with manager role
- Handles edge cases: invalid dates, missing data, unauthorized access

## Architecture Decisions

### Database Choice
- **SQLite** for development: No external setup required, file-based, perfect for local development
- **Production Recommendation**: PostgreSQL or MySQL for better concurrency and scalability
- Schema designed to be easily migratable to other SQL databases

### Distance Calculation
- Uses **Haversine formula** for calculating great-circle distance between two geographic coordinates
- Formula accounts for Earth's curvature, providing accurate distance calculations
- Implemented on both frontend (for real-time preview) and backend (for storage)

### Security
- JWT tokens for authentication (24-hour expiry)
- Password hashing using bcrypt
- Role-based authorization (manager vs employee)
- SQL injection prevention via parameterized queries
- Input validation on all endpoints

### Error Handling
- Consistent error response format: `{ success: boolean, message: string }`
- Proper HTTP status codes (400 for bad requests, 401 for unauthorized, 403 for forbidden, 404 for not found, 500 for server errors)
- Frontend error handling with user-friendly messages

## Setup Notes

- The database uses SQLite - no external database setup required
- Run `npm run init-db` in the backend directory to reset the database to initial state
- Ensure `JWT_SECRET` is set in `.env` file (create from `.env.example`)
- Frontend automatically proxies API requests to `http://localhost:3001` (configured in Vite)

## Bug Fixes

All identified bugs have been fixed. See `BUG_FIXES.md` for detailed documentation of:
- Login authentication issues
- SQL injection vulnerabilities
- Incorrect HTTP status codes
- Database compatibility issues
- Security improvements
- And more

## Documentation

- `BUG_FIXES.md` - Detailed documentation of all bugs found and fixed
- `QUESTIONS.md` - Answers to technical and theory questions
- This README - Setup and API documentation

## Development

### Running in Development Mode

**Backend:**
```bash
cd backend
npm run dev  # Uses nodemon for auto-restart
```

**Frontend:**
```bash
cd frontend
npm run dev  # Vite dev server with hot reload
```

### Building for Production

**Frontend:**
```bash
cd frontend
npm run build  # Creates optimized build in dist/
```

**Backend:**
```bash
cd backend
npm start  # Runs production server
```

## Bonus Features (Implemented)

### Input Validation
- Comprehensive input validation middleware for all API endpoints
- Meaningful error messages with detailed validation feedback
- Validates:
  - Daily Summary: date format, date validity, future dates, employee_id
  - Check-in: client_id, latitude/longitude ranges, notes length
  - Login: email format, password length
- Returns structured error responses with multiple validation errors when applicable

### Data Visualization
- Interactive charts on manager dashboard:
  - **Bar Chart**: Check-ins by employee (showing total, active, and completed)
  - **Pie Chart**: Client visits distribution for today
- Charts are responsive and update based on real-time data
- Uses Recharts library for beautiful, interactive visualizations
