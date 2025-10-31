const simpleQueryParser = require('./simpleQueryParser');
const simpleAnswerGenerator = require('./simpleAnswerGenerator');
const dataService = require('./dataService');

class SimpleQueryOrchestrator {
    async processQuestion(question) {
        console.log(`\n Processing: "${question}"`);
        
        try {
            // Step 1: Parse question
            const parsed = simpleQueryParser.parse(question);
            console.log(' Parsed:', JSON.stringify(parsed, null, 2));
            
            // Step 2: Query data
            console.log(' Querying data...');
            const data = await this.queryDataSources(parsed);
            
            // Step 3: Generate answer
            console.log(' Generating answer...');
            const answer = simpleAnswerGenerator.generate(question, data.results, data.sources, parsed);
            
            // Step 4: Save history
            await this.saveQueryHistory(question, answer, data.sources);
            
            return {
                question,
                answer,
                data: data.results,
                sources: data.sources,
                parsed
            };
            
        } catch (error) {
            console.error('Error:', error);
            throw error;
        }
    }
    
    async queryDataSources(parsed) {
        const results = {};
        const sources = [];
        
        const { entities, intent, dataNeeded } = parsed;
        
        // Query agriculture data
        if (dataNeeded.includes('agriculture') || dataNeeded.includes('both')) {
            if (intent === 'top' && entities.states) {
                results.topCrops = [];
                for (const state of entities.states) {
                    const topCrops = await dataService.getTopCrops({
                        state,
                        limit: entities.limit,
                        year: entities.years.end
                    });
                    results.topCrops.push(topCrops);
                }
                sources.push({
                    type: 'agriculture',
                    dataset: 'District-wise Crop Production Statistics',
                    source: 'data.gov.in - Ministry of Agriculture & Farmers Welfare'
                });
            }
            
            if (intent === 'identify' && entities.states && entities.crops) {
                results.districts = {};
                for (const state of entities.states) {
                    for (const crop of entities.crops) {
                        const highest = await dataService.getDistrictByProduction({
                            state, crop,
                            year: entities.years.end,
                            order: 'DESC'
                        });
                        const lowest = await dataService.getDistrictByProduction({
                            state, crop,
                            year: entities.years.end,
                            order: 'ASC'
                        });
                        results.districts[`${state}_${crop}`] = { highest, lowest };
                    }
                }
                sources.push({
                    type: 'agriculture',
                    dataset: 'District-wise Crop Production',
                    source: 'data.gov.in - Agriculture Ministry'
                });
            }
            
            if (intent === 'compare' && entities.states) {
                results.crops = await dataService.getCropProduction({
                    states: entities.states,
                    crops: entities.crops,
                    years: entities.years
                });
                sources.push({
                    type: 'agriculture',
                    dataset: 'Crop Production Statistics',
                    source: 'data.gov.in - Agriculture Ministry'
                });
            }
        }
        
        // Query rainfall data
        if (dataNeeded.includes('rainfall') || dataNeeded.includes('both')) {
            if (entities.states) {
                results.rainfall = await dataService.getRainfallData({
                    states: entities.states,
                    years: entities.years
                });
                results.avgRainfall = await dataService.getAverageRainfall({
                    states: entities.states,
                    years: entities.years
                });
                sources.push({
                    type: 'climate',
                    dataset: 'Rainfall Statistics',
                    source: 'data.gov.in - India Meteorological Department (IMD)'
                });
            }
        }
        
        // Correlation
        if (intent === 'correlate' && entities.states && entities.crops) {
            results.correlation = await dataService.correlateCropAndRainfall({
                state: entities.states[0],
                crop: entities.crops[0],
                years: entities.years
            });
            sources.push({
                type: 'correlation',
                dataset: 'Crop-Climate Correlation',
                source: 'Combined: Agriculture Ministry & IMD'
            });
        }
        
        return { results, sources };
    }
    
    async saveQueryHistory(question, answer, sources) {
        const db = require('../config/database');
        await db.query(
            'INSERT INTO query_history (question, answer, sources) VALUES ($1, $2, $3)',
            [question, answer, JSON.stringify(sources)]
        );
    }
}

module.exports = new SimpleQueryOrchestrator();