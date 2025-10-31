class SimpleAnswerGenerator {
    generate(question, data, sources, parsed) {
        const { intent, entities } = parsed;
        
        let answer = '';
        
        switch (intent) {
            case 'top':
                answer = this.generateTopCropsAnswer(data, entities, sources);
                break;
            case 'compare':
                answer = this.generateComparisonAnswer(data, entities, sources);
                break;
            case 'identify':
                answer = this.generateIdentifyAnswer(data, entities, sources);
                break;
            case 'correlate':
                answer = this.generateCorrelationAnswer(data, entities, sources);
                break;
            default:
                answer = this.generateGenericAnswer(data, entities, sources);
        }
        
        return answer;
    }
    
    generateTopCropsAnswer(data, entities, sources) {
        if (!data.topCrops || data.topCrops.length === 0) {
            return 'No crop data available for the specified query.';
        }
        
        let answer = `**Top ${entities.limit} Crops in ${entities.states.join(' and ')}:**\n\n`;
        
        entities.states.forEach((state, idx) => {
            const crops = data.topCrops[idx];
            answer += `**${state}:**\n`;
            crops.forEach((crop, i) => {
                const production = this.formatNumber(crop.total_production);
                answer += `${i + 1}. **${crop.crop}**: ${production} tonnes [Source: Agriculture Ministry]\n`;
            });
            answer += '\n';
        });
        
        answer += this.addSourceCitation(sources);
        return answer;
    }
    
    generateComparisonAnswer(data, entities, sources) {
        let answer = `**Comparison between ${entities.states.join(' and ')}:**\n\n`;
        
        if (data.crops && data.crops.length > 0) {
            const byState = {};
            data.crops.forEach(record => {
                if (!byState[record.state_name]) byState[record.state_name] = [];
                byState[record.state_name].push(record);
            });
            
            Object.keys(byState).forEach(state => {
                const totalProduction = byState[state].reduce((sum, r) => sum + parseFloat(r.production || 0), 0);
                answer += `- **${state}**: ${this.formatNumber(totalProduction)} tonnes total production [Source: Agriculture Ministry]\n`;
            });
        }
        
        if (data.avgRainfall && data.avgRainfall.length > 0) {
            answer += '\n**Average Rainfall:**\n';
            data.avgRainfall.forEach(r => {
                answer += `- **${r.subdivision}**: ${Math.round(r.avg_annual_rainfall)} mm annually [Source: IMD]\n`;
            });
        }
        
        answer += '\n' + this.addSourceCitation(sources);
        return answer;
    }
    
    generateIdentifyAnswer(data, entities, sources) {
        if (!data.districts) {
            return 'No district-level data available for the specified query.';
        }
        
        let answer = `**District Production Analysis:**\n\n`;
        
        Object.keys(data.districts).forEach(key => {
            const [state, crop] = key.split('_');
            const { highest, lowest } = data.districts[key];
            
            if (highest) {
                answer += `**${crop} in ${state}:**\n`;
                answer += `- Highest: **${highest.district_name}** with ${this.formatNumber(highest.production)} tonnes [Source: Agriculture Ministry]\n`;
                if (lowest) {
                    answer += `- Lowest: **${lowest.district_name}** with ${this.formatNumber(lowest.production)} tonnes [Source: Agriculture Ministry]\n`;
                }
                answer += '\n';
            }
        });
        
        answer += this.addSourceCitation(sources);
        return answer;
    }
    
    generateCorrelationAnswer(data, entities, sources) {
        if (!data.correlation || data.correlation.length === 0) {
            return 'Insufficient data to establish correlation between crop production and rainfall.';
        }
        
        let answer = `**Correlation Analysis: ${entities.crops[0]} Production vs Rainfall in ${entities.states[0]}**\n\n`;
        
        answer += '| Year | Production (tonnes) | Rainfall (mm) |\n';
        answer += '|------|---------------------|---------------|\n';
        
        data.correlation.forEach(row => {
            answer += `| ${row.year} | ${this.formatNumber(row.total_production)} | ${Math.round(row.avg_rainfall)} |\n`;
        });
        
        // Simple trend analysis
        const firstYear = data.correlation[0];
        const lastYear = data.correlation[data.correlation.length - 1];
        const prodChange = ((lastYear.total_production - firstYear.total_production) / firstYear.total_production * 100).toFixed(1);
        const rainChange = ((lastYear.avg_rainfall - firstYear.avg_rainfall) / firstYear.avg_rainfall * 100).toFixed(1);
        
        answer += `\n**Trend Summary:**\n`;
        answer += `- Production changed by ${prodChange}% over the period\n`;
        answer += `- Rainfall changed by ${rainChange}% over the period\n`;
        answer += `[Sources: Agriculture Ministry & IMD]\n\n`;
        
        answer += this.addSourceCitation(sources);
        return answer;
    }
    
    generateGenericAnswer(data, entities, sources) {
        return `Based on the available data for ${entities.states.join(', ')}, the query returned ${data.crops?.length || 0} crop production records and ${data.rainfall?.length || 0} rainfall records.\n\n` + this.addSourceCitation(sources);
    }
    
    formatNumber(num) {
        const n = parseFloat(num);
        if (n >= 10000000) return (n / 10000000).toFixed(2) + 'Cr';
        if (n >= 100000) return (n / 100000).toFixed(2) + 'L';
        if (n >= 1000) return (n / 1000).toFixed(2) + 'K';
        return n.toFixed(0);
    }
    
    addSourceCitation(sources) {
        if (!sources || sources.length === 0) return '';
        
        let citation = '**Data Sources:**\n';
        sources.forEach((source, i) => {
            citation += `${i + 1}. ${source.dataset} - ${source.source}\n`;
        });
        return citation;
    }
}

module.exports = new SimpleAnswerGenerator();