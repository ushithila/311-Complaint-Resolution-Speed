# An Agent-Augmented System for Predicting NYC 311 Resolution Time Forecasting

### 👥 **Team Members**

| Name               | GitHub Handle  | Contribution                                                             |
|--------------------|----------------|--------------------------------------------------------------------------|
| Angelina Kovalchuk | @angelinakoval | Data pipeline, feature engineering, resolution-time model                |
| Calvin Lin         | @lincalvin76   | Agent design, tool-calling logic, question handling                      |
| Shithila Urshi     | @ushithila     | Chat UI, system integration, reliability testing                         |

---

## 🎯 **Project Highlights**


- Developed a machine learning model using `gradient-boosted trees (LightGBM), trained as three quantile regressors (10th/50th/90th percentile)` to address `predicting NYC 311 complaint resolution time`.
- Achieved `a median error of 3.48 hours on held-out test data`, demonstrating `a meaningfully more accurate estimate than either a simple historical-median baseline (4.65h) or the City's own official SLA targets (7.60h)`.
- Implemented `an AI agent layer with tool-calling` to answer open-ended, comparative questions beyond single-point predictions.

---

## 👩🏽‍💻 **Setup and Installation**

```bash
# Clone the repository
git clone https://github.com/ushithila/311-Complaint-Resolution-Speed.git
cd 311-Complaint-Resolution-Speed

# Install dependencies
pip install -r requirements.txt

# Get a Gemini API Key
https://ai.google.dev/gemini-api/docs (Documentation for getting the key)
create a .env file and put GEMINI_API_KEY= whatever your api key is

```

---

## 🏗️ **Project Overview**

This project is focused on applying machine learning and agentic AI to a real-world civic data problem.

Every day, thousands of complaints are filed through New York City's 311 platform, covering issues ranging from illegal parking to apartment maintenance problems. While the City publishes service level agreements (SLAs) stating the maximum time agencies commit to for resolving each complaint type, these targets are static, generic, and don't reflect actual, location- or time-specific outcomes. Residents currently have no reliable way to know how long a complaint like theirs will realistically take.

This project addresses that gap by building a machine learning model that predicts 311 complaint resolution time based on real historical data, and an AI agent that lets users ask open-ended questions about resolution patterns (e.g., comparing boroughs or complaint types) in natural language. The goal is to give residents realistic, data-grounded expectations, and to surface systemic disparities in city responsiveness that could be useful to researchers, journalists, and community stakeholders.

---

## 📊 **Data Exploration**

The model is trained on [NYC's public 311 Service Requests dataset](https://data.cityofnewyork.us/d/erm2-nwe9) — about 3.8 million closed complaints spanning a full year, after removing records with missing or invalid close times. Official [311 Service Level Agreement](https://data.cityofnewyork.us/d/cs9t-e3x8) targets were joined in separately as a baseline and for the agent's SLA-aware responses.

Key findings from exploration:
- Complaint volume is heavily concentrated in a handful of categories (illegal parking, noise, heat/hot water), and raw category labels had inconsistent casing and near-duplicate categories (e.g. several "noise - ..." subtypes) that needed to be consolidated before modeling.
- Resolution time varies strongly by time of day (lowest overnight, peaking mid-morning through early afternoon) and by weekday vs. weekend (complaints filed on weekdays take roughly 2-3x longer than weekend complaints).
- A correlation analysis (Cramér's V between features, correlation ratio against resolution time) showed complaint type as by far the strongest predictor, with agency and location type also meaningful; borough and granular date features (hour, exact month, day of week) added little once the coarser time features were included, and were dropped.

This narrowed the feature set to six: complaint type, agency, location type, submission channel, time of day, and weekday/weekend.

---

## 🧠 **Model Development**

Two simple baselines were established first: predicting the historical median resolution time per complaint type, and predicting the City's own official SLA target. Both were then compared against trained models using the final six-feature set.

LightGBM and XGBoost gradient-boosted tree models were trained and tuned (random hyperparameter search over tree depth, learning rate, and regularization), both using an MAE-based objective rather than the default squared-error loss, since resolution time is heavily right-skewed and squaring errors would over-weight rare extreme delays. LightGBM was selected as the final model after edging out XGBoost on every validation metric.

To produce a range rather than a single number, three separate LightGBM models were trained on the same features: one for the median (50th percentile), and two quantile-loss models for the 10th and 90th percentiles, giving a low/typical/high estimate for every prediction.

---

## 📈 **Results & Key Findings**

Final model performance on held-out test data (~750,000 complaints the model never saw during training):

| Model | MAE | Median AE | RMSE |
|---|---|---|---|
| Historical median by complaint type (baseline) | 94.80h | 4.65h | 281.83h |
| Official SLA target (baseline) | 112.33h | 7.60h | 281.23h |
| **LightGBM (final)** | **81.27h** | **3.48h** | **206.86h** |

The large gap between MAE and median AE reflects how skewed resolution times are — a small number of extreme outlier complaints inflate the mean-based metrics, while median AE better reflects the typical prediction's accuracy. On that typical-case measure, the model beats both the naive historical baseline and, notably, the City's own official service targets.

Complaint type is by far the dominant driver of the median prediction (accounting for roughly 94% of the model's decision-making, by gain-based feature importance), with agency and location type contributing most of the rest. Interestingly, the 10th-percentile ("fast case") model relies much more on location, time of day, and weekday/weekend (together over 20% of its importance) than the median model does — suggesting that an unusually quick resolution depends more on favorable circumstances, while a typically slow resolution is mostly just a property of the complaint type itself.

These models power both the single-complaint prediction and the elapsed-time-aware logic in the chat agent (e.g. comparing how long a user has already waited against the predicted median, and falling back to the official SLA target once that's been exceeded).

---
