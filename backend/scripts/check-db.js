const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database.sqlite');
const db = new Database(dbPath);

console.log('=== DATABASE CHECK ===\n');

// Check users
console.log('USERS:');
const users = db.prepare('SELECT id, name, email, role, manager_id FROM users').all();
users.forEach(user => {
    console.log(`  ${user.id}. ${user.name} (${user.email}) - ${user.role} - Manager ID: ${user.manager_id}`);
});
console.log('');

// Check clients
console.log('CLIENTS:');
const clients = db.prepare('SELECT id, name, address, latitude, longitude FROM clients').all();
clients.forEach(client => {
    console.log(`  ${client.id}. ${client.name} - ${client.address} (${client.latitude}, ${client.longitude})`);
});
console.log('');

// Check employee-client assignments
console.log('EMPLOYEE-CLIENT ASSIGNMENTS:');
const assignments = db.prepare(`
    SELECT ec.id, u.name as employee_name, c.name as client_name 
    FROM employee_clients ec
    JOIN users u ON ec.employee_id = u.id
    JOIN clients c ON ec.client_id = c.id
`).all();
assignments.forEach(assign => {
    console.log(`  ${assign.employee_name} -> ${assign.client_name}`);
});
console.log('');

// Check check-ins
console.log('CHECK-INS:');
const checkins = db.prepare(`
    SELECT ch.id, u.name as employee_name, c.name as client_name, 
           ch.checkin_time, ch.checkout_time, ch.status, ch.distance_from_client
    FROM checkins ch
    JOIN users u ON ch.employee_id = u.id
    JOIN clients c ON ch.client_id = c.id
    ORDER BY ch.checkin_time DESC
    LIMIT 20
`).all();
if (checkins.length === 0) {
    console.log('  No check-ins found');
} else {
    checkins.forEach(checkin => {
        const checkinDate = new Date(checkin.checkin_time).toLocaleDateString();
        const checkoutDate = checkin.checkout_time ? new Date(checkin.checkout_time).toLocaleDateString() : 'Active';
        console.log(`  ${checkin.id}. ${checkin.employee_name} @ ${checkin.client_name}`);
        console.log(`     Check-in: ${checkinDate} ${new Date(checkin.checkin_time).toLocaleTimeString()}`);
        console.log(`     Check-out: ${checkoutDate} ${checkin.checkout_time ? new Date(checkin.checkout_time).toLocaleTimeString() : ''}`);
        console.log(`     Status: ${checkin.status}, Distance: ${checkin.distance_from_client || 'N/A'} km`);
    });
}
console.log('');

// Check today's check-ins specifically
const today = new Date().toISOString().split('T')[0];
console.log(`TODAY'S CHECK-INS (${today}):`);
const todayCheckins = db.prepare(`
    SELECT ch.id, u.name as employee_name, c.name as client_name, 
           ch.checkin_time, ch.status
    FROM checkins ch
    JOIN users u ON ch.employee_id = u.id
    JOIN clients c ON ch.client_id = c.id
    WHERE date(ch.checkin_time) = ?
    ORDER BY ch.checkin_time DESC
`).all(today);
if (todayCheckins.length === 0) {
    console.log('  No check-ins today');
} else {
    todayCheckins.forEach(checkin => {
        console.log(`  ${checkin.employee_name} @ ${checkin.client_name} - ${checkin.status}`);
    });
}
console.log('');

db.close();
console.log('✅ Database check complete!');

