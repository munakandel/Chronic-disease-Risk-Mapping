# Mapping America's Chronic Disease Burden

**A GIS-Integrated Machine Learning Framework for Predicting High-Risk Chronic Disease Communities Using CDC PLACES Data and SAS® Viya**

*The Curiosity Cup 2026 — A Global SAS® Student Competition*
Team **Data Fusionist**: Muna Kandel, Siyapze Ngongo Mafeu Pousseu · Lamar University

**Try it:** [Chronic disease risk explorer](https://munakandel.github.io/Chronic-disease-Risk-Mapping/). Pick any state and county to see the model's prediction for every census tract.

---

## Overview

Chronic disease burden in the U.S. is geographically unequal. This project turns the **CDC PLACES™ Census Tract Dataset (2025 release, 83,522 tracts)** into a community-level chronic disease risk classification system:

1. **Python preprocessing.** Cleans the data, filters it to 78,815 analytically complete tracts, and engineers a composite **Chronic Disease Index** across nine conditions.
2. **SAS® Viya Model Studio.** Applies cluster-based imputation and trains five classifiers in parallel.
3. **Python GIS visualization.** Joins predictions to Census TIGER/Line shapefiles and renders choropleth maps, including an **Emerging Risk Hotspots** layer.

## Key Results

| Model | ROC (AUC) | F1 (macro) | KS (Youden) | Avg. Sq. Error |
|---|---|---|---|---|
| Logistic Regression | 0.9613 | 0.9020 | 0.7903 | 0.0507 |
| Decision Tree | 0.9005 | 0.8612 | 0.6942 | 0.0785 |
| Random Forest | 0.9624 | 0.8996 | 0.7842 | 0.0543 |
| Neural Network | 0.9562 | 0.8950 | 0.7767 | 0.0571 |
| **Gradient Boosting ★** | **0.9772** | **0.9231** | **0.8353** | **0.0393** |

- **Gradient Boosting** was selected as the champion model.
- High-risk class: **93.0% recall** and **93.8% precision**.
- **Zero extreme misclassifications.** No High tract was predicted as Low, and no Low tract as High.
- **1,303 Emerging Risk Hotspots** were identified: tracts observed as Low risk but predicted as Medium or High.
- Top predictors: mobility limitation and poor physical health days, followed by blood pressure medication use and current smoking.

## Methodology

### Target variable
Each of nine prevalence measures is scored per tract by national percentile: 0 for ≤25th, 1 for 25th–75th, 2 for ≥75th. The nine measures are Diabetes, Obesity, High Blood Pressure, CHD, COPD, Asthma, Cancer (excluding skin), High Cholesterol, and Depression. Scores are summed into a Chronic Disease Index (0–18) and binned into **Low (0–5)**, **Medium (6–12)**, and **High (13–18)**. This follows Benavidez et al. (2024).

### Missingness as signal
23.34% of socioeconomic SDOH values are missing in a non-random pattern concentrated in disadvantaged tracts. A binary SocioEconomic Missing Indicator encodes this absence explicitly, and it ranked among the top predictors.

### SAS® Viya pipeline
Data → Clustering → Imputation → Variable Selection → Five parallel classifiers (Neural Network, Logistic Regression, Random Forest, Decision Tree, Gradient Boosting) → Model Comparison

- Observation clustering, with the Aligned Box Criterion choosing the number of clusters, followed by within-cluster mean imputation.
- 70/30 stratified train/validation split.
- Champion selected by macro-averaged F1.

The modeling pipeline was built in SAS® Viya Model Studio, which is a visual environment, so it is documented here rather than included in the repository.

### GIS
Scored outputs are joined to the U.S. Census 2024 census tract shapefile on the 11-digit FIPS code and reprojected to the Albers Equal Area projection (EPSG:5070).

## Repository Contents

- **notebooks/**: Python preprocessing and data exploration (Jupyter)
- **data/**: Processed, model-ready datasets
- **figures/**: Charts and missingness plots
- **GeoMap Visualization/**: GIS mapping work and map outputs
- **paper/**: Full competition paper (PDF)

## Data Sources

Large raw files are not included in this repository. Download them here:

- **CDC PLACES: Census Tract Data (GIS Friendly Format), 2025 release.** [data.cdc.gov](https://data.cdc.gov/500-Cities-Places/PLACES-Census-Tract-Data-GIS-Friendly-Format-2025-/yjkw-uj5s/about_data)
- **U.S. Census Bureau 2024 cartographic boundary files (census tracts).** [census.gov](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html)

## References

- Benavidez, G. A., Zahnd, W. E., Hung, P., & Eberth, J. M. (2024). Chronic disease prevalence in the US: Sociodemographic and geographic variations by Zip Code Tabulation Area. *Preventing Chronic Disease*, 21, 230267. https://doi.org/10.5888/pcd21.230267
- Kolak, M., et al. (2020). Quantification of neighborhood-level social determinants of health in the continental United States. *JAMA Network Open*, 3(1), e1919928.
- SAS Institute Inc. (2024). *SAS® Viya Model Studio: User's Guide.*

## Authors

- **Muna Kandel**, M.S. Computer Science, Lamar University
- **Siyapze Ngongo Mafeu Pousseu**, Lamar University
