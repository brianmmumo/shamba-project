// api.js - Frontend API Connection
const API_BASE = 'http://localhost:5001/api';

class ShambaAPI {
    // ============ FARMER AUTHENTICATION ============
    
    static async login(phone, pin) {
        try {
            const response = await fetch(`${API_BASE}/farmers/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, pin })
            });
            return await response.json();
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, error: 'Network error. Make sure server is running.' };
        }
    }

    static async register(farmerData) {
        try {
            const response = await fetch(`${API_BASE}/farmers/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(farmerData)
            });
            return await response.json();
        } catch (error) {
            console.error('Register error:', error);
            return { success: false, error: 'Network error. Make sure server is running.' };
        }
    }

    static async getFarmer(id) {
        try {
            const response = await fetch(`${API_BASE}/farmers/${id}`);
            return await response.json();
        } catch (error) {
            console.error('Get farmer error:', error);
            return { success: false, error: 'Network error' };
        }
    }

    static async getAllFarmers() {
        try {
            const response = await fetch(`${API_BASE}/farmers`);
            return await response.json();
        } catch (error) {
            console.error('Get all farmers error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async updateFarmer(id, farmerData) {
        try {
            const response = await fetch(`${API_BASE}/farmers/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(farmerData)
            });
            return await response.json();
        } catch (error) {
            console.error('Update farmer error:', error);
            return { success: false, error: 'Network error' };
        }
    }

    // ============ SCHEDULE MANAGEMENT ============
    
    static async saveSchedule(scheduleData) {
        try {
            const response = await fetch(`${API_BASE}/schedules`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(scheduleData)
            });
            return await response.json();
        } catch (error) {
            console.error('Save schedule error:', error);
            return { success: false, error: 'Network error' };
        }
    }

    static async getFarmerSchedules(farmerId) {
        try {
            const response = await fetch(`${API_BASE}/schedules/farmer/${farmerId}`);
            return await response.json();
        } catch (error) {
            console.error('Get schedules error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async getFarmerStats(farmerId) {
        try {
            const response = await fetch(`${API_BASE}/schedules/farmer/${farmerId}/stats`);
            return await response.json();
        } catch (error) {
            console.error('Get stats error:', error);
            return { success: false, error: 'Network error', data: { total_schedules: 0, total_water_liters: 0, last_schedule: null } };
        }
    }

    // ============ WEATHER DATA ============
    
    static async getWeatherForecast(location, days = 7) {
        try {
            const response = await fetch(`${API_BASE}/weather/forecast/${location}?days=${days}`);
            return await response.json();
        } catch (error) {
            console.error('Get forecast error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async getCurrentWeather(location) {
        try {
            const response = await fetch(`${API_BASE}/weather/current/${location}`);
            return await response.json();
        } catch (error) {
            console.error('Get current weather error:', error);
            return { success: false, error: 'Network error' };
        }
    }

    // ============ REPORTS ============
    
    static async downloadReport(scheduleId) {
        try {
            window.open(`${API_BASE}/reports/download/${scheduleId}`, '_blank');
            return { success: true };
        } catch (error) {
            console.error('Download report error:', error);
            return { success: false, error: 'Network error' };
        }
    }

    // ============ ADMIN METHODS ============
    
    static async getAdminStats() {
        try {
            const response = await fetch(`${API_BASE}/admin/stats`);
            return await response.json();
        } catch (error) {
            console.error('Get admin stats error:', error);
            return { success: false, error: 'Network error', data: { total_farmers: 0, active_farmers: 0, total_schedules: 0, total_water: 0, total_weather_records: 0 } };
        }
    }

    static async getAllSchedulesWithFarmers() {
        try {
            const response = await fetch(`${API_BASE}/admin/schedules/all`);
            return await response.json();
        } catch (error) {
            console.error('Get all schedules error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async getAllWeatherData() {
        try {
            const response = await fetch(`${API_BASE}/admin/weather/all`);
            return await response.json();
        } catch (error) {
            console.error('Get weather data error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async getFarmerWaterSummary() {
        try {
            const response = await fetch(`${API_BASE}/admin/farmers/water-summary`);
            return await response.json();
        } catch (error) {
            console.error('Get water summary error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    static async getCropDistribution() {
        try {
            const response = await fetch(`${API_BASE}/admin/crop-distribution`);
            return await response.json();
        } catch (error) {
            console.error('Get crop distribution error:', error);
            return { success: false, error: 'Network error', data: [] };
        }
    }

    // ============ UTILITY ============
    
    static async testConnection() {
        try {
            const response = await fetch(`${API_BASE}/test-db`);
            return await response.json();
        } catch (error) {
            console.error('Test connection error:', error);
            return { success: false, error: 'Server not running' };
        }
    }
}