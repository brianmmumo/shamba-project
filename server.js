// server.js - Backend Server
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const app = express();
const PORT = 5001;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files from current directory
app.use(express.static(__dirname));

// Database connection
const dbPath = path.join(__dirname, 'shamba.db');
let db;

// Initialize database
function initDatabase() {
    db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
            console.error('❌ Database error:', err.message);
        } else {
            console.log('✅ Connected to database');
            createTables();
        }
    });
}

// Create tables
function createTables() {
    // Farmers table
    db.run(`CREATE TABLE IF NOT EXISTS farmers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        pin TEXT NOT NULL,
        location TEXT,
        farm_size REAL,
        crop_type TEXT,
        soil_type TEXT,
        registered_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME,
        status TEXT DEFAULT 'active'
    )`);

    // Irrigation schedules table
    db.run(`CREATE TABLE IF NOT EXISTS irrigation_schedules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        farmer_id INTEGER NOT NULL,
        schedule_date DATE NOT NULL,
        crop_type TEXT,
        growth_stage TEXT,
        soil_type TEXT,
        farm_size REAL,
        location TEXT,
        water_amount_liters REAL,
        duration_minutes INTEGER,
        irrigation_time TEXT,
        weather_condition TEXT,
        temperature REAL,
        humidity REAL,
        status TEXT DEFAULT 'generated',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (farmer_id) REFERENCES farmers(id)
    )`);

    // Weather data table
    db.run(`CREATE TABLE IF NOT EXISTS weather_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        location TEXT NOT NULL,
        forecast_date DATE NOT NULL,
        temperature_avg REAL,
        temperature_min REAL,
        temperature_max REAL,
        rainfall REAL,
        humidity REAL,
        wind_speed REAL,
        weather_condition TEXT,
        UNIQUE(location, forecast_date)
    )`);

    // Insert sample weather data if not exists
    db.get("SELECT COUNT(*) as count FROM weather_data", (err, row) => {
        if (!err && row && row.count === 0) {
            insertSampleWeatherData();
        }
    });

    // Insert sample farmer if not exists
    db.get("SELECT COUNT(*) as count FROM farmers", (err, row) => {
        if (!err && row && row.count === 0) {
            insertSampleFarmer();
        }
    });

    console.log('✅ Database tables ready');
}

// Insert sample weather data
function insertSampleWeatherData() {
    const locations = ['Central', 'Kangari', 'Kiriaini', 'Makutano', 'Kiharu', 'Kandara'];
    const startDate = new Date();
    
    locations.forEach(location => {
        for (let i = 0; i < 30; i++) {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const tempAvg = Math.round(20 + Math.random() * 8);
            const rainfall = Math.round(Math.random() * 15 * 10) / 10;
            
            db.run(`INSERT OR IGNORE INTO weather_data (location, forecast_date, temperature_avg, rainfall, humidity, weather_condition)
                    VALUES (?, ?, ?, ?, ?, ?)`,
                [location, dateStr, tempAvg, rainfall, Math.round(50 + Math.random() * 35), 
                 rainfall > 5 ? 'Rainy' : (rainfall > 2 ? 'Cloudy' : 'Sunny')]);
        }
    });
    console.log('✅ Sample weather data inserted');
}

