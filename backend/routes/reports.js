const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireManager } = require('../middleware/auth');
const { validateDailySummary } = require('../middleware/validation');

const router = express.Router();

// Get daily summary report for managers
router.get('/daily-summary', authenticateToken, requireManager, validateDailySummary, async (req, res) => {
    try {
        const { date, employee_id } = req.query;

        // Build query for employee breakdown
        let employeeQuery = `
            SELECT 
                u.id as employee_id,
                u.name as employee_name,
                u.email as employee_email,
                COUNT(DISTINCT ch.id) as total_checkins,
                COUNT(DISTINCT ch.client_id) as unique_clients_visited,
                SUM(CASE 
                    WHEN ch.checkout_time IS NOT NULL 
                    THEN (julianday(ch.checkout_time) - julianday(ch.checkin_time)) * 24 
                    ELSE 0 
                END) as total_hours_worked,
                GROUP_CONCAT(DISTINCT c.name) as clients_visited
            FROM users u
            LEFT JOIN checkins ch ON u.id = ch.employee_id 
                AND date(ch.checkin_time) = ?
            LEFT JOIN clients c ON ch.client_id = c.id
            WHERE u.manager_id = ?
        `;

        const queryParams = [date, req.user.id];

        // Filter by specific employee if provided
        if (employee_id) {
            employeeQuery += ' AND u.id = ?';
            queryParams.push(employee_id);
        }

        employeeQuery += ' GROUP BY u.id, u.name, u.email ORDER BY u.name';

        const [employeeStats] = await pool.execute(employeeQuery, queryParams);

        // Calculate team-level aggregates
        const teamStats = {
            total_employees: employeeStats.length,
            total_checkins: employeeStats.reduce((sum, emp) => sum + (emp.total_checkins || 0), 0),
            total_unique_clients: new Set(
                employeeStats
                    .filter(emp => emp.clients_visited)
                    .flatMap(emp => emp.clients_visited.split(','))
            ).size,
            total_hours_worked: employeeStats.reduce((sum, emp) => sum + (parseFloat(emp.total_hours_worked) || 0), 0),
            average_hours_per_employee: employeeStats.length > 0
                ? employeeStats.reduce((sum, emp) => sum + (parseFloat(emp.total_hours_worked) || 0), 0) / employeeStats.length
                : 0
        };

        // Round hours to 2 decimal places
        teamStats.total_hours_worked = Math.round(teamStats.total_hours_worked * 100) / 100;
        teamStats.average_hours_per_employee = Math.round(teamStats.average_hours_per_employee * 100) / 100;

        // Format employee stats
        const formattedEmployeeStats = employeeStats.map(emp => ({
            employee_id: emp.employee_id,
            employee_name: emp.employee_name,
            employee_email: emp.employee_email,
            checkins: emp.total_checkins || 0,
            unique_clients_visited: emp.unique_clients_visited || 0,
            working_hours: Math.round((parseFloat(emp.total_hours_worked) || 0) * 100) / 100,
            clients_visited: emp.clients_visited ? emp.clients_visited.split(',') : []
        }));

        res.json({
            success: true,
            data: {
                date: date,
                team_summary: teamStats,
                employee_breakdown: formattedEmployeeStats
            }
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate daily summary report',
            error: error.message 
        });
    }
});

module.exports = router;

