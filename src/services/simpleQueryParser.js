class SimpleQueryParser {
    parse(question) {
        const lowerQ = question.toLowerCase();
        
        // Extract states
        const states = this.extractStates(lowerQ);
        
        // Extract crops
        const crops = this.extractCrops(lowerQ);
        
        // Extract years
        const years = this.extractYears(lowerQ);
        
        // Determine intent
        let intent = 'query';
        if (lowerQ.includes('compare')) intent = 'compare';
        if (lowerQ.includes('correlate') || lowerQ.includes('relationship')) intent = 'correlate';
        if (lowerQ.includes('highest') || lowerQ.includes('lowest')) intent = 'identify';
        if (lowerQ.includes('top') || lowerQ.includes('most produced')) intent = 'top';
        
        // Extract limit for "top N"
        const limitMatch = lowerQ.match(/top (\d+)/);
        const limit = limitMatch ? parseInt(limitMatch[1]) : 5;
        
        return {
            intent,
            entities: {
                states,
                crops,
                years,
                limit
            },
            dataNeeded: this.determineDataNeeded(lowerQ, intent)
        };
    }
    
    extractStates(text) {
        const stateList = [
            'Karnataka', 'Maharashtra', 'Punjab', 'Haryana', 
            'Uttar Pradesh', 'Madhya Pradesh', 'Rajasthan',
            'Gujarat', 'Tamil Nadu', 'Andhra Pradesh', 'Telangana',
            'Kerala', 'West Bengal', 'Bihar', 'Odisha'
        ];
        
        return stateList.filter(state => 
            text.toLowerCase().includes(state.toLowerCase())
        );
    }
    
    extractCrops(text) {
        const cropList = [
            'Rice', 'Wheat', 'Maize', 'Sugarcane', 'Cotton',
            'Coconut', 'Arecanut', 'Jowar', 'Bajra', 'Ragi',
            'Groundnut', 'Sunflower', 'Soyabean', 'Gram', 'Tur'
        ];
        
        return cropList.filter(crop => 
            text.toLowerCase().includes(crop.toLowerCase())
        );
    }
    
    extractYears(text) {
        // Extract patterns like "2010 to 2015", "last 5 years", etc.
        const yearRangeMatch = text.match(/(\d{4})\s*(?:to|-)\s*(\d{4})/);
        if (yearRangeMatch) {
            return {
                start: parseInt(yearRangeMatch[1]),
                end: parseInt(yearRangeMatch[2]),
                count: parseInt(yearRangeMatch[2]) - parseInt(yearRangeMatch[1]) + 1
            };
        }
        
        const lastNMatch = text.match(/last (\d+) years?/);
        if (lastNMatch) {
            const count = parseInt(lastNMatch[1]);
            return {
                start: 2015 - count + 1,
                end: 2015,
                count
            };
        }
        
        const singleYearMatch = text.match(/in (\d{4})/);
        if (singleYearMatch) {
            const year = parseInt(singleYearMatch[1]);
            return { start: year, end: year, count: 1 };
        }
        
        // Default: last 5 years
        return { start: 2011, end: 2015, count: 5 };
    }
    
    determineDataNeeded(text, intent) {
        const needsRainfall = text.includes('rainfall') || 
                             text.includes('climate') || 
                             text.includes('correlate');
        const needsAgriculture = text.includes('crop') || 
                                text.includes('production') || 
                                text.includes('yield') ||
                                intent === 'top';
        
        if (needsRainfall && needsAgriculture) return ['both'];
        if (needsRainfall) return ['rainfall'];
        return ['agriculture'];
    }
}

module.exports = new SimpleQueryParser();