// Insert sample farmer
function insertSampleFarmer() {
    db.run(`INSERT INTO farmers (full_name, phone, pin, location, farm_size, crop_type, soil_type, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['John Mwangi', '0712345678', '1234', 'Central', 2.5, 'maize', 'loam', 'active']);
    console.log('✅ Sample farmer created (Phone: 0712345678, PIN: 1234)');
}

// Helper functions
function runQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ id: this.lastID });
        });
    });
}

function getQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function allQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

// ============ FARMER ROUTES ============

app.get('/api/farmers', async (req, res) => {
    try {
        const farmers = await allQuery('SELECT * FROM farmers ORDER BY registered_date DESC');
        res.json({ success: true, data: farmers });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/farmers/:id', async (req, res) => {
    try {
        const farmer = await getQuery('SELECT * FROM farmers WHERE id = ?', [req.params.id]);
        if (farmer) {
            res.json({ success: true, data: farmer });
        } else {
            res.status(404).json({ success: false, error: 'Farmer not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/farmers/login', async (req, res) => {
    const { phone, pin } = req.body;
    try {
        const farmer = await getQuery(
            'SELECT * FROM farmers WHERE phone = ? AND pin = ? AND status = "active"',
            [phone, pin]
        );
        
        if (farmer) {
            await runQuery('UPDATE farmers SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [farmer.id]);
            res.json({ success: true, data: farmer });
        } else {
            res.status(401).json({ success: false, error: 'Invalid phone number or PIN' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/farmers/register', async (req, res) => {
    const { full_name, phone, pin, location, farm_size, crop_type, soil_type } = req.body;
    
    try {
        const existing = await getQuery('SELECT * FROM farmers WHERE phone = ?', [phone]);
        if (existing) {
            return res.status(400).json({ success: false, error: 'Phone number already registered' });
        }
        
        const result = await runQuery(
            `INSERT INTO farmers (full_name, phone, pin, location, farm_size, crop_type, soil_type, registered_date, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 'active')`,
            [full_name, phone, pin, location, farm_size, crop_type, soil_type]
        );
        
        const newFarmer = await getQuery('SELECT * FROM farmers WHERE id = ?', [result.id]);
        res.json({ success: true, data: newFarmer });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/farmers/:id', async (req, res) => {
    const { full_name, phone, location, farm_size, crop_type, soil_type } = req.body;
    
    try {
        await runQuery(
            `UPDATE farmers SET full_name = ?, phone = ?, location = ?, farm_size = ?, crop_type = ?, soil_type = ? WHERE id = ?`,
            [full_name, phone, location, farm_size, crop_type, soil_type, req.params.id]
        );
        
        const updatedFarmer = await getQuery('SELECT * FROM farmers WHERE id = ?', [req.params.id]);
        res.json({ success: true, data: updatedFarmer });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ SCHEDULE ROUTES ============

app.get('/api/schedules/farmer/:farmerId/stats', async (req, res) => {
    try {
        const stats = await getQuery(
            `SELECT 
                COUNT(*) as total_schedules, 
                COALESCE(SUM(water_amount_liters), 0) as total_water_liters, 
                MAX(schedule_date) as last_schedule
             FROM irrigation_schedules WHERE farmer_id = ?`,
            [req.params.farmerId]
        );
        res.json({ success: true, data: stats });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/schedules/farmer/:farmerId', async (req, res) => {
    try {
        const schedules = await allQuery(
            `SELECT * FROM irrigation_schedules WHERE farmer_id = ? ORDER BY schedule_date DESC`,
            [req.params.farmerId]
        );
        res.json({ success: true, data: schedules });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/schedules', async (req, res) => {
    const { farmer_id, schedule_date, crop_type, growth_stage, soil_type, farm_size, location,
            water_amount_liters, duration_minutes, irrigation_time, weather_condition, temperature, humidity } = req.body;
    
    try {
        const result = await runQuery(
            `INSERT INTO irrigation_schedules (farmer_id, schedule_date, crop_type, growth_stage, soil_type, farm_size, location,
             water_amount_liters, duration_minutes, irrigation_time, weather_condition, temperature, humidity, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'generated', CURRENT_TIMESTAMP)`,
            [farmer_id, schedule_date, crop_type, growth_stage, soil_type, farm_size, location,
             water_amount_liters, duration_minutes, irrigation_time, weather_condition, temperature, humidity]
        );
        
        const newSchedule = await getQuery('SELECT * FROM irrigation_schedules WHERE id = ?', [result.id]);
        res.json({ success: true, data: newSchedule });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ WEATHER ROUTES ============

app.get('/api/weather/forecast/:location', async (req, res) => {
    const location = req.params.location;
    const days = req.query.days || 7;
    
    try {
        const forecast = await allQuery(
            `SELECT * FROM weather_data WHERE location = ? AND forecast_date >= DATE('now') ORDER BY forecast_date LIMIT ?`,
            [location, days]
        );
        res.json({ success: true, data: forecast });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/weather/current/:location', async (req, res) => {
    const location = req.params.location;
    
    try {
        const current = await getQuery(
            `SELECT * FROM weather_data WHERE location = ? AND forecast_date = DATE('now')`,
            [location]
        );
        res.json({ success: true, data: current || null });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ REPORT ROUTES ============

app.get('/api/reports/download/:scheduleId', async (req, res) => {
    const scheduleId = req.params.scheduleId;
    
    try {
        const schedule = await getQuery('SELECT * FROM irrigation_schedules WHERE id = ?', [scheduleId]);
        if (!schedule) {
            return res.status(404).json({ success: false, error: 'Schedule not found' });
        }
        
        const farmer = await getQuery('SELECT * FROM farmers WHERE id = ?', [schedule.farmer_id]);
        if (!farmer) {
            return res.status(404).json({ success: false, error: 'Farmer not found' });
        }
        
        const weeklySchedules = await allQuery(
            `SELECT * FROM irrigation_schedules WHERE farmer_id = ? AND schedule_date >= date(?, '-7 days') ORDER BY schedule_date`,
            [farmer.id, schedule.schedule_date]
        );
        
        const totalWater = weeklySchedules.reduce((sum, s) => sum + (s.water_amount_liters || 0), 0);
        const irrigationDays = weeklySchedules.filter(s => (s.water_amount_liters || 0) > 0).length;
        
        let scheduleRows = '';
        weeklySchedules.forEach(s => {
            scheduleRows += `
                <tr>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.schedule_date}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.weather_condition || 'Sunny'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.temperature || '--'}°C</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${(s.water_amount_liters || 0).toLocaleString()} L</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.irrigation_time || '06:00'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.duration_minutes || 0} min</td>
                    <td style="padding: 10px; border-bottom: 1px solid #ddd; color: ${(s.water_amount_liters || 0) > 0 ? '#dc2626' : '#2e7d32'}; font-weight: bold;">
                        ${(s.water_amount_liters || 0) > 0 ? '💧 Water Needed' : '✅ No Water'}
                    </td>
                </tr>
            `;
        });
        
        const html = `<!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Irrigation Report - ${farmer.full_name}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; max-width: 1000px; margin: 0 auto; }
                h1 { color: #2e7d32; text-align: center; border-bottom: 3px solid #2e7d32; padding-bottom: 15px; }
                .farmer-info { background: #f0fdf4; padding: 20px; border-radius: 15px; margin: 20px 0; border-left: 4px solid #2e7d32; }
                .summary { background: #e8f5e9; padding: 20px; border-radius: 15px; margin: 20px 0; display: flex; justify-content: space-around; flex-wrap: wrap; gap: 15px; }
                .summary-item { text-align: center; }
                .summary-value { font-size: 24px; font-weight: bold; color: #2e7d32; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th { background: #2e7d32; color: white; padding: 12px; text-align: left; }
                td { padding: 10px; border-bottom: 1px solid #ddd; }
                .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 12px; }
            </style>
        </head>
        <body>
            <h1>🌱 Shamba Irrigation Scheduler - Irrigation Report</h1>
            <div class="farmer-info">
                <h3>Farmer Information</h3>
                <p><strong>Name:</strong> ${farmer.full_name}</p>
                <p><strong>Phone:</strong> ${farmer.phone}</p>
                <p><strong>Location:</strong> ${farmer.location}</p>
                <p><strong>Farm Size:</strong> ${farmer.farm_size} acres</p>
                <p><strong>Crop:</strong> ${farmer.crop_type} | <strong>Soil:</strong> ${farmer.soil_type}</p>
                <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
            </div>
            <div class="summary">
                <div class="summary-item"><div class="summary-value">${totalWater.toLocaleString()} L</div><div>Total Water Required</div></div>
                <div class="summary-item"><div class="summary-value">${irrigationDays} days</div><div>Irrigation Days (out of 7)</div></div>
            </div>
            <h3>📅 7-Day Irrigation Schedule</h3>
            <table>
                <thead><tr><th>Date</th><th>Weather</th><th>Temp</th><th>Water Needed</th><th>Time</th><th>Duration</th><th>Status</th></tr></thead>
                <tbody>${scheduleRows}</tbody>
            </table>
            <div class="footer">
                <p>Powered by Kenya Meteorological Department Weather Data & FAO-56 Calculations</p>
                <p>© 2024 Shamba Irrigation Scheduler | Murang'a County</p>
            </div>
        </body>
        </html>`;
        
        res.setHeader('Content-Type', 'text/html');
        res.setHeader('Content-Disposition', `attachment; filename="irrigation_report_${farmer.full_name.replace(/\s/g, '_')}_${schedule.schedule_date}.html"`);
        res.send(html);
        
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ ADMIN ROUTES ============

app.get('/api/admin/stats', async (req, res) => {
    try {
        const farmers = await allQuery('SELECT COUNT(*) as total, SUM(CASE WHEN status = "active" THEN 1 ELSE 0 END) as active FROM farmers');
        const schedules = await allQuery('SELECT COUNT(*) as total, COALESCE(SUM(water_amount_liters), 0) as total_water FROM irrigation_schedules');
        const weather = await allQuery('SELECT COUNT(*) as total FROM weather_data');
        
        res.json({ 
            success: true, 
            data: {
                total_farmers: farmers[0]?.total || 0,
                active_farmers: farmers[0]?.active || 0,
                total_schedules: schedules[0]?.total || 0,
                total_water: schedules[0]?.total_water || 0,
                total_weather_records: weather[0]?.total || 0
            }
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/admin/schedules/all', async (req, res) => {
    try {
        const schedules = await allQuery(`
            SELECT s.*, f.full_name as farmer_name, f.phone as farmer_phone
            FROM irrigation_schedules s
            LEFT JOIN farmers f ON s.farmer_id = f.id
            ORDER BY s.schedule_date DESC
        `);
        res.json({ success: true, data: schedules });
    } catch (err) {
        console.error('Schedules error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/admin/weather/all', async (req, res) => {
    try {
        const weather = await allQuery('SELECT * FROM weather_data ORDER BY forecast_date DESC');
        res.json({ success: true, data: weather });
    } catch (err) {
        console.error('Weather error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/admin/farmers/water-summary', async (req, res) => {
    try {
        const summary = await allQuery(`
            SELECT 
                f.id,
                f.full_name,
                f.phone,
                f.location,
                f.farm_size,
                f.crop_type,
                COUNT(s.id) as schedule_count,
                COALESCE(SUM(s.water_amount_liters), 0) as total_water
            FROM farmers f
            LEFT JOIN irrigation_schedules s ON f.id = s.farmer_id
            GROUP BY f.id
            ORDER BY total_water DESC
        `);
        res.json({ success: true, data: summary });
    } catch (err) {
        console.error('Water summary error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/admin/crop-distribution', async (req, res) => {
    try {
        const distribution = await allQuery(`
            SELECT crop_type, COUNT(*) as count
            FROM farmers
            WHERE crop_type IS NOT NULL AND crop_type != ''
            GROUP BY crop_type
        `);
        res.json({ success: true, data: distribution });
    } catch (err) {
        console.error('Crop distribution error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ TEST ROUTE ============

app.get('/api/test-db', async (req, res) => {
    try {
        const farmers = await getQuery('SELECT COUNT(*) as count FROM farmers');
        res.json({ success: true, data: farmers });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============ ROOT ENDPOINT ============

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ============ START SERVER ============

initDatabase();

app.listen(PORT, () => {
    console.log('');
    console.log('========================================');
    console.log('🌱 SHAMBA IRRIGATION SCHEDULER');
    console.log('========================================');
    console.log(`🚀 Server: http://localhost:${PORT}`);
    console.log(`📡 API: http://localhost:${PORT}/api`);
    console.log(`👑 Admin Panel: http://localhost:${PORT}/admin.html`);
    console.log(`📁 Database: shamba.db`);
    console.log('');
    console.log('Available API Endpoints:');
    console.log('  - POST /api/farmers/login');
    console.log('  - POST /api/farmers/register');
    console.log('  - GET  /api/farmers/:id');
    console.log('  - PUT  /api/farmers/:id');
    console.log('  - GET  /api/schedules/farmer/:farmerId');
    console.log('  - GET  /api/schedules/farmer/:farmerId/stats');
    console.log('  - POST /api/schedules');
    console.log('  - GET  /api/weather/forecast/:location');
    console.log('  - GET  /api/weather/current/:location');
    console.log('  - GET  /api/reports/download/:scheduleId');
    console.log('  - GET  /api/admin/stats');
    console.log('  - GET  /api/admin/schedules/all');
    console.log('  - GET  /api/admin/weather/all');
    console.log('  - GET  /api/admin/farmers/water-summary');
    console.log('  - GET  /api/admin/crop-distribution');
    console.log('========================================');
    console.log('');
    console.log('📝 Sample Login:');
    console.log('   Phone: 0712345678');
    console.log('   PIN: 1234');
    console.log('');
});