require('dotenv').config({ path: '../../.env' });
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { Pool } = require('pg');

// Use absolute paths
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const CROP_CSV = path.join(DATA_DIR, 'crop_production.csv');
const RAINFALL_CSV = path.join(DATA_DIR, 'rainfall_india_1901_2015.csv');

console.log(' Data directory:', DATA_DIR);
console.log(' Crop CSV:', CROP_CSV);
console.log(' Rainfall CSV:', RAINFALL_CSV);

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: 10,
    connectionTimeoutMillis: 5000,
});

async function testConnection() {
    try {
        const result = await pool.query('SELECT NOW()');
        console.log(' Database connection successful');
        console.log('   Connected to:', process.env.DB_NAME);
        return true;
    } catch (error) {
        console.error(' Database connection failed:', error.message);
        return false;
    }
}

async function insertCropBatch(batch) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        for (const data of batch) {
            const query = `
                INSERT INTO crop_production 
                (state_name, district_name, crop_year, season, crop, area, production, yield)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                ON CONFLICT (state_name, district_name, crop_year, season, crop) DO NOTHING
            `;
            
            await client.query(query, [
                data.state_name, data.district_name, data.crop_year,
                data.season, data.crop, data.area, data.production, data.yield
            ]);
        }
        
        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Batch insert error:', err.message);
    } finally {
        client.release();
    }
}

async function importCropData() {
    console.log('\n Importing crop production data...');
    
    if (!fs.existsSync(CROP_CSV)) {
        console.error(` File not found: ${CROP_CSV}`);
        console.error('   Please download from: https://www.kaggle.com/datasets/pyatakov/india-agriculture-crop-production');
        return;
    }
    
    console.log(` Found CSV file`);
    
    let count = 0;
    const batchSize = 500;
    let batch = [];
    let totalRows = 0;
    let skipped = 0;
    let firstRow = true;
    
    return new Promise((resolve, reject) => {
        const stream = fs.createReadStream(CROP_CSV)
            .pipe(csv())
            .on('data', async (row) => {
                totalRows++;
                
                if (firstRow) {
                    console.log('📋 CSV Columns:', Object.keys(row).slice(0, 5).join(', '), '...');
                    firstRow = false;
                }
                
                const data = {
                    state_name: (row['State_Name'] || row['State'] || row['state_name'] || '').trim(),
                    district_name: (row['District_Name'] || row['District'] || row['district_name'] || '').trim(),
                    crop_year: parseInt(row['Crop_Year'] || row['Year'] || row['crop_year']) || null,
                    season: (row['Season'] || row['season'] || '').trim(),
                    crop: (row['Crop'] || row['crop'] || '').trim(),
                    area: parseFloat(row['Area'] || row['area']) || null,
                    production: parseFloat(row['Production'] || row['production']) || null,
                    yield: null
                };
                
                if (data.area && data.production && data.area > 0) {
                    data.yield = data.production / data.area;
                }
                
                if (!data.state_name || !data.district_name || !data.crop_year || !data.crop) {
                    skipped++;
                    return;
                }
                
                batch.push(data);
                
                if (batch.length >= batchSize) {
                    stream.pause();
                    await insertCropBatch(batch);
                    count += batch.length;
                    console.log(`   Imported ${count} / ${totalRows} records (${skipped} skipped)...`);
                    batch = [];
                    stream.resume();
                }
            })
            .on('end', async () => {
                if (batch.length > 0) {
                    await insertCropBatch(batch);
                    count += batch.length;
                }
                console.log(` Total crop records imported: ${count} (${skipped} skipped out of ${totalRows})`);
                resolve();
            })
            .on('error', reject);
    });
}

async function importRainfallData() {
    console.log('\n Importing rainfall data...');
    
    if (!fs.existsSync(RAINFALL_CSV)) {
        console.error(` File not found: ${RAINFALL_CSV}`);
        return;
    }
    
    let count = 0;
    
    return new Promise((resolve, reject) => {
        fs.createReadStream(RAINFALL_CSV)
            .pipe(csv())
            .on('data', async (row) => {
                const query = `
                    INSERT INTO rainfall_data 
                    (subdivision, year, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, annual, jjas)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
                    ON CONFLICT (subdivision, year) DO NOTHING
                `;
                
                try {
                    await pool.query(query, [
                        (row.SUBDIVISION || '').trim(),
                        parseInt(row.YEAR),
                        parseFloat(row.JAN) || null,
                        parseFloat(row.FEB) || null,
                        parseFloat(row.MAR) || null,
                        parseFloat(row.APR) || null,
                        parseFloat(row.MAY) || null,
                        parseFloat(row.JUN) || null,
                        parseFloat(row.JUL) || null,
                        parseFloat(row.AUG) || null,
                        parseFloat(row.SEP) || null,
                        parseFloat(row.OCT) || null,
                        parseFloat(row.NOV) || null,
                        parseFloat(row.DEC) || null,
                        parseFloat(row.ANNUAL) || null,
                        parseFloat(row.JJAS) || null
                    ]);
                    count++;
                    if (count % 500 === 0) {
                        console.log(`   Imported ${count} rainfall records...`);
                    }
                } catch (err) {
                    // Skip errors
                }
            })
            .on('end', () => {
                console.log(` Total rainfall records imported: ${count}`);
                resolve();
            })
            .on('error', reject);
    });
}

async function createSubdivisionMapping() {
    console.log('\n Creating subdivision mapping...');
    
    const mappings = [
        { subdivision: 'Coastal Karnataka', state: 'Karnataka', districts: ['Dakshina Kannada', 'Udupi', 'Uttara Kannada'] },
        { subdivision: 'South Interior Karnataka', state: 'Karnataka', districts: ['Mysuru', 'Mandya', 'Hassan'] },
        { subdivision: 'North Interior Karnataka', state: 'Karnataka', districts: ['Belagavi', 'Bagalkot', 'Vijayapura'] },
        { subdivision: 'Konkan & Goa', state: 'Maharashtra', districts: ['Mumbai', 'Thane'] },
        { subdivision: 'Madhya Maharashtra', state: 'Maharashtra', districts: ['Pune', 'Ahmednagar'] },
        { subdivision: 'Marathwada', state: 'Maharashtra', districts: ['Aurangabad', 'Jalna'] },
        { subdivision: 'Vidarbha', state: 'Maharashtra', districts: ['Nagpur', 'Wardha'] },
    ];
    
    for (const map of mappings) {
        await pool.query(
            'INSERT INTO subdivision_mapping (subdivision, state_name, districts) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
            [map.subdivision, map.state, map.districts]
        );
    }
    
    console.log(' Subdivision mapping created');
}

async function runImports() {
    console.log(' Starting data import process...\n');
    
    const connected = await testConnection();
    if (!connected) {
        process.exit(1);
    }
    
    try {
        await importCropData();
        await importRainfallData();
        await createSubdivisionMapping();
        
        const cropCount = await pool.query('SELECT COUNT(*) FROM crop_production');
        const rainfallCount = await pool.query('SELECT COUNT(*) FROM rainfall_data');
        
        console.log('\n Import Summary:');
        console.log(`    Crop records: ${cropCount.rows[0].count}`);
        console.log(`   Rainfall records: ${rainfallCount.rows[0].count}`);
        console.log('\n Import completed successfully!');
        
        await pool.end();
        process.exit(0);
    } catch (error) {
        console.error('\n Error during import:', error.message);
        await pool.end();
        process.exit(1);
    }
}

runImports();