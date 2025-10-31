-- States and Districts Master Data
CREATE TABLE states (
    id SERIAL PRIMARY KEY,
    state_name VARCHAR(100) UNIQUE NOT NULL,
    state_code VARCHAR(10)
);

CREATE TABLE districts (
    id SERIAL PRIMARY KEY,
    district_name VARCHAR(100) NOT NULL,
    state_id INTEGER REFERENCES states(id),
    met_subdivision VARCHAR(100),  -- For mapping to rainfall data
    UNIQUE(district_name, state_id)
);

-- Crop Production Data
CREATE TABLE crop_production (
    id SERIAL PRIMARY KEY,
    state_name VARCHAR(100),
    district_name VARCHAR(100),
    crop_year INTEGER,
    season VARCHAR(50),
    crop VARCHAR(100),
    area NUMERIC,  -- in hectares
    production NUMERIC,  -- in tonnes
    yield NUMERIC,  -- calculated
    CONSTRAINT crop_prod_unique UNIQUE(state_name, district_name, crop_year, season, crop)
);

-- Rainfall Data
CREATE TABLE rainfall_data (
    id SERIAL PRIMARY KEY,
    subdivision VARCHAR(100),
    year INTEGER,
    jan NUMERIC,
    feb NUMERIC,
    mar NUMERIC,
    apr NUMERIC,
    may NUMERIC,
    jun NUMERIC,
    jul NUMERIC,
    aug NUMERIC,
    sep NUMERIC,
    oct NUMERIC,
    nov NUMERIC,
    dec NUMERIC,
    annual NUMERIC,
    jjas NUMERIC,  -- Monsoon season (Jun-Jul-Aug-Sep)
    CONSTRAINT rainfall_unique UNIQUE(subdivision, year)
);

-- Met Subdivision to State/District Mapping
CREATE TABLE subdivision_mapping (
    id SERIAL PRIMARY KEY,
    subdivision VARCHAR(100),
    state_name VARCHAR(100),
    districts TEXT[]  -- Array of district names in this subdivision
);

-- Query History for Citations
CREATE TABLE query_history (
    id SERIAL PRIMARY KEY,
    question TEXT,
    answer TEXT,
    sources JSONB,  -- Array of data sources used
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_crop_state_year ON crop_production(state_name, crop_year);
CREATE INDEX idx_crop_district_year ON crop_production(district_name, crop_year);
CREATE INDEX idx_crop_name ON crop_production(crop);
CREATE INDEX idx_rainfall_subdiv_year ON rainfall_data(subdivision, year);