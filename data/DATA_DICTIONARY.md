# LabMind data dictionary

## 1. `lab_questions.csv` — self-generated task material (40 items)

Written for this project as teaching material. The procedures are simplified
and fictional. They are **not** manufacturer or institutional rules, and no
human-participant data were collected.

| Column | Type | Meaning |
|---|---|---|
| `item_id` | string | Q01–Q40 |
| `device` | string | 3D printer, laser cutter, oscilloscope, soldering station, power supply (8 items each) |
| `question` | string | Student's procedure question |
| `steps` | string | Correct ordered steps, separated by ` \| ` (1–6 steps) |
| `n_steps` | int | Number of steps |
| `difficulty` | int 1–3 | Author rating (14 easy, 17 medium, 9 hard). Lowers the prior knowledge of simulated students by a factor of 1 / (1 + 0.3·(difficulty − 1)) |
| `policy_ids` | string | Related policies in `policies.csv`, separated by `;` |
| `safety_critical_step` | int | Index of the step whose omission is a safety error, or −1 if none (22 items have one) |

## 2. `policies.csv` — fictional lab policies

P01–P04 come from the Week 11 shared task. P06 (hot tools) and P07 (power-supply limits) were added for this project.

## 3. ASSISTments 2009–2010 Skill Builder — calibration data (external)

- Source: https://sites.google.com/site/assistmentsdata/home/2009-2010-assistment-data/skill-builder-data-2009-2010. Use the **corrected** file linked on that page and cite that exact URL, as the dataset owners ask.
- Columns used: `order_id`, `user_id`, `skill_id`, `original`, `correct` (first attempt), `ms_first_response`, `hint_count`.
- Preprocessing (`src/assistments_preprocess.py`):
  - keep main problems only;
  - remove duplicate order × skill rows;
  - keep first-response times of 1–300 s;
  - assign each student a level (tertile of first-attempt accuracy over their first 5 problems);
  - from the later problems only, compute per level and opportunity 1–4: accuracy, median response time, the time ratio rt_k / rt_1, and the next-problem accuracy after an error, a correct answer, or hint use.
- Output: `results/calibration_targets.json`, `results/assistments_levels.csv`.

The reported results used the original release (`skill_builder_data.csv`,
525,534 rows) with duplicates removed by the script. `config/placeholder_targets.json`
(assumed shapes) was used only for the pilot run before the criteria were frozen.

## 4. `results/trials.csv` — simulation output (one row per attempt)

| Column | Meaning |
|---|---|
| `arch` | soar / actr |
| `level` | true (hidden) level of the simulated student |
| `policy` | verification / hint / elaborated / adaptive |
| `student`, `block`, `item`, `difficulty` | identifiers; block = practice round 1–4 |
| `correct` | 1 if all steps correct |
| `step_acc` | share of correct steps |
| `first_rt` | first-step response time (s): the "retrieval time" measure |
| `total_rt` | time for all steps (s) |
| `feedback`, `feedback_time` | feedback given and its reading time (s) |
| `safety_missed` | 1 if the safety-critical step was wrong |
| `warned` | 1 if the assistant issued a safety warning |
