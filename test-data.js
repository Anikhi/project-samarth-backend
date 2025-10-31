require('dotenv').config();
const dataService = require('./src/services/dataService');

async function testDataAccess() {
    console.log(' Testing data access...\n');
    
    try {
        // Test 1: Get top crops in Karnataka
        console.log('Test 1: Top 5 crops in Karnataka (2015)');
        const topCrops = await dataService.getTopCrops({
            state: 'Karnataka',
            limit: 5,
            year: 2015
        });
        console.log(topCrops);
        
        // Test 2: Get rainfall data for Karnataka
        console.log('\nTest 2: Average rainfall in Karnataka');
        const rainfall = await dataService.getAverageRainfall({
            states: ['Karnataka'],
            years: { start: 2010, end: 2015 }
        });
        console.log(rainfall);
        
        // Test 3: Compare states
        console.log('\nTest 3: Crop production comparison');
        const comparison = await dataService.getCropProduction({
            states: ['Karnataka', 'Maharashtra'],
            crops: ['Rice'],
            years: { start: 2014, end: 2015 }
        });
        console.log(`Found ${comparison.length} records`);
        
        console.log('\n All tests passed!');
        process.exit(0);
        
    } catch (error) {
        console.error(' Test failed:', error.message);
        process.exit(1);
    }
}

testDataAccess();