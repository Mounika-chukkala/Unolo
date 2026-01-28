// Input validation middleware

const validateDailySummary = (req, res, next) => {
    const { date, employee_id } = req.query;
    const errors = [];

    // Validate date parameter
    if (!date) {
        errors.push('Date parameter is required (format: YYYY-MM-DD)');
    } else {
        // Check date format
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(date)) {
            errors.push('Invalid date format. Use YYYY-MM-DD (e.g., 2024-01-15)');
        } else {
            // Validate date is a valid date
            const dateObj = new Date(date);
            if (isNaN(dateObj.getTime())) {
                errors.push('Invalid date. Please provide a valid date.');
            } else {
                // Check if date is not in the future
                const today = new Date();
                today.setHours(23, 59, 59, 999);
                if (dateObj > today) {
                    errors.push('Date cannot be in the future.');
                }
            }
        }
    }

    // Validate employee_id if provided
    if (employee_id !== undefined && employee_id !== null && employee_id !== '') {
        const empId = parseInt(employee_id);
        if (isNaN(empId) || empId <= 0) {
            errors.push('Employee ID must be a positive integer.');
        }
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

const validateCheckIn = (req, res, next) => {
    const { client_id, latitude, longitude, notes } = req.body;
    const errors = [];

    // Validate client_id
    if (!client_id) {
        errors.push('Client ID is required');
    } else {
        const clientId = parseInt(client_id);
        if (isNaN(clientId) || clientId <= 0) {
            errors.push('Client ID must be a positive integer');
        }
    }

    // Validate latitude if provided
    if (latitude !== undefined && latitude !== null && latitude !== '') {
        const lat = parseFloat(latitude);
        if (isNaN(lat) || lat < -90 || lat > 90) {
            errors.push('Latitude must be a number between -90 and 90');
        }
    }

    // Validate longitude if provided
    if (longitude !== undefined && longitude !== null && longitude !== '') {
        const lng = parseFloat(longitude);
        if (isNaN(lng) || lng < -180 || lng > 180) {
            errors.push('Longitude must be a number between -180 and 180');
        }
    }

    // Validate notes length if provided
    if (notes !== undefined && notes !== null && notes.length > 1000) {
        errors.push('Notes cannot exceed 1000 characters');
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

const validateLogin = (req, res, next) => {
    const { email, password } = req.body;
    const errors = [];

    if (!email) {
        errors.push('Email is required');
    } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            errors.push('Invalid email format');
        }
        if (email.length > 100) {
            errors.push('Email cannot exceed 100 characters');
        }
    }

    if (!password) {
        errors.push('Password is required');
    } else {
        if (password.length < 6) {
            errors.push('Password must be at least 6 characters long');
        }
        if (password.length > 100) {
            errors.push('Password cannot exceed 100 characters');
        }
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

module.exports = {
    validateDailySummary,
    validateCheckIn,
    validateLogin
};

