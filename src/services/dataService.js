const db = require('../config/database');

class DataService {
    // Get crop production data
    async getCropProduction({ states, crops, years, districts, season }) {
        let query = 'SELECT * FROM crop_production WHERE 1=1';
        const params = [];
        let paramIndex = 1;
        
        if (states && states.length > 0) {
            query += ` AND state_name = ANY($${paramIndex})`;
            params.push(states);
            paramIndex++;
        }
        
        if (crops && crops.length > 0) {
            query += ` AND crop = ANY($${paramIndex})`;
            params.push(crops);
            paramIndex++;
        }
        
        if (years) {
            if (years.start && years.end) {
                query += ` AND crop_year BETWEEN $${paramIndex} AND $${paramIndex + 1}`;
                params.push(years.start, years.end);
                paramIndex += 2;
            }
        }
        
        if (districts && districts.length > 0) {
            query += ` AND district_name = ANY($${paramIndex})`;
            params.push(districts);
            paramIndex++;
        }
        
        if (season) {
            query += ` AND season = $${paramIndex}`;
            params.push(season);
            paramIndex++;
        }
        
        query += ' ORDER BY crop_year DESC, production DESC LIMIT 1000';
        
        const result = await db.query(query, params);
        return result.rows;
    }
    
    // Get rainfall data
    async getRainfallData({ subdivisions, states, years }) {
        let query = 'SELECT rd.* FROM rainfall_data rd';
        const params = [];
        let paramIndex = 1;
        
        // If states provided, join with mapping
        if (states && states.length > 0) {
            query += ` JOIN subdivision_mapping sm ON rd.subdivision = sm.subdivision`;
            query += ` WHERE sm.state_name = ANY($${paramIndex})`;
            params.push(states);
            paramIndex++;
        } else {
            query += ' WHERE 1=1';
        }
        
        if (subdivisions && subdivisions.length > 0) {
            query += ` AND rd.subdivision = ANY($${paramIndex})`;
            params.push(subdivisions);
            paramIndex++;
        }
        
        if (years) {
            if (years.start && years.end) {
                query += ` AND rd.year BETWEEN $${paramIndex} AND $${paramIndex + 1}`;
                params.push(years.start, years.end);
                paramIndex += 2;
            }
        }
        
        query += ' ORDER BY rd.year DESC LIMIT 1000';
        
        const result = await db.query(query, params);
        return result.rows;
    }
    
    // Get top crops by production
    async getTopCrops({ state, limit = 5, year }) {
        let query = `
            SELECT crop, SUM(production) as total_production, AVG(yield) as avg_yield
            FROM crop_production
            WHERE state_name = $1
        `;
        const params = [state];
        
        if (year) {
            query += ' AND crop_year = $2';
            params.push(year);
        }
        
        query += ` GROUP BY crop ORDER BY total_production DESC LIMIT $${params.length + 1}`;
        params.push(limit);
        
        const result = await db.query(query, params);
        return result.rows;
    }
    
    // Get district with highest/lowest production
    async getDistrictByProduction({ state, crop, year, order = 'DESC' }) {
        const query = `
            SELECT district_name, production, area, yield
            FROM crop_production
            WHERE state_name = $1 AND crop = $2 AND crop_year = $3
            AND production IS NOT NULL
            ORDER BY production ${order}
            LIMIT 1
        `;
        
        const result = await db.query(query, [state, crop, year]);
        return result.rows[0];
    }
    
    // Calculate average rainfall
    async getAverageRainfall({ states, years }) {
        let query = `
            SELECT rd.subdivision, AVG(rd.annual) as avg_annual_rainfall, 
                   AVG(rd.jjas) as avg_monsoon_rainfall
            FROM rainfall_data rd
            JOIN subdivision_mapping sm ON rd.subdivision = sm.subdivision
            WHERE sm.state_name = ANY($1)
        `;
        const params = [states];
        
        if (years && years.start && years.end) {
            query += ' AND rd.year BETWEEN $2 AND $3';
            params.push(years.start, years.end);
        }
        
        query += ' GROUP BY rd.subdivision';
        
        const result = await db.query(query, params);
        return result.rows;
    }
    
    // Correlate crop production with rainfall
    async correlateCropAndRainfall({ state, crop, years }) {
        const query = `
            SELECT 
                cp.crop_year as year,
                SUM(cp.production) as total_production,
                AVG(cp.yield) as avg_yield,
                AVG(rd.annual) as avg_rainfall,
                AVG(rd.jjas) as monsoon_rainfall
            FROM crop_production cp
            JOIN subdivision_mapping sm ON cp.state_name = sm.state_name
            JOIN rainfall_data rd ON rd.subdivision = sm.subdivision AND rd.year = cp.crop_year
            WHERE cp.state_name = $1 AND cp.crop = $2
            AND cp.crop_year BETWEEN $3 AND $4
            GROUP BY cp.crop_year
            ORDER BY cp.crop_year
        `;
        
        const result = await db.query(query, [state, crop, years.start, years.end]);
        return result.rows;
    }
}

module.exports = new DataService